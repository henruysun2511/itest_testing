import { ResultGradingService } from 'modules/result-grading/services/result-grading.service';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';

export const account = { numberCode: 't-1', roleName: 'TEACHER' } as any;
export const uuid = 'f7d0b8ab-7403-4f8f-b2c4-e2e02ac4bd0a';
export const essay = (scores: number[], totalScore: number) => ({
  resultGradingId: 'rg-1', scoreDetail: scores.map((score, i) => ({ questionId: 'q-' + (i+1), score })), totalScore
});
export function gradingSetup() {
  const repo = {
    findByIdAndTeacherId: jest.fn().mockResolvedValue({ resultGradingId: 'rg-1', resultId: 'r-1', status: 'GRADING', role: 'REVIEWER' }),
    updateStatusByIdAndTeacherId: jest.fn(),
    findExamSessionByCode: jest.fn().mockResolvedValue({ examSessionId: 's-1' }),
    findResultIdsByExamSessionCode: jest.fn().mockResolvedValue([{ resultId: 'r-1' }, { resultId: 'r-2' }]),
    findTeachersByIds: jest.fn().mockResolvedValue([{ teacherId: 't-1' }, { teacherId: 't-2' }]),
    findByResultIdsAndTeacherIdsAndRole: jest.fn().mockResolvedValue([]),
    createMany: jest.fn().mockResolvedValue({ count: 4 }),
    reassignTeacherByResultIdsAndRole: jest.fn().mockResolvedValue({ count: 2 }),
    findByTeacherId: jest.fn().mockResolvedValue({ data: [], total: 25 }),
    isTeacherTeachingExamSessionCourse: jest.fn().mockResolvedValue(true),
    findPublishedScoresByExamSessionCode: jest.fn().mockResolvedValue([])
  };
  const tx = { resultGrading: { update: jest.fn().mockResolvedValue({ resultGradingId: 'rg-1', status: 'COMPLETED' }) },
    result: { update: jest.fn().mockResolvedValue({ resultId: 'r-1', status: 'PUBLISHED' }), findUnique: jest.fn() } };
  const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)), result: tx.result };
  const service = new ResultGradingService(repo as any, prisma as any);
  return { service, repo, tx, prisma };
}
export function scoringSetup() {
  // Focused pure scoring/submission tests; bypass lifecycle constructor and inject only dependencies used.
  const service = Object.create(ExamAttemptService.prototype) as ExamAttemptService;
  const redis = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };
  const answers = { getAnswersByExamId: jest.fn().mockResolvedValue([]) };
  const studentAnswer = { createMany: jest.fn() };
  const exam = { hasEssayByExamId: jest.fn() };
  // Bài làm, trạng thái lượt và kết quả cùng một transaction; updateMany chỉ chốt lượt chưa kết thúc
  const tx = { examAttempt: { update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) }, result: { upsert: jest.fn() }, studentAnswer: { createMany: jest.fn() } };
  const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)) };
  Object.assign(service, { redisService: redis, questionAnswerService: answers, studentAnswerService: studentAnswer, examService: exam, prisma, logger: { error: jest.fn() } });
  return { service, redis, answers, studentAnswer, exam, tx, prisma };
}
export function qa(questionId: string, correctAnswer: string[], points: number | null = 1, partIndex: number | null = 1, questionType = 'SINGLE_CHOICE') {
  return { examId: 'e-1', questionId, correctAnswer, points, question: { questionId, questionType, group: partIndex === null ? null : { part: { partIndex } } } };
}
export const score = (service: ExamAttemptService, answers: Array<Record<string, unknown>>, keys: ReturnType<typeof qa>[]) => service.calculateScore('e-1', answers, keys as any);
