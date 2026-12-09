import { draftKey, infraFault, ok, redisContainer, settle, sleep, useAttFixture, waitRedisReady } from './att.helper';

describe('ATT003 - Integration: Ghi nhận và lưu câu trả lời (bản nháp)', () => {
  const fixture = useAttFixture();

  async function setup(questions = 3, extra: Record<string, any> = {}) {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[questions]] }]);
    const s = await f.session(set.examSetId, { duration: 60, ...extra });
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, set.exams[0].examId);
    return { f, s, sv, att, q: set.exams[0].questionIds, key: draftKey(s.examSessionId, sv.studentId) };
  }

  it('IT-ATT003-01: Lưu nháp ghi Redis Hash theo câu và có TTL theo ca thi', async () => {
    const { f, s, sv, q, key } = await setup(2);
    const res = await f.send('post', '/exam-attempts/draft', sv.username, { examSessionId: s.examSessionId, changes: [{ questionId: q[0], answer: 'A' }, { questionId: q[1], answer: ['A', 'C'] }] });
    ok(res);

    const hash = await f.redis.hgetall(key);
    expect(Object.keys(hash).sort()).toEqual([`qid:${q[0]}`, `qid:${q[1]}`].sort());
    expect(JSON.parse(hash[`qid:${q[0]}`])).toMatchObject({ questionId: q[0], answer: 'A' });
    expect(JSON.parse(hash[`qid:${q[1]}`])).toMatchObject({ questionId: q[1], answer: ['A', 'C'] });
    const ttl = await f.redis.ttl(key);
    const expected = Math.floor((s.date.getTime() + (60 + 120) * 60000 - Date.now()) / 1000);
    expect(ttl).toBeGreaterThan(0);
    expect(Math.abs(ttl - expected)).toBeLessThanOrEqual(5);
  });

  it('IT-ATT003-02: Lần lưu thứ hai chỉ ghi đè đúng câu thay đổi', async () => {
    const { f, s, sv, q, key } = await setup(2);
    ok(await f.send('post', '/exam-attempts/draft', sv.username, { examSessionId: s.examSessionId, changes: [{ questionId: q[0], answer: 'A' }, { questionId: q[1], answer: ['A', 'C'] }] }));
    ok(await f.send('post', '/exam-attempts/draft', sv.username, { examSessionId: s.examSessionId, changes: [{ questionId: q[0], answer: 'D' }] }));

    const hash = await f.redis.hgetall(key);
    expect(Object.keys(hash)).toHaveLength(2);
    expect(JSON.parse(hash[`qid:${q[0]}`]).answer).toBe('D');
    expect(JSON.parse(hash[`qid:${q[1]}`]).answer).toEqual(['A', 'C']);
  });

  it('IT-ATT003-03: Giám thị lưu nháp vào student_answers, bỏ qua câu đã có, gọi lại không tạo trùng', async () => {
    const { f, s, sv, att, q } = await setup(3);
    await f.draft(s.examSessionId, sv, q.map((questionId) => ({ questionId, answer: 'A' })));
    await f.db.studentAnswer.create({ data: { examAttemptId: att.examAttemptId, questionId: q[0], answerText: 'A', fileUrls: [] } });
    const body = { studentId: sv.studentId, studentCode: sv.studentCode };

    const first = await f.send('post', `/exam-attempts/save-answers/${s.examSessionId}`, 'gv01', body);
    expect(ok(first)).toEqual({ count: 2 });
    expect(first.body.message).toBe('Lưu thành công');
    expect(await f.db.studentAnswer.count({ where: { examAttemptId: att.examAttemptId } })).toBe(3);

    const second = await f.send('post', `/exam-attempts/save-answers/${s.examSessionId}`, 'gv01', body);
    expect(ok(second)).toEqual({ count: 0 });
    expect(await f.db.studentAnswer.count({ where: { examAttemptId: att.examAttemptId } })).toBe(3);
  });

  infraFault('IT-ATT003-04: Redis mất kết nối khi lưu nháp trả 5xx, ứng dụng vẫn sống và phục hồi khi Redis chạy lại', async () => {
    const { f, s, sv, q, key } = await setup(1);
    const body = { examSessionId: s.examSessionId, changes: [{ questionId: q[0], answer: 'A' }] };
    redisContainer('stop');
    try {
      await f.token(sv.username);
      const whileDown = await settle(() => f.send('post', '/exam-attempts/draft', sv.username, body));
      const alive = await settle(() => f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}/me`, sv.username));
      expect({ draft: whileDown.status, me: alive.status }).toEqual({ draft: expect.any(Number), me: 200 });
      expect(whileDown.status).toBeGreaterThanOrEqual(500);
    } finally {
      redisContainer('start');
      await waitRedisReady(f.redis);
    }
    await sleep(3000); // backend tự kết nối lại Redis
    ok(await f.send('post', '/exam-attempts/draft', sv.username, body));
    const hash = await f.redis.hgetall(key);
    expect(JSON.parse(hash[`qid:${q[0]}`]).answer).toBe('A');
  }, 90000);
});
