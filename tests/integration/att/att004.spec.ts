import fs from 'node:fs';
import { MSG, draftKey, infraFault, ok, redisContainer, settle, sleep, useAttFixture, waitRedisReady } from './att.helper';

describe('ATT004 - Integration: Lưu và khôi phục bài làm', () => {
  const fixture = useAttFixture();

  async function base(questions = 3) {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[questions]] }]);
    const s = await f.session(set.examSetId);
    return { f, s, exam: set.exams[0] };
  }

  it('IT-ATT004-01: API lượt làm bài trả đúng số liệu thời gian từ DB', async () => {
    const { f, s, exam } = await base();
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const lastResumedAt = new Date(Date.now() - 40 * 60000);
    const att = await f.attempt(s.examSessionId, sv, exam.examId, { consumedTime: 600, lastResumedAt, startTime: new Date(Date.now() - 60 * 60000) });

    const res = await f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}/me`, sv.username);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Lấy ra thông tin thành công');
    const data = ok(res);
    expect(data).toMatchObject({ examAttemptId: att.examAttemptId, studentId: sv.studentId, status: 'IN_PROGRESS', consumedTime: 600 });
    expect(new Date(data.lastResumedAt).toISOString()).toBe(lastResumedAt.toISOString());
    expect(new Date(data.startTime).toISOString()).toBe(att.startTime.toISOString());
  });

  it('IT-ATT004-02: Vào lại từ thiết bị mới khôi phục nháp, cập nhật IP và báo giám thị', async () => {
    const { f, s, exam } = await base(3);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId, { status: 'DISCONNECTED', ip: '10.0.0.5' });
    const draft = exam.questionIds.map((questionId) => ({ questionId, answer: 'B' }));
    await f.draft(s.examSessionId, sv, draft);
    const sse = await f.sse(s.examSessionId);
    try {
      const data = ok(await f.join(s.examSessionId, sv.username, '10.0.0.66'));
      const event = await sse.wait('STUDENT_JOINED');

      expect(data.cachedSubmission.answers).toHaveLength(3);
      expect(data.cachedSubmission.answers).toEqual(expect.arrayContaining(draft));
      expect(await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).toMatchObject({ status: 'IN_PROGRESS', ip: '10.0.0.66' });
      expect(event.data.studentId).toBe(sv.studentId);
    } finally {
      await sse.close();
    }
  });

  it('IT-ATT004-03: Nộp bài thành công thì xóa bản nháp trong Redis', async () => {
    const { f, s, exam } = await base(2);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    await f.attempt(s.examSessionId, sv, exam.examId);
    const key = await f.draft(s.examSessionId, sv, exam.questionIds.map((questionId) => ({ questionId, answer: 'A' })));

    const res = await f.send('post', `/exam-attempts/${s.examSessionId}/submit`, sv.username, { answers: exam.questionIds.map((questionId) => ({ questionId, answer: 'A' })) });
    ok(res);
    expect(res.body.message).toBe('Nộp bài thành công');
    await sleep(1000);
    expect(await f.redis.exists(key)).toBe(0);
  });

  infraFault('IT-ATT004-04: Redis lỗi khi đọc nháp vẫn cho vào lại, cachedSubmission = null, có log cảnh báo', async () => {
    const { f, s, exam } = await base();
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId, { status: 'DISCONNECTED' });
    const logPath = process.env.ATT_BACKEND_LOG;
    const logStart = logPath && fs.existsSync(logPath) ? fs.statSync(logPath).size : 0;
    await f.token(sv.username);
    redisContainer('stop');
    let res;
    try {
      res = await settle(() => f.join(s.examSessionId, sv.username));
    } finally {
      redisContainer('start');
      await waitRedisReady(f.redis);
    }
    expect(res.status).not.toBe('TIMEOUT');
    expect(res.status).toBeLessThan(300);
    expect(res.body.message).toBe(MSG.JOINED);
    expect(res.body.data.cachedSubmission).toBeNull();
    expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status).toBe('IN_PROGRESS');
    if (logPath) {
      const appended = fs.readFileSync(logPath).subarray(logStart).toString('utf8');
      expect(appended).toContain('Failed to read draft');
      expect(appended).toContain(draftKey(s.examSessionId, sv.studentId));
    }
  }, 90000);

  it('IT-ATT004-05: Không khôi phục khi nháp đã hết hạn hoặc ca thi đã kết thúc', async () => {
    const { f, s, exam } = await base(2);
    const [a, b] = f.students;
    for (const st of [a, b]) {
      await f.register(s.examSessionId, st);
      await f.attempt(s.examSessionId, st, exam.examId, { status: 'DISCONNECTED' });
      await f.draft(s.examSessionId, st, exam.questionIds.map((questionId) => ({ questionId, answer: 'A' })));
    }
    await f.redis.expire(draftKey(s.examSessionId, a.studentId), 1);
    await sleep(2000);

    const joinA = ok(await f.join(s.examSessionId, a.username));
    expect(joinA.cachedSubmission).toBeNull();

    ok(await f.send('post', `/exam-sessions/${s.examSessionId}/close`, 'gv01', {}));
    const joinB = await f.join(s.examSessionId, b.username);
    expect(joinB.status).toBe(404);
    expect(joinB.body.message).toBe(MSG.SAFE);
    expect(joinB.body.data?.examDetail).toBeUndefined();
    expect(joinB.body.data?.cachedSubmission).toBeUndefined();

    const draftB = await f.send('post', '/exam-attempts/draft', b.username, { examSessionId: s.examSessionId, changes: [{ questionId: exam.questionIds[0], answer: 'C' }] });
    expect(draftB.status).toBeGreaterThanOrEqual(400);
    expect(draftB.body.message).toBe('Phiên thi không tồn tại');
  });
});

