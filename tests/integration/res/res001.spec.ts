import { answerKey, denied, ok } from '../ses/ses.helper';
import { withResultWriteFailure } from './res.fault';
import { APPROVER, automaticScore, fileUrls, gradings, results, TEACHER, useResFixture } from './res.helper';

describe('RES001 - Integration: Chấm tự luận và chấm tự động', () => {
  const fixture = useResFixture();

  it('IT-RES001-01: Lấy câu trả lời tự luận đúng thứ tự và đúng dữ liệu', async () => {
    const f = fixture();
    const { exam, session, student, result } = await f.gradableResult();
    const grading = await f.grading(result.resultId);
    await f.db.studentAnswer.createMany({
      data: [...exam.answers].reverse().map(({ questionId, answer, fileUrls }) => ({
        examAttemptId: result.examAttemptId, questionId,
        answerText: typeof answer === 'string' ? answer : JSON.stringify(answer),
        fileUrls: fileUrls ?? [],
      })),
    });
    const registration = await f.db.examRegistration.findUniqueOrThrow({
      where: { studentCode_examSessionId: { studentCode: student.studentCode, examSessionId: session.examSessionId } },
    });
    const rows = await f.db.studentAnswer.findMany({
      where: { examAttemptId: result.examAttemptId, question: { questionType: 'ESSAY' } },
      include: { question: { include: { group: { include: { part: true } } } } },
    });
    const sorted = rows.sort((a, b) =>
      a.question.group!.part.partIndex - b.question.group!.part.partIndex || a.question.questionNumber - b.question.questionNumber,
    );
    const getAnswers = async (resultId: string) => ok(await (await f.http('get', `${results}/${resultId}/essay-answers/grading`, TEACHER)).req);
    expect(await getAnswers(result.resultId)).toMatchObject({
      resultGradingId: grading.resultGradingId, fullName: registration.fullName,
      studentCode: student.studentCode, currentScore: automaticScore.totalScore,
      answers: sorted.map(({ question, answerText, fileUrls }) => ({
        questionId: question.questionId, questionType: 'ESSAY', content: question.content,
        partId: question.group!.partId, answerText, fileUrls,
      })),
    });

    const objectiveExam = await f.exam(false);
    const objectiveSession = await f.activeSession(objectiveExam);
    const objectiveResult = await f.resultFor(objectiveSession, objectiveExam, student, 'PUBLISHED');
    await f.db.studentAnswer.create({
      data: { examAttemptId: objectiveResult.examAttemptId, questionId: objectiveExam.answers[0].questionId, answerText: 'A', fileUrls: [] },
    });
    expect((await getAnswers(objectiveResult.resultId)).answers).toEqual([]);
  });

  it('IT-RES001-02: Bắt đầu chấm chuyển trạng thái đúng một lần', async () => {
    const f = fixture();
    const { result } = await f.gradableResult();
    const { resultGradingId } = await f.grading(result.resultId);
    for (const updated of [true, false]) {
      const res = await (await f.http('patch', gradings + '/essay/start', TEACHER)).req.send({ resultGradingId });
      expect(ok(res)).toMatchObject({ resultGradingId, status: 'GRADING', updated });
      expect(res.body.message).toBe('Bắt đầu chấm tự luận thành công');
      expect(await f.db.resultGrading.findUniqueOrThrow({ where: { resultGradingId } })).toMatchObject({ status: 'GRADING' });
    }
  });

  it('IT-RES001-03: Phúc khảo ghi điểm và duyệt cuối công bố kết quả', async () => {
    const f = fixture();
    const { exam, result } = await f.gradableResult();
    const reviewer = await f.grading(result.resultId, f.teacher, 'REVIEWER', 'GRADING');
    const approver = await f.grading(result.resultId, f.otherTeacher, 'FINAL_APPROVER', 'GRADING');
    const body = f.gradingBody(reviewer.resultGradingId, exam);
    const essayScores = body.scoreDetail.map((score) => ({ ...score, comment: null }));
    for (const [task, user] of [[reviewer, TEACHER], [approver, APPROVER]] as const) {
      ok(await f.grade(exam, task.resultGradingId, user));
      const row = await f.db.resultGrading.findUniqueOrThrow({ where: { resultGradingId: task.resultGradingId } });
      expect(row).toMatchObject({ status: 'COMPLETED', totalScore: 3.5, comment: 'Khá', scoreDetail: essayScores });
      expect(row.gradedAt.getTime()).toBeGreaterThan(task.gradedAt.getTime());
      const stored = await f.db.result.findUniqueOrThrow({ where: { resultId: result.resultId } });
      if (task.role === 'REVIEWER') {
        expect(stored).toEqual(result);
      } else {
        expect(stored).toMatchObject({
          status: 'PUBLISHED',
          scoreDetail: { ...automaticScore, totalScore: 9.5, essayScores, reviewerComment: 'Khá', publishedAt: row.gradedAt.toISOString() },
        });
        expect(ok(await (await f.http('get', `${results}/${result.resultId}`)).req)).toMatchObject({
          resultId: stored.resultId, status: stored.status, scoreDetail: stored.scoreDetail,
        });
      }
    }
  });

  it('IT-RES001-04: Chấm tự động nhất quán giữa Redis và PostgreSQL', async () => {
    const f = fixture();
    const exam = await f.exam();
    const session = await f.activeSession(exam);
    const key = answerKey(exam.examId);
    await f.redis.del(key);
    expect(await f.redis.exists(key)).toBe(0);
    const expectedKeys = await f.db.questionAnswer.findMany({
      where: { examId: exam.examId },
      include: { question: { select: { questionId: true, group: { include: { part: true } } } } },
    });

    let cacheAfterMiss: string | null = null;
    for (let i = 0; i < 2; i++) {
      const student = await f.student();
      const attempt = await f.attemptFor(session, exam, student, 'IN_PROGRESS');
      expect(ok(await f.submit(session, exam, student))).toEqual(automaticScore);
      const { examAttemptId } = attempt;
      expect(await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId } })).toMatchObject({ status: 'COMPLETED' });
      expect(await f.db.result.findUniqueOrThrow({ where: { examAttemptId } })).toMatchObject({ status: 'NOT_GRADED', scoreDetail: automaticScore });
      const stored = await f.db.studentAnswer.findMany({
        where: { examAttemptId }, select: { questionId: true, answerText: true, fileUrls: true },
      });
      expect(stored).toHaveLength(exam.answers.length);
      expect(stored).toEqual(expect.arrayContaining(exam.answers.map(({ questionId, answer, fileUrls }) => ({
        questionId, answerText: typeof answer === 'string' ? answer : JSON.stringify(answer) ?? null, fileUrls: fileUrls ?? [],
      }))));

      if (i === 0) {
        cacheAfterMiss = await f.redis.get(key);
        // Seed the exact DB answer key if needed so the second request still covers the cache hit.
        if (!cacheAfterMiss) await f.redis.set(key, JSON.stringify(expectedKeys), 'EX', 3600);
        expect(await f.redis.exists(key)).toBe(1);
      }
    }
    expect(cacheAfterMiss).not.toBeNull();
  });

  it('IT-RES001-05: Lỗi cập nhật kết quả hoàn tác giao dịch chấm', async () => {
    const f = fixture();
    const { exam, result } = await f.gradableResult();
    await f.grading(result.resultId, f.teacher, 'REVIEWER', 'COMPLETED');
    const approver = await f.grading(result.resultId, f.otherTeacher, 'FINAL_APPROVER', 'GRADING');
    const res = await withResultWriteFailure(f, { operation: 'UPDATE', resultId: result.resultId },
      () => f.grade(exam, approver.resultGradingId, APPROVER));
    denied(res);
    expect(res.status).toBe(500);
    expect(await f.db.resultGrading.findUniqueOrThrow({ where: { resultGradingId: approver.resultGradingId } })).toEqual(approver);
    expect(await f.db.result.findUniqueOrThrow({ where: { resultId: result.resultId } })).toEqual(result);
  });

  it('IT-RES001-06: ValidationPipe chặn chi tiết rỗng và điểm âm', async () => {
    const f = fixture();
    const { exam, result } = await f.gradableResult();
    const task = await f.grading(result.resultId, f.teacher, 'REVIEWER', 'GRADING');
    const { resultGradingId } = task;
    const inputs = [
      { scoreDetail: [], totalScore: 0, invalidField: /scoreDetail/ },
      { scoreDetail: [{ questionId: exam.essays[0].questionId, score: -1 }], totalScore: -1, invalidField: /score|totalScore/ },
    ];
    for (const { invalidField, ...input } of inputs) {
      const res = await (await f.http('patch', gradings + '/essay/grade', TEACHER)).req.send({ resultGradingId, ...input });
      denied(res);
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(invalidField);
      expect(await f.db.resultGrading.findUniqueOrThrow({ where: { resultGradingId } })).toEqual(task);
    }
  });
});
