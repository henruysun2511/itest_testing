import { setTimeout as delay } from 'node:timers/promises';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { api, ok } from '../ses/ses.helper';
import { answerMap, usePerfFixture, type Answer } from './perf.helper';

describe('NFR-PERF-003 - Integration: Nháp Redis và vào lại ca', () => {
  const fixture = usePerfFixture();

  it('IT-PERF003-01: Khôi phục đúng phiên bản mới nhất của từng câu', async () => {
    const f = fixture();
    const { exam, questions, session } = await f.activeExam(3);
    const { examSessionId } = session;
    const [q1, q2, q3] = questions.map(({ questionId }) => questionId);
    await f.db.question.update({ where: { questionId: q2 }, data: { questionType: 'MULTIPLE_CHOICE' } });
    await f.db.question.update({ where: { questionId: q3 }, data: { questionType: 'ESSAY', options: [] } });
    await f.db.questionAnswer.update({ where: { questionId: q2 }, data: { correctAnswer: ['A', 'D'] } });
    await f.db.questionAnswer.update({ where: { questionId: q3 }, data: { correctAnswer: [] } });
    await f.db.exam.update({ where: { examId: exam.examId }, data: { hasEssay: true } });
    await f.register(examSessionId, 0);
    const attempt = await f.attempt(examSessionId, 0, exam.examId);
    const { examAttemptId, studentId } = attempt;
    const student = SEED_ACCOUNTS.STUDENT_1;
    const draft = f.trackDraft(examSessionId, studentId);
    const essay = 'Nội dung tự luận. '.repeat(30).slice(0, 500);
    const batches: Answer[][] = [
      [{ questionId: q1, answer: 'A' }],
      [{ questionId: q1, answer: 'C' }, { questionId: q2, answer: ['A', 'D'] }],
      [{ questionId: q3, answer: essay }],
    ];
    const expected = answerMap(batches.flat());
    const times = [];
    for (const changes of batches) {
      const { req } = await f.http('post', '/exam-attempts/draft', student);
      const start = performance.now();
      ok(await req.send({ examSessionId, changes }));
      times.push((performance.now() - start).toFixed(1));
    }
    console.info(`PERF draft samples (ms): ${times.join(', ')}`);
    expect(answerMap(await f.readDraft(draft))).toEqual(expected);

    ok(await (await f.http('post', `/exam-attempts/${examAttemptId}/heartbeat`, student)).req);
    // Shorten this attempt's presence TTL so the backend handles a genuine expiration.
    expect(await f.redis.expire(`exam:presence:${examAttemptId}`, 1)).toBe(1);
    const currentAttempt = () => f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId } });
    const expiresBy = performance.now() + 10_000;
    while ((await currentAttempt()).status !== 'DISCONNECTED' && performance.now() < expiresBy) await delay(100);
    expect((await currentAttempt()).status).toBe('DISCONNECTED');

    const joined = ok(await (await f.http('post', `${api}/${examSessionId}/join`, student)).req);
    const restored = joined.cachedSubmission.answers as Answer[];
    expect(restored).toHaveLength(3);
    expect(answerMap(restored)).toEqual(expected);
    expect((await currentAttempt()).status).toBe('IN_PROGRESS');
  });
});
