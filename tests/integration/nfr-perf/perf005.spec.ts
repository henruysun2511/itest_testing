import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { ok } from '../ses/ses.helper';
import { openSse } from '../ses/ses.sse';
import { eventRoute, usePerfFixture } from './perf.helper';

describe('NFR-PERF-005 - Integration: Sự kiện vi phạm qua SSE', () => {
  const fixture = usePerfFixture();

  it('IT-PERF005-01: Vi phạm được lưu và thông báo đúng kênh giám thị', async () => {
    const f = fixture();
    const { exam, session } = await f.activeExam(1);
    const second = await f.session(session.examSetId, 'OTHER', { status: 'IN_PROGRESS' });
    await f.db.examSessionTeacher.update({
      where: { examSessionId_teacherId: { examSessionId: second.examSessionId, teacherId: f.teacher } },
      data: { teacherId: f.otherTeacher },
    });
    await f.register(session.examSessionId, 0);
    await f.register(second.examSessionId, 1);
    const attempt = await f.attempt(session.examSessionId, 0, exam.examId);
    const otherAttempt = await f.attempt(second.examSessionId, 1, exam.examId);
    const firstToken = await f.token(SEED_ACCOUNTS.TEACHER_1);
    const otherToken = await f.token(SEED_ACCOUNTS.TEACHER_2);
    let receivedAt = NaN;
    const first = await openSse(eventRoute(session.examSessionId), firstToken, 60_000, (event) => {
      if (event.type === 'STUDENT_VIOLATION') receivedAt = performance.now();
    });
    try {
      const secondStream = await openSse(eventRoute(second.examSessionId), otherToken, 60_000);
      try {
        const fraudType = 'TAB_SWITCHING';
        const { req } = await f.http('post', `/exam-attempts/${attempt.examAttemptId}/frauds`, SEED_ACCOUNTS.STUDENT_1);
        const start = performance.now();
        ok(await req.send({ fraudType }));
        const rows = await f.db.fraudDetail.findMany({ where: { examAttemptId: attempt.examAttemptId } });
        expect(rows).toEqual([expect.objectContaining({ examAttemptId: attempt.examAttemptId, fraudType })]);
        expect(await first.wait('STUDENT_VIOLATION')).toMatchObject({
          examSessionId: session.examSessionId,
          data: {
            studentId: attempt.studentId, studentCode: f.students[0].studentCode,
            violationType: fraudType, details: { fraudDetailId: rows[0].fraudDetailId },
          },
          timestamp: expect.any(String),
        });
        expect(receivedAt).toBeGreaterThanOrEqual(start);
        console.info(`PERF violation to SSE: ${(receivedAt - start).toFixed(1)} ms`);

        // A violation in the second session proves its stream was active before checking isolation.
        ok(await (await f.http('post', `/exam-attempts/${otherAttempt.examAttemptId}/frauds`, SEED_ACCOUNTS.STUDENT_2)).req.send({ fraudType }));
        expect(await secondStream.wait('STUDENT_VIOLATION')).toMatchObject({
          examSessionId: second.examSessionId, data: { studentId: otherAttempt.studentId },
        });
        await f.closeSession(session.examSessionId);
        expect(await first.wait('SESSION_STATUS_CHANGED')).toMatchObject({
          examSessionId: session.examSessionId, data: { status: 'FINISHED' },
        });
        await first.waitEnd();
        expect(secondStream.events.filter((event) => event.type === 'STUDENT_VIOLATION')).toEqual([
          expect.objectContaining({ examSessionId: second.examSessionId, data: expect.objectContaining({ studentId: otherAttempt.studentId }) }),
        ]);
      } finally {
        await secondStream.close();
      }
    } finally {
      await first.close();
    }
  }, 90_000);
});
