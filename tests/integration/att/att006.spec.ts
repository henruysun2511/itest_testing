import { ok, presenceKey, until, useAttFixture } from './att.helper';

const ago = (min: number) => new Date(Date.now() - min * 60000);
const near = (d: Date | string | null | undefined, ms = Date.now(), tol = 5000) => d != null && Math.abs(new Date(d).getTime() - ms) <= tol;

describe('ATT006 - Integration: Thời gian và trạng thái làm bài', () => {
  const fixture = useAttFixture();

  async function base() {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[2]] }]);
    const s = await f.session(set.examSetId);
    return { f, s, exam: set.exams[0] };
  }

  it('IT-ATT006-01: Tạm dừng / tiếp tục một lượt cập nhật consumed_time, last_resumed_at và SSE', async () => {
    const { f, s, exam } = await base();
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId, { startTime: ago(20), lastResumedAt: ago(20), consumedTime: 0 });
    const url = `/exam-attempts/${s.examSessionId}/${sv.studentId}/pause-state`;
    const sse = await f.sse(s.examSessionId);
    try {
      const paused = await f.send('patch', url, 'gv01', { isPaused: true });
      ok(paused);
      expect(paused.body.message).toBe('Thay đổi trạng thái thành công');
      const afterPause = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
      expect(afterPause.status).toBe('PAUSE');
      expect(Math.abs(afterPause.consumedTime - 1200)).toBeLessThanOrEqual(5);
      const pausedEvt = await sse.wait('ATTEMPT_PAUSED');
      expect(Math.abs(pausedEvt.data.updatedAttempts[0].consumedTime - 1200)).toBeLessThanOrEqual(5);

      const resumedAt = Date.now();
      ok(await f.send('patch', url, 'gv01', { isPaused: false }));
      const afterResume = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
      expect(afterResume.status).toBe('IN_PROGRESS');
      expect(near(afterResume.lastResumedAt, resumedAt)).toBe(true);
      expect(afterResume.consumedTime).toBe(afterPause.consumedTime);
      await sse.wait('ATTEMPT_RESUMED');
    } finally {
      await sse.close();
    }
  });

  it('IT-ATT006-02: Tạm dừng / tiếp tục cả ca chỉ đổi lượt đang làm hoặc mất kết nối', async () => {
    const { f, s, exam } = await base();
    const statuses = ['IN_PROGRESS', 'DISCONNECTED', 'COMPLETED', 'TRANSFERRED'];
    const atts: any[] = [];
    for (const [i, status] of statuses.entries()) {
      await f.register(s.examSessionId, f.students[i]);
      atts.push(await f.attempt(s.examSessionId, f.students[i], exam.examId, { status, startTime: ago(10), lastResumedAt: ago(10), consumedTime: 0 }));
    }
    const read = async () => Object.fromEntries(await Promise.all(atts.map(async (a, i) => [statuses[i], await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: a.examAttemptId } })])));
    const sse = await f.sse(s.examSessionId);
    try {
      ok(await f.send('patch', `/exam-sessions/${s.examSessionId}/pause-state`, 'gv01', { isPaused: true }));
      const p = await read();
      expect({ IN_PROGRESS: p.IN_PROGRESS.status, DISCONNECTED: p.DISCONNECTED.status, COMPLETED: p.COMPLETED.status, TRANSFERRED: p.TRANSFERRED.status })
        .toEqual({ IN_PROGRESS: 'PAUSE', DISCONNECTED: 'PAUSE', COMPLETED: 'COMPLETED', TRANSFERRED: 'TRANSFERRED' });
      expect(p.IN_PROGRESS.consumedTime).toBeGreaterThanOrEqual(595);
      expect(p.DISCONNECTED.consumedTime).toBeGreaterThanOrEqual(595);
      expect((await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: s.examSessionId } })).status).toBe('PAUSE');
      const pausedEvt = await sse.wait('ATTEMPT_PAUSED');
      expect(pausedEvt.data.updatedAttempts.map((x: any) => x.studentId).sort()).toEqual([f.students[0].studentId, f.students[1].studentId].sort());

      const resumedAt = Date.now();
      ok(await f.send('patch', `/exam-sessions/${s.examSessionId}/pause-state`, 'gv01', { isPaused: false }));
      const r = await read();
      for (const k of ['IN_PROGRESS', 'DISCONNECTED']) {
        expect(r[k].status).toBe('IN_PROGRESS');
        expect(near(r[k].lastResumedAt, resumedAt)).toBe(true);
      }
      expect((await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: s.examSessionId } })).status).toBe('IN_PROGRESS');
      await sse.wait('ATTEMPT_RESUMED');
    } finally {
      await sse.close();
    }
  });

  it('IT-ATT006-03: Dữ liệu GET /me cho đồng hồ giao diện dừng khi tạm dừng, chạy tiếp khi tiếp tục (phần API)', async () => {
    const { f, s, exam } = await base();
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    await f.attempt(s.examSessionId, sv, exam.examId, { startTime: ago(15), lastResumedAt: ago(15), consumedTime: 0 });
    const me = async () => ok(await f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}/me`, sv.username));
    const url = `/exam-attempts/${s.examSessionId}/${sv.studentId}/pause-state`;

    ok(await f.send('patch', url, 'gv01', { isPaused: true }));
    const p1 = await me();
    await new Promise((r) => setTimeout(r, 2000));
    const p2 = await me();
    expect(p1.status).toBe('PAUSE');
    expect(p2.consumedTime).toBe(p1.consumedTime);
    expect(Math.abs(p1.consumedTime - 900)).toBeLessThanOrEqual(5);

    const resumedAt = Date.now();
    ok(await f.send('patch', url, 'gv01', { isPaused: false }));
    const r = await me();
    expect(r.status).toBe('IN_PROGRESS');
    expect(r.consumedTime).toBe(p1.consumedTime);
    expect(near(r.lastResumedAt, resumedAt)).toBe(true);
  });

  it('IT-ATT006-04: Mất kết nối rồi khôi phục bằng heartbeat phải bảo toàn thời gian đã làm', async () => {
    const { f, s, exam } = await base();
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId, { startTime: ago(50), lastResumedAt: ago(50), consumedTime: 0 });
    await f.redis.config('SET', 'notify-keyspace-events', 'Ex'); // tiền điều kiện của sheet
    const hb = () => f.http('post', `/exam-attempts/${att.examAttemptId}/heartbeat`, sv.username, '10.0.0.5');

    expect((await hb()).status).toBe(200);
    const disconnected = await until(() => f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } }), (a) => a.status === 'DISCONNECTED', 25000);
    expect(disconnected.status).toBe('DISCONNECTED');

    expect((await hb()).status).toBe(200);
    const restoredAt = Date.now();
    expect((await hb()).status).toBe(200);
    const restored = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
    expect(restored.status).toBe('IN_PROGRESS');
    expect(near(restored.lastResumedAt, restoredAt)).toBe(true);
    expect(await f.redis.exists(presenceKey(att.examAttemptId))).toBe(1);
    // ~50 phút đã làm trước khi mất kết nối phải được giữ (không chốt 3.000 hay 3.300 giây – cần thống nhất BR-ATT-007-06).
    expect(restored.consumedTime).toBeGreaterThanOrEqual(2995);
  }, 60000);

  it('IT-ATT006-05: Lỗi DB khi tạm dừng cả ca phải hoàn tác, không phát ATTEMPT_PAUSED', async () => {
    const { f, s, exam } = await base();
    const atts: any[] = [];
    for (const i of [0, 1]) {
      await f.register(s.examSessionId, f.students[i]);
      atts.push(await f.attempt(s.examSessionId, f.students[i], exam.examId, { startTime: ago(10), lastResumedAt: ago(10), consumedTime: 0 }));
    }
    const snapshot = async () => Promise.all(atts.map(async (a) => {
      const row = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: a.examAttemptId } });
      return { status: row.status, consumedTime: row.consumedTime };
    }));
    const before = await snapshot();
    const removeTrigger = await f.failOn('exam_sessions', 'UPDATE', 'exam_session_id', s.examSessionId);
    const sse = await f.sse(s.examSessionId);
    try {
      const failed = await f.send('patch', `/exam-sessions/${s.examSessionId}/pause-state`, 'gv01', { isPaused: true });
      expect(failed.status).toBe(500);
      expect(await snapshot()).toEqual(before);
      expect((await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: s.examSessionId } })).status).toBe('IN_PROGRESS');
      await new Promise((r) => setTimeout(r, 800));
      expect(sse.events.filter((e) => e.type === 'ATTEMPT_PAUSED')).toHaveLength(0);

      await removeTrigger();
      ok(await f.send('patch', `/exam-sessions/${s.examSessionId}/pause-state`, 'gv01', { isPaused: true }));
      expect((await snapshot()).map((x) => x.status)).toEqual(['PAUSE', 'PAUSE']);
    } finally {
      await sse.close();
    }
  });
});
