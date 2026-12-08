import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { LockStateDto } from 'modules/exam-session/dtos/lock-state.dto';
import { SetPauseStateDto } from 'modules/exam-session/dtos/set-pause-state.dto';
import { ChangeExamSessionStatusDto } from 'modules/exam-session/dtos/change-status.dto';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';

function makeService() {
  const repo: any = { findDetailWithStudent: jest.fn(), updateById: jest.fn(), findById: jest.fn(), findStatusById: jest.fn() };
  const student: any = { getStudentCodeByStudentId: jest.fn().mockResolvedValue('S1') };
  const profile: any = { getFaceEmbeddingByAccountId: jest.fn().mockResolvedValue([0.1, 0.2]) };
  const face: any = { verifyFace: jest.fn().mockResolvedValue({ match: true }) };
  const registration: any = { updateByStudentCodeAndExamSessionId: jest.fn() };
  const attempt: any = { create: jest.fn().mockResolvedValue({ examAttemptId: 'attempt-1' }), update: jest.fn() };
  const sse: any = { emitEvent: jest.fn() };
  const logger: any = { setContext: jest.fn(), warn: jest.fn() };
  const service = new ExamSessionService(repo, {} as any, {} as any, registration, {} as any, {} as any, sse, attempt, {} as any, profile, face, student, {} as any, logger);
  return { service, repo, student, profile, face, registration, attempt, sse };
}

describe('SES003 - vào thi, khóa ca và thời lượng', () => {
  it('UT-SES003-01: từ chối khi yêu cầu camera nhưng không gửi ảnh', async () => {
    const { service, repo } = makeService(); repo.findDetailWithStudent.mockResolvedValue({ status: 'IN_PROGRESS', isCameraRequired: true, examRegistrations: [{ studentCode: 'S1', status: 'REGISTERED', isAccessGranted: true }], examAttempts: [] });
    await expect(service.joinExamSession('s1', { accountId: 'a1', numberCode: 'u1', ip: '127.0.0.1' } as any)).rejects.toThrow('Ảnh xác thực khuôn mặt là bắt buộc');
  });
  it('UT-SES003-02: xử lý ảnh chưa đăng ký, không khớp và khớp', async () => {
    const { service, repo, profile, face, registration } = makeService();
    const session = { status: 'IN_PROGRESS', isCameraRequired: true, randomExamId: 'ex-1', examDetail: { parts: [], examCodes: ['A'] }, examRegistrations: [{ studentCode: 'S1', status: 'REGISTERED', isAccessGranted: true }], examAttempts: [] };
    repo.findDetailWithStudent.mockResolvedValue(session);
    profile.getFaceEmbeddingByAccountId.mockResolvedValue([]);
    await expect(service.joinExamSession('s1', { accountId: 'a1', numberCode: 'u1', ip: '127.0.0.1' } as any, {} as any)).rejects.toThrow('Tài khoản chưa đăng kí ảnh cá nhân');
    profile.getFaceEmbeddingByAccountId.mockResolvedValue([0.1]); face.verifyFace.mockResolvedValue({ match: false });
    await expect(service.joinExamSession('s1', { accountId: 'a1', numberCode: 'u1', ip: '127.0.0.1' } as any, {} as any)).rejects.toThrow('Khuôn mặt không hợp lệ');
    expect(registration.updateByStudentCodeAndExamSessionId).toHaveBeenCalledWith('s1', 'S1', { faceVerificationResult: 'FAILED' });
    face.verifyFace.mockResolvedValue({ match: true });
    await service.joinExamSession('s1', { accountId: 'a1', numberCode: 'u1', ip: '127.0.0.1' } as any, {} as any);
    expect(registration.updateByStudentCodeAndExamSessionId).toHaveBeenLastCalledWith('s1', 'S1', { faceVerificationResult: 'PASSED' });
  });
  it('UT-SES003-03: không yêu cầu xác minh khuôn mặt khi camera tắt', async () => {
    const { service, repo, attempt, sse } = makeService(); repo.findDetailWithStudent.mockResolvedValue({ status: 'IN_PROGRESS', isCameraRequired: false, randomExamId: 'ex-1', examDetail: { parts: [], examCodes: ['A'] }, examRegistrations: [{ studentCode: 'S1', status: 'REGISTERED', isAccessGranted: true }], examAttempts: [] });
    await service.joinExamSession('s1', { accountId: 'a1', numberCode: 'u1', ip: '127.0.0.1' } as any);
    expect(attempt.create).toHaveBeenCalledWith(expect.objectContaining({ examSessionId: 's1', studentId: 'u1', ip: '127.0.0.1', examCode: expect.any(String) }));
    expect(sse.emitEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'STUDENT_JOINED' }));
  });
  it('UT-SES003-04: từ chối session, registration hoặc attempt không hợp lệ', async () => {
    const { service, repo } = makeService();
    for (const data of [null, { status: 'NOT_STARTED' }, { status: 'PAUSE' }, { status: 'FINISHED' }, { status: 'IN_PROGRESS', examRegistrations: [], examAttempts: [] }, { status: 'IN_PROGRESS', examRegistrations: [{ studentCode: 'S1', status: 'CANCELLED' }], examAttempts: [] }, { status: 'IN_PROGRESS', examRegistrations: [{ studentCode: 'S1', status: 'REGISTERED', isAccessGranted: false }], examAttempts: [] }, { status: 'IN_PROGRESS', examRegistrations: [{ studentCode: 'S1', status: 'REGISTERED', isAccessGranted: true }], examAttempts: [{ studentId: 'u1', status: 'COMPLETED' }] }]) {
      repo.findDetailWithStudent.mockResolvedValue(data);
      await expect(service.joinExamSession('s1', { accountId: 'a1', numberCode: 'u1', ip: '127.0.0.1' } as any)).rejects.toThrow();
    }
  });
  it('UT-SES003-05: chuẩn hóa boolean cho LockStateDto', async () => {
    for (const [value, expected] of [[true, true], [false, false], ['true', true], [' FALSE ', false]] as const) {
      const dto = plainToInstance(LockStateDto, { isLocked: value }); expect(dto.isLocked).toBe(expected); expect(await validate(dto)).toHaveLength(0);
    }
    for (const value of ['yes', 1, '', null, undefined]) expect(await validate(plainToInstance(LockStateDto, { isLocked: value }))).not.toHaveLength(0);
  });
  it('UT-SES003-06: cập nhật trạng thái khóa/mở khóa', async () => {
    const { service, repo } = makeService(); repo.updateById.mockResolvedValue({ isLocked: true });
    await service.setExamSessionLockState('s1', true); await service.setExamSessionLockState('s1', false);
    expect(repo.updateById).toHaveBeenNthCalledWith(1, 's1', { isLocked: true }); expect(repo.updateById).toHaveBeenNthCalledWith(2, 's1', { isLocked: false });
  });
  it('UT-SES003-07: ca đang diễn ra nhưng bị khóa không được vào lần đầu', async () => {
    const { service, repo, attempt } = makeService(); repo.findDetailWithStudent.mockResolvedValue({ status: 'IN_PROGRESS', isLocked: true, isCameraRequired: false, examRegistrations: [{ studentCode: 'S1', status: 'REGISTERED', isAccessGranted: true }], examAttempts: [] });
    await expect(service.joinExamSession('s1', { accountId: 'a1', numberCode: 'u1', ip: '127.0.0.1' } as any)).rejects.toThrow('Ca thi đã bị khóa');
    expect(attempt.create).not.toHaveBeenCalled();
  });
  it('UT-SES003-08: thời gian dùng được tính bởi ExamAttemptService theo status và lastResumedAt', () => {
    const attempt = Object.create(ExamAttemptService.prototype) as ExamAttemptService;
    jest.useFakeTimers().setSystemTime(new Date('2026-12-20T08:00:00Z'));
    expect(attempt.calculateNextConsumedTime({ status: 'IN_PROGRESS', consumedTime: 600, lastResumedAt: new Date('2026-12-20T07:50:00Z') } as any)).toBe(1200);
    expect(attempt.calculateNextConsumedTime({ status: 'PAUSE', consumedTime: 600 } as any)).toBe(600);
    expect(attempt.calculateNextConsumedTime({ status: 'IN_PROGRESS', consumedTime: 5000, lastResumedAt: new Date('2026-12-20T07:00:00Z') } as any)).toBe(8600);
    jest.useRealTimers();
  });
  it('UT-SES003-09: cache miss tải đáp án từ DB, tính điểm và cache lại', async () => {
    const attempt = Object.create(ExamAttemptService.prototype) as any;
    const redis = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };
    const answers = [{ examId: 'ex-1', questionId: 'q1', correctAnswer: ['A'], points: 1, question: { questionId: 'q1', group: { part: { partIndex: 1 } } } }];
    const answerService = { getAnswersByExamId: jest.fn().mockResolvedValue(answers) };
    attempt.redisService = redis; attempt.questionAnswerService = answerService;
    const score = await attempt.calculateScore('ex-1', [{ questionId: 'q1', answer: 'A' }]);
    expect(answerService.getAnswersByExamId).toHaveBeenCalledWith('ex-1');
    expect(redis.set).toHaveBeenCalledWith('exam:ex-1:answers', answers);
    expect(score).toMatchObject({ totalScore: 1, totalCorrect: 1, totalQuestions: 1, maxScore: 1, percent: 100 });
  });
});

describe('SES004 DTO validation linkage', () => {
  it('validates status and pause DTOs', async () => {
    expect(await validate(plainToInstance(ChangeExamSessionStatusDto, { status: 'IN_PROGRESS' }))).toHaveLength(0);
    expect(await validate(plainToInstance(SetPauseStateDto, { isPaused: 'false' }))).toHaveLength(0);
    expect(await validate(plainToInstance(SetPauseStateDto, { isPaused: 'abc' }))).not.toHaveLength(0);
  });
});
