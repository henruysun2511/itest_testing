import { useMonFixture } from './mon.helper';
import { listData } from '../ses/ses.helper';
import { ok } from '../att/att.helper';

const listUrl = (sid: string) => `/exam-attempts/exam-sessions/${sid}`;

describe('MON001 - Integration: Theo dõi danh sách lượt làm bài', () => {
  const fixture = useMonFixture();

  /** Ca thi IN_PROGRESS với 12 lượt: 5 IN_PROGRESS, 2 PAUSE, 2 DISCONNECTED, 2 COMPLETED, 1 TRANSFERRED. */
  async function session12() {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
    const s = await f.session(set.examSetId);
    const students = [...f.students, ...(await f.extraStudents(8))];
    const plan: Array<[string, number, string | null]> = [
      ['IN_PROGRESS', 0, null], ['IN_PROGRESS', 1, null], ['IN_PROGRESS', 2, 'LOW'], ['IN_PROGRESS', 3, 'MEDIUM'], ['IN_PROGRESS', 5, 'HIGH'],
      ['PAUSE', 0, null], ['PAUSE', 2, 'LOW'], ['DISCONNECTED', 1, null], ['DISCONNECTED', 3, 'MEDIUM'],
      ['COMPLETED', 0, null], ['COMPLETED', 6, 'HIGH'], ['TRANSFERRED', 2, 'LOW'],
    ];
    const attempts = [];
    for (const [i, [status, warningCount, fraudLevel]] of plan.entries()) {
      await f.register(s.examSessionId, students[i], { candidateNumber: `SBD-${i + 1}` });
      attempts.push(await f.attempt(s.examSessionId, students[i], set.exams[0].examId, { status, warningCount, fraudLevel }));
    }
    return { f, s, students, attempts };
  }

  it('IT-MON001-01: Danh sách lượt làm bài khớp trạng thái, cảnh báo, mức vi phạm và tổng số trong DB', async () => {
    const { f, s } = await session12();
    const res = await f.http('get', `${listUrl(s.examSessionId)}?page=1&limit=100`, 'gv01');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Lấy danh sách lượt thi theo ca thi thành công');
    const { items, meta } = listData(res);

    expect(meta.total).toBe(12);
    const db = await f.db.examAttempt.findMany({ where: { examSessionId: s.examSessionId } });
    const byStatus = (rows: any[]) => rows.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {} as Record<string, number>);
    expect(byStatus(items)).toEqual(byStatus(db));
    for (const row of db) {
      const item = items.find((x: any) => x.examAttemptId === row.examAttemptId);
      expect({ warningCount: item.warningCount, fraudLevel: item.fraudLevel }).toEqual({ warningCount: row.warningCount, fraudLevel: row.fraudLevel });
      expect(item.studentCode).toBeTruthy();
      expect(item.fullName).toBeTruthy();
      expect(item.candidateNumber).toBeTruthy();
    }
  }, 60000);

  it('IT-MON001-02: Ghi nhận vi phạm đẩy STUDENT_VIOLATION tới giám thị, dữ liệu khớp DB', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, set.exams[0].examId, { warningCount: 1 });
    const sse = await f.sse(s.examSessionId);
    try {
      ok(await f.send('post', `/exam-attempts/${att.examAttemptId}/frauds`, sv.username, { fraudType: 'TAB_SWITCHING' }));
      const evt = await sse.wait('STUDENT_VIOLATION');
      const fraud = await f.db.fraudDetail.findFirstOrThrow({ where: { examAttemptId: att.examAttemptId }, orderBy: { occurredAt: 'desc' } });
      const row = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });

      expect(evt.data).toMatchObject({ studentCode: sv.studentCode, violationType: 'TAB_SWITCHING' });
      expect(evt.data.details).toMatchObject({ warningCount: 2, fraudLevel: 'LOW', fraudDetailId: fraud.fraudDetailId });
      expect({ warningCount: row.warningCount, fraudLevel: row.fraudLevel }).toEqual({ warningCount: 2, fraudLevel: 'LOW' });
    } finally {
      await sse.close();
    }
  });

  it('IT-MON001-03: ValidationPipe từ chối tham số lọc/phân trang sai, cho phép tham số hợp lệ', async () => {
    const { f, s } = await session12();
    const cases: Array<[string, string]> = [
      ['limit=101', 'limit must not be greater than 100'],
      ['page=0', 'page must not be less than 1'],
      ['status=FINISHED', 'status must be one of the following values'],
      ['fraudLevel=CRITICAL', 'fraudLevel must be one of the following values'],
    ];
    for (const [qs, message] of cases) {
      const res = await f.http('get', `${listUrl(s.examSessionId)}?${qs}`, 'gv01');
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).toContain(message);
    }
    const okRes = await f.http('get', `${listUrl(s.examSessionId)}?limit=100&status=DISCONNECTED`, 'gv01');
    expect(okRes.status).toBe(200);
    const { items } = listData(okRes);
    expect(items).toHaveLength(2);
    expect(items.every((x: any) => x.status === 'DISCONNECTED')).toBe(true);
  }, 60000);

  const browser = process.env.INTEGRATION_BROWSER_HARNESS === 'yes' ? it : it.skip;
  browser('IT-MON001-04: Giao diện tự kết nối lại SSE và tải lại trạng thái', async () => {
    const {runBrowserIntegration}=await import('./mon.browser.helper');
    runBrowserIntegration('IT-MON001-04');
  },210000);
  browser('IT-MON001-05: Giao diện giám sát vẫn đúng số liệu khi SSE lỗi', async () => {
    const {runBrowserIntegration}=await import('./mon.browser.helper');
    runBrowserIntegration('IT-MON001-05');
  },210000);

  it('IT-MON001-06: Mã ca thi không tồn tại / sai định dạng bị từ chối, không trả danh sách rỗng', async () => {
    const f = fixture();
    const observed = [];
    for (const sid of ['00000000-0000-4000-8000-000000000000', 'abc123']) {
      const res = await f.http('get', listUrl(sid), 'gv01');
      observed.push({ sid, status: res.status, success: res.body.success });
    }
    expect(observed).toEqual([
      { sid: '00000000-0000-4000-8000-000000000000', status: expect.anything(), success: false },
      { sid: 'abc123', status: expect.anything(), success: false },
    ]);
    for (const o of observed) expect([400, 404]).toContain(o.status);
  });
});
