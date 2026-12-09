import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { ExamDraftService } from 'modules/exam-draft/services/exam-draft.service';

export const logger = () => ({ setContext: jest.fn(), log: jest.fn(), warn: jest.fn(), error: jest.fn() });

/** Đề mẫu: nParts phần × nGroups nhóm × nQuestions câu, mỗi câu 4 lựa chọn A–D. */
export function sampleParts(nParts = 2, nGroups = 2, nQuestions = 4): any[] {
  let qn = 0;
  return Array.from({ length: nParts }, (_, p) => ({
    partId: `p${p + 1}`,
    partIndex: p + 1,
    questionGroup: Array.from({ length: nGroups }, (_, g) => ({
      groupId: `p${p + 1}g${g + 1}`,
      groupIndex: g + 1,
      questions: Array.from({ length: nQuestions }, () => {
        qn += 1;
        return {
          questionId: `q${qn}`,
          questionNumber: qn,
          questionType: 'SINGLE_CHOICE',
          options: ['A', 'B', 'C', 'D'].map((label) => ({ label, text: `${label}${qn}` })),
        };
      }),
    })),
  }));
}

/** Thứ tự phần/nhóm/câu/lựa chọn dạng chuỗi để so sánh. */
export const orderOf = (parts: any[]) =>
  parts.flatMap((p) =>
    (p.questionGroup ?? []).flatMap((g: any) =>
      (g.questions ?? []).map((q: any) => `${p.partId}/${g.groupId}/${q.questionId}:${q.options.map((o: any) => o.label).join('')}`),
    ),
  );

export const questionIds = (parts: any[]) =>
  parts.flatMap((p) => (p.questionGroup ?? []).flatMap((g: any) => (g.questions ?? []).map((q: any) => q.questionId)));

export function createExamSessionService() {
  const examSessionRepo = { findDetailWithStudent: jest.fn(), findById: jest.fn(), findStatusById: jest.fn() };
  const examRegistrationService = { updateByStudentCodeAndExamSessionId: jest.fn() };
  const examDraftService = { getCachedSubmission: jest.fn() };
  const sseService = { emitEvent: jest.fn(), notifyAttemptPaused: jest.fn(), notifyAttemptResumed: jest.fn() };
  const examAttemptService = { create: jest.fn(), update: jest.fn() };
  const prisma = { $transaction: jest.fn() };
  const profileService = { getFaceEmbeddingByAccountId: jest.fn() };
  const faceVerificationService = { verifyFace: jest.fn() };
  const studentService = { getStudentCodeByStudentId: jest.fn().mockResolvedValue('26A4041675') };
  const log = logger();

  const service = new ExamSessionService(
    examSessionRepo as any,
    {} as any,
    {} as any,
    examRegistrationService as any,
    examDraftService as any,
    { setIfAbsent: jest.fn().mockResolvedValue(true), delete: jest.fn() } as any,
    sseService as any,
    examAttemptService as any,
    prisma as any,
    profileService as any,
    faceVerificationService as any,
    studentService as any,
    {} as any,
    log as any,
  );

  return {
    service, examSessionRepo, examRegistrationService, examDraftService, sseService, examAttemptService,
    prisma, profileService, faceVerificationService, studentService, logger: log,
  };
}

/** Dữ liệu findDetailWithStudent(): ca IN_PROGRESS, đăng ký hợp lệ, chưa có lượt thi. */
export function sessionDetail(overrides: Record<string, unknown> = {}) {
  const parts = sampleParts();
  return {
    examSessionId: 's1',
    status: 'IN_PROGRESS',
    isCameraRequired: false,
    duration: 60,
    startTime: null,
    endTime: null,
    createdBy: 'acc-admin',
    examRegistrations: [{ studentCode: '26A4041675', status: 'REGISTERED', isAccessGranted: true }],
    examAttempts: [] as any[],
    examSet: { exams: [{ examId: 'exam-A', examCodes: ['101', '102'], parts: sampleParts() }] },
    randomExamId: 'exam-A',
    examDetail: { examId: 'exam-A', examCodes: ['101', '102'], parts },
    ...overrides,
  };
}

export const joinContext = { accountId: 'acc-A', numberCode: 'stu-A', ip: '10.0.0.5' } as any;

export function createExamAttemptService(opts: { realDraftService?: boolean; redis?: Record<string, jest.Mock> } = {}) {
  const examAttemptRepo = {
    findByStudentIdAndExamSessionIdWithSessionStatus: jest.fn(),
    findByStudentIdAndExamSessionId: jest.fn(),
    updateByStudentIdAndExamSessionId: jest.fn(),
    findById: jest.fn(),
    findByIdWithStudent: jest.fn(),
    update: jest.fn(),
    findManyByExamSessionId: jest.fn(),
    countByExamSessionIdWithFilters: jest.fn(),
  };
  const examSessionService = { findById: jest.fn(), findDetailWithStudent: jest.fn() };
  const examService = { hasEssayByExamId: jest.fn() };
  const examRegistrationService = { findInProgressExamSessionByStudentCode: jest.fn() };
  const redisService = {
    get: jest.fn(), set: jest.fn(), expire: jest.fn(), delete: jest.fn().mockResolvedValue(1),
    hmset: jest.fn(), hgetall: jest.fn(), enableExpiredEvents: jest.fn(), createSubscriber: jest.fn(),
    ...opts.redis,
  };
  const studentAnswerService = { createMany: jest.fn() };
  const questionAnswerService = { getAnswersByExamId: jest.fn() };
  const faceVerificationQueue = { faceVerification: jest.fn() };
  const fraudDetailService = { create: jest.fn() };
  const tx = {
    // Khóa dòng (SELECT ... FOR UPDATE) khi ghi vi phạm; mảng rỗng → dùng warningCount đã đọc trước đó
    $queryRaw: jest.fn().mockResolvedValue([]),
    result: { deleteMany: jest.fn(), upsert: jest.fn() },
    studentAnswer: { deleteMany: jest.fn(), createMany: jest.fn() },
    examAttempt: { update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    fraudDetail: { create: jest.fn() },
  };
  const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)) };
  const sse = {
    notifyStudentSubmitted: jest.fn(), notifyRetakePermissionGranted: jest.fn(), notifyAttemptPaused: jest.fn(),
    notifyAttemptResumed: jest.fn(), notifyAttemptDisconnected: jest.fn(), notifyViolation: jest.fn(), notifyFaceVerificationUnavailable: jest.fn(),
  };
  const log = logger();
  const examDraftService: any = opts.realDraftService
    ? new ExamDraftService(redisService as any, logger() as any)
    : { saveDraft: jest.fn(), getDraftAnswersByKey: jest.fn(), deleteDraft: jest.fn() };

  const service = new ExamAttemptService(
    examAttemptRepo as any,
    examSessionService as any,
    examService as any,
    {} as any,
    {} as any,
    fraudDetailService as any,
    log as any,
    examRegistrationService as any,
    redisService as any,
    studentAnswerService as any,
    questionAnswerService as any,
    faceVerificationQueue as any,
    examDraftService,
    prisma as any,
    sse as any,
  );

  return {
    service, examAttemptRepo, examSessionService, examService, examRegistrationService, redisService,
    studentAnswerService, questionAnswerService, examDraftService, prisma, tx, sse, logger: log,
    faceVerificationQueue, fraudDetailService,
  };
}
