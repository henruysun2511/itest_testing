import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { openSse } from '../ses/ses.sse';
import { readSubmitRecords } from './perf.artifacts';
import { answerMap, eventRoute, persistedAnswers, usePerfFixture, type Answer } from './perf.helper';

describe('NFR-PERF-004 - Integration: Toàn vẹn khi nộp và đóng ca', () => {
  const fixture = usePerfFixture();
  const artifact = process.env.PERF_SUBMIT_OK_JSONL;
  const sessionId = process.env.PERF_SUBMIT_SESSION_ID;
  const checkSubmissions = artifact || sessionId ? it : it.skip;

  checkSubmissions('IT-PERF004-01: Bài nộp 2xx từ k6 khớp lượt thi, kết quả và đáp án', async () => {
    if (!artifact || !sessionId) throw new Error('Set PERF_SUBMIT_OK_JSONL and PERF_SUBMIT_SESSION_ID together');
    const f = fixture();
    const records = readSubmitRecords(artifact, sessionId);
    await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: sessionId } });
    const expected = new Map<string, Answer[]>();
    for (const { examAttemptId, answers } of records) {
      const previous = expected.get(examAttemptId);
      if (previous) expect(persistedAnswers(previous)).toEqual(persistedAnswers(answers));
      expected.set(examAttemptId, answers);
    }
    await f.reconcileSubmissions(sessionId, expected);
  }, 60_000);

  it('IT-PERF004-02: Đóng ca thu đủ 200 bài nháp và kết thúc SSE', async () => {
    const f = fixture();
    const { exam, questions, session } = await f.activeExam(40);
    const { examSessionId } = session;
    const attempts = await f.seedAttempts(session, exam.examId, 200);
    const keys: string[] = [];
    const expected = new Map<string, Answer[]>();
    const writes = f.redis.pipeline();
    for (const [index, { examAttemptId, studentId }] of attempts.entries()) {
      const key = f.trackDraft(examSessionId, studentId);
      keys.push(key);
      const answers = questions.slice(0, 30 + index % 11).map(({ questionId }, number) => ({
        questionId, answer: (number + index) % 2 === 0 ? 'A' : 'C',
      }));
      expected.set(examAttemptId, answers);
      writes.hset(key, Object.fromEntries(answers.map((answer) => [`qid:${answer.questionId}`, JSON.stringify(answer)])));
      writes.expire(key, 3600);
    }
    const writeResults: Array<[Error | null, unknown]> = await writes.exec();
    expect(writeResults).toHaveLength(400);
    for (const [error] of writeResults) expect(error).toBeNull();
    expect(await f.db.examAttempt.count({ where: { examSessionId, status: 'IN_PROGRESS' } })).toBe(200);
    expect(await f.db.result.count({ where: { examAttempt: { examSessionId } } })).toBe(0);
    for (const [index, key] of keys.entries()) {
      expect(answerMap(await f.readDraft(key))).toEqual(answerMap(expected.get(attempts[index].examAttemptId)!));
    }

    const stream = await openSse(eventRoute(examSessionId), await f.token(SEED_ACCOUNTS.TEACHER_1), 330_000);
    try {
      await f.closeSession(examSessionId);
      expect(await stream.wait('SESSION_STATUS_CHANGED')).toMatchObject({ examSessionId, data: { status: 'FINISHED' } });
      await stream.waitEnd();
      await f.reconcileSubmissions(examSessionId, expected);
      expect(await f.redis.exists(...keys)).toBe(0);
    } finally {
      await stream.close();
    }
  }, 360_000);
});
