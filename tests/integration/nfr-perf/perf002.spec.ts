import { draftKey } from '../ses/ses.helper';
import { readDraftRecords } from './perf.artifacts';
import { persistedAnswers, usePerfFixture } from './perf.helper';

describe('NFR-PERF-002 - Integration: Đối chiếu dữ liệu sau tải cao', () => {
  const fixture = usePerfFixture();
  const artifact = process.env.PERF_DRAFT_OK_JSONL;
  const sessionId = process.env.PERF_DRAFT_SESSION_ID;
  const checkDrafts = artifact || sessionId ? it : it.skip;

  checkDrafts('IT-PERF002-02: Bản nháp đã xác nhận khớp Redis và bài sau đóng ca', async () => {
    if (!artifact || !sessionId) throw new Error('Set PERF_DRAFT_OK_JSONL and PERF_DRAFT_SESSION_ID together');
    const f = fixture();
    const records = readDraftRecords(artifact, sessionId);
    expect(await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: sessionId } })).toMatchObject({ status: 'IN_PROGRESS' });
    const byStudent = new Map<string, Map<string, typeof records[number]>>();
    for (const record of records) {
      const answers = byStudent.get(record.studentId) ?? new Map();
      const previous = answers.get(record.questionId);
      if (!previous || previous.timestamp <= record.timestamp) answers.set(record.questionId, record);
      byStudent.set(record.studentId, answers);
    }
    const attempts = await f.db.examAttempt.findMany({
      where: { examSessionId: sessionId, studentId: { in: [...byStudent.keys()] } },
    });
    expect(attempts).toHaveLength(byStudent.size);
    for (const { studentId, status } of attempts) {
      expect(['IN_PROGRESS', 'DISCONNECTED']).toContain(status);
      const expected = [...byStudent.get(studentId)!.values()];
      expect(persistedAnswers(await f.readDraft(draftKey(sessionId, studentId)))).toEqual(persistedAnswers(expected));
    }

    await f.closeSession(sessionId);
    const closed = await f.db.examAttempt.findMany({
      where: { examSessionId: sessionId, studentId: { in: [...byStudent.keys()] } },
      include: { result: true, studentAnswers: { select: { questionId: true, answerText: true, fileUrls: true } } },
    });
    expect(closed).toHaveLength(byStudent.size);
    for (const attempt of closed) {
      const expected = [...byStudent.get(attempt.studentId)!.values()];
      expect(attempt).toMatchObject({ status: 'COMPLETED', result: { examAttemptId: attempt.examAttemptId } });
      expect(attempt.studentAnswers.sort((a, b) => a.questionId.localeCompare(b.questionId))).toEqual(persistedAnswers(expected));
    }
  }, 360_000);
});
