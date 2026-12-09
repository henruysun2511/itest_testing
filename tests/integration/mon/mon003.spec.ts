import { useMonFixture } from './mon.helper';
import { MSG, ok, presenceKey, sleep, until } from '../att/att.helper';

const fraudUrl = (attemptId: string) => `/exam-attempts/${attemptId}/frauds`;

describe('MON003 - Integration: Phát hiện và ghi nhận hành vi vi phạm', () => {
  const fixture = useMonFixture();

  async function base(attemptExtra: Record<string, any> = {}) {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, set.exams[0].examId, attemptExtra);
    const row = () => f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
    const fraudCount = () => f.db.fraudDetail.count({ where: { examAttemptId: att.examAttemptId } });
    return { f, s, sv, att, row, fraudCount, examId: set.exams[0].examId };
  }

  it('IT-MON003-01: Ghi nhận vi phạm cập nhật fraud_details và exam_attempts nhất quán', async () => {
    const { f, sv, att, row } = await base({ warningCount: 1, fraudLevel: null });
    const sentAt = Date.now();
    const res = await f.send('post', fraudUrl(att.examAttemptId), sv.username, { fraudType: 'TAB_SWITCHING' });
    const data = ok(res);
    expect(res.body.message).toBe('Ghi nhận gian lận thành công');

    const fraud = await f.db.fraudDetail.findFirstOrThrow({ where: { examAttemptId: att.examAttemptId }, orderBy: { occurredAt: 'desc' } });
    const attempt = await row();
    expect(data.fraudDetail).toMatchObject({ fraudDetailId: fraud.fraudDetailId, fraudType: 'TAB_SWITCHING' });
    expect(Math.abs(new Date(data.fraudDetail.occurredAt).getTime() - sentAt)).toBeLessThan(5000);
    expect(new Date(data.fraudDetail.occurredAt).toISOString()).toBe(fraud.occurredAt.toISOString());
    expect(data.examAttempt).toMatchObject({ warningCount: 2, fraudLevel: 'LOW' });
    expect({ warningCount: attempt.warningCount, fraudLevel: attempt.fraudLevel }).toEqual({ warningCount: 2, fraudLevel: 'LOW' });
  });

  it('IT-MON003-02: SSE STUDENT_VIOLATION trong vòng 1 giây với đủ loại, số cảnh báo, mức và thời điểm', async () => {
    const { f, s, sv, att } = await base({ warningCount: 4 });
    const sse = await f.sse(s.examSessionId);
    try {
      ok(await f.send('post', fraudUrl(att.examAttemptId), sv.username, { fraudType: 'WINDOW_BLUR' }));
      const apiDone = Date.now();
      const evt = await sse.wait('STUDENT_VIOLATION');
      const latency = Date.now() - apiDone;
      const fraud = await f.db.fraudDetail.findFirstOrThrow({ where: { examAttemptId: att.examAttemptId }, orderBy: { occurredAt: 'desc' } });

      expect(latency).toBeLessThan(1000);
      expect(evt.data).toMatchObject({ violationType: 'WINDOW_BLUR', studentCode: sv.studentCode });
      expect(evt.data.details).toMatchObject({ warningCount: 5, fraudLevel: 'HIGH', fraudDetailId: fraud.fraudDetailId });
      expect(new Date(evt.data.details.occurredAt).toISOString()).toBe(fraud.occurredAt.toISOString());
    } finally {
      await sse.close();
    }
  });

  it('IT-MON003-03: Khóa hiện diện hết hạn → NETWORK_DISRUPTION, DISCONNECTED, thông báo giám thị', async () => {
    const { f, s, sv, att, row } = await base({ warningCount: 0 });
    await f.setRedisConfig('notify-keyspace-events', 'Ex'); // tiền điều kiện của sheet
    const sse = await f.sse(s.examSessionId);
    try {
      expect((await f.http('post', `/exam-attempts/${att.examAttemptId}/heartbeat`, sv.username, '10.0.0.5')).status).toBe(200);
      const after = await until(row, (a) => a.status === 'DISCONNECTED', 17000);
      const violation = await sse.wait('STUDENT_VIOLATION');
      const disconnected = await sse.wait('ATTEMPT_DISCONNECTED');

      expect(await f.redis.exists(presenceKey(att.examAttemptId))).toBe(0);
      expect(await f.db.fraudDetail.count({ where: { examAttemptId: att.examAttemptId, fraudType: 'NETWORK_DISRUPTION' } })).toBe(1);
      expect({ status: after.status, warningCount: after.warningCount }).toEqual({ status: 'DISCONNECTED', warningCount: 1 });
      expect(violation.data.violationType).toBe('NETWORK_DISRUPTION');
      expect(disconnected.data).toMatchObject({ studentId: sv.studentId, previousStatus: 'IN_PROGRESS' });
    } finally {
      await sse.close();
    }
  }, 40000);

  it('IT-MON003-04: Lỗi cập nhật exam_attempts trong transaction thì hoàn tác vi phạm, không báo giám thị', async () => {
    const { f, s, sv, att, row, fraudCount } = await base({ warningCount: 1 });
    const n = await fraudCount();
    await f.failOn('exam_attempts', 'UPDATE', 'exam_attempt_id', att.examAttemptId);
    const sse = await f.sse(s.examSessionId);
    try {
      const res = await f.send('post', fraudUrl(att.examAttemptId), sv.username, { fraudType: 'TAB_SWITCHING' });
      await sleep(800);
      expect(res.status).toBeGreaterThanOrEqual(500);
      expect(res.body.success).toBe(false);
      expect(await fraudCount()).toBe(n);
      expect((await row()).warningCount).toBe(1);
      expect(sse.events.filter((e) => e.type === 'STUDENT_VIOLATION')).toHaveLength(0);
    } finally {
      await sse.close();
    }
  });

  it('IT-MON003-05: 10 vi phạm đồng thời tăng warning_count đúng 10, không mất cập nhật', async () => {
    const { f, sv, att, row, fraudCount } = await base({ warningCount: 0 });
    await f.token(sv.username);
    const types = [...Array(5).fill('TAB_SWITCHING'), ...Array(5).fill('WINDOW_BLUR')];

    const responses = await Promise.all(types.map((fraudType) => f.send('post', fraudUrl(att.examAttemptId), sv.username, { fraudType })));
    const final = await row();

    expect(responses.map((r) => r.status).filter((x) => x >= 300)).toEqual([]);
    expect({ fraudRecords: await fraudCount(), warningCount: final.warningCount, fraudLevel: final.fraudLevel })
      .toEqual({ fraudRecords: 10, warningCount: 10, fraudLevel: 'HIGH' });
  });

  it('IT-MON003-06: Loại vi phạm không hợp lệ bị từ chối 400, không tạo bản ghi, không báo giám thị', async () => {
    const { f, s, sv, att, row, fraudCount } = await base({ warningCount: 1 });
    const n = await fraudCount();
    const sse = await f.sse(s.examSessionId);
    try {
      for (const body of [{ fraudType: 'COPY_PASTE' }, { fraudType: 'tab_switching' }, { fraudType: '' }, { fraudType: null }, {}]) {
        const res = await f.send('post', fraudUrl(att.examAttemptId), sv.username, body);
        expect(res.status).toBe(400);
        // Bộ lọc lỗi trả thông báo đầu tiên: "must be one of…" (giá trị sai) hoặc "should not be empty" (rỗng/null/thiếu).
        expect(res.body.message).toMatch(/^fraudType (must be one of the following values|should not be empty)/);
      }
      await sleep(500);
      expect(await fraudCount()).toBe(n);
      expect((await row()).warningCount).toBe(1);
      expect(sse.events.filter((e) => e.type === 'STUDENT_VIOLATION')).toHaveLength(0);
    } finally {
      await sse.close();
    }
  });

  it('IT-MON003-07: Lượt không IN_PROGRESS bị từ chối 400, lượt không tồn tại 404, không tạo bản ghi', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
    const s = await f.session(set.examSetId);
    const statuses = ['COMPLETED', 'PAUSE', 'TRANSFERRED', 'DISCONNECTED'];
    const atts: any[] = [];
    for (const [i, status] of statuses.entries()) {
      await f.register(s.examSessionId, f.students[i]);
      atts.push(await f.attempt(s.examSessionId, f.students[i], set.exams[0].examId, { status, warningCount: 2 }));
    }
    for (const [i, a] of atts.entries()) {
      const res = await f.send('post', fraudUrl(a.examAttemptId), f.students[i].username, { fraudType: 'TAB_SWITCHING' });
      expect({ status: statuses[i], http: res.status, message: res.body.message }).toEqual({ status: statuses[i], http: 400, message: MSG.SAFE });
    }
    const missing = await f.send('post', fraudUrl('00000000-0000-4000-8000-000000000000'), f.students[0].username, { fraudType: 'TAB_SWITCHING' });
    expect({ http: missing.status, message: missing.body.message }).toEqual({ http: 404, message: MSG.SAFE });
    expect(await f.db.fraudDetail.count({ where: { examAttemptId: { in: atts.map((a) => a.examAttemptId) } } })).toBe(0);
    for (const a of atts) expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: a.examAttemptId } })).warningCount).toBe(2);
  });

  it('IT-MON003-08: Lưu đúng occurredAt do giao diện gửi; dùng giờ máy chủ khi không gửi', async () => {
    const { f, sv, att } = await base();
    const url = fraudUrl(att.examAttemptId);
    const a = await f.send('post', url, sv.username, { fraudType: 'TAB_SWITCHING', occurredAt: '2026-03-14T01:30:00.000Z' });
    const b = await f.send('post', url, sv.username, { fraudType: 'TAB_SWITCHING', occurredAt: 'hom-nay' });
    const sentC = Date.now();
    const c = await f.send('post', url, sv.username, { fraudType: 'TAB_SWITCHING' });
    const frauds = await f.db.fraudDetail.findMany({ where: { examAttemptId: att.examAttemptId } });

    expect({
      a: { http: a.status, storedAt: frauds.some((x) => x.occurredAt.toISOString() === '2026-03-14T01:30:00.000Z') },
      b: { http: b.status },
      c: { http: c.status < 300 ? 'OK' : c.status, nearServerTime: frauds.some((x) => Math.abs(x.occurredAt.getTime() - sentC) < 5000) },
      records: frauds.length,
    }).toEqual({ a: { http: 201, storedAt: true }, b: { http: 400 }, c: { http: 'OK', nearServerTime: true }, records: 2 });
  });
});
