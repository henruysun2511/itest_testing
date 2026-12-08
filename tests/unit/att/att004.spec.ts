import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamDraftService } from 'modules/exam-draft/services/exam-draft.service';
import { ExamAttemptController } from 'modules/exam-attempt/controllers/exam-attempt.controller';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { createExamAttemptService, createExamSessionService, joinContext, logger, sampleParts, sessionDetail } from './att.helper';

function draftService() {
  const redis = { hgetall: jest.fn() };
  const log = logger();
  return { service: new ExamDraftService(redis as any, log as any), redis, logger: log };
}

function retakeSession(overrides: Record<string, unknown> = {}) {
  return {
    examSessionId: 's1',
    status: 'IN_PROGRESS',
    examRegistrations: [{ studentCode: '26A4041675', status: 'REGISTERED' }],
    examAttempts: [{ examAttemptId: 'att-1', examId: 'exam-A' }],
    examSet: { exams: [{ examId: 'exam-A' }, { examId: 'exam-B' }] },
    ...overrides,
  };
}

const retakeDto = { studentId: 'stu-A', studentCode: '26A4041675', examSessionId: 's1' };

describe('ATT004 - Unit Tests (FR-ATT-004: Khôi phục bài làm / thi lại)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-ATT004-01: getDraftAnswersByKey bỏ qua giá trị hỏng, trả [] khi rỗng/null', async () => {
    const { service, redis } = draftService();

    redis.hgetall.mockResolvedValueOnce({ 'qid:q1': '{"questionId":"q1","answer":"A"}', 'qid:q2': 'not-json', 'qid:q3': '123' });
    await expect(service.getDraftAnswersByKey('exam:draft:s1:stu-A')).resolves.toEqual([{ questionId: 'q1', answer: 'A' }]);

    redis.hgetall.mockResolvedValueOnce({});
    await expect(service.getDraftAnswersByKey('exam:draft:s1:stu-A')).resolves.toEqual([]);

    redis.hgetall.mockResolvedValueOnce(null);
    await expect(service.getDraftAnswersByKey('exam:draft:s1:stu-A')).resolves.toEqual([]);
  });

  it('UT-ATT004-02: Lỗi Redis được xử lý trong getDraftAnswersByKey (warn), getCachedSubmission trả null', async () => {
    const { service, redis, logger: log } = draftService();
    redis.hgetall.mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(service.getDraftAnswersByKey('exam:draft:s1:stu-A')).resolves.toEqual([]);
    expect(log.warn).toHaveBeenCalled();

    await expect(service.getCachedSubmission('s1', 'stu-A')).resolves.toBeNull();
    expect(log.error).not.toHaveBeenCalled();
  });

  it('UT-ATT004-03: Vào lại lượt DISCONNECTED cập nhật IN_PROGRESS, dùng đề cũ và trả kèm nháp', async () => {
    const { service, examSessionRepo, examAttemptService, examDraftService } = createExamSessionService();
    examSessionRepo.findDetailWithStudent.mockResolvedValue(
      sessionDetail({
        examSet: { exams: [{ examId: 'exam-A', parts: sampleParts() }] },
        examAttempts: [{ examAttemptId: 'att-1', studentId: 'stu-A', status: 'DISCONNECTED', examId: 'exam-A', examCode: '102' }],
      }),
    );
    examDraftService.getCachedSubmission.mockResolvedValue({ answers: [{ questionId: 'q1', answer: 'A' }] });

    const result: any = await service.joinExamSession('s1', joinContext);

    expect(examAttemptService.update).toHaveBeenCalledWith('att-1', expect.objectContaining({ status: 'IN_PROGRESS', ip: '10.0.0.5' }));
    expect(examAttemptService.create).not.toHaveBeenCalled();
    expect(result.randomExamId).toBe('exam-A');
    expect(result.examDetail.examCode).toBe('102');
    expect(result.cachedSubmission.answers).toHaveLength(1);
  });

  it('UT-ATT004-04: Nộp bài xong thì xóa nháp và thông báo đã nộp', async () => {
    const { service, examAttemptRepo, redisService, sse } = createExamAttemptService();
    examAttemptRepo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValue({
      examAttemptId: 'att-1', examId: 'exam-1', status: 'IN_PROGRESS', examSession: { status: 'IN_PROGRESS' },
    });
    redisService.get.mockResolvedValue(JSON.stringify([{ questionId: 'q1', correctAnswer: ['A'], points: 1 }]));
    jest.spyOn(service, 'finalizeExamAttemptSubmission').mockResolvedValue({ totalScore: 1 } as any);

    await service.studentSubmitExam('s1', 'stu-A', [{ questionId: 'q1', answer: 'A' }]);

    expect(redisService.delete).toHaveBeenCalledWith('exam:draft:s1:stu-A');
    expect(sse.notifyStudentSubmitted).toHaveBeenCalledWith('s1', expect.objectContaining({ studentId: 'stu-A', status: 'COMPLETED' }));
  });

  it('UT-ATT004-05: Cấp quyền thi lại xóa kết quả cũ, đổi đề, reset lượt thi và xóa nháp', async () => {
    const { service, examSessionService, tx, redisService, sse } = createExamAttemptService();
    examSessionService.findDetailWithStudent.mockResolvedValue(retakeSession());
    tx.examAttempt.update.mockResolvedValue({ examAttemptId: 'att-1', examId: 'exam-B', status: 'IN_PROGRESS' });

    await expect(service.enableRetakePermission(retakeDto)).resolves.toMatchObject({ examId: 'exam-B' });

    expect(tx.result.deleteMany).toHaveBeenCalledWith({ where: { examAttemptId: 'att-1' } });
    expect(tx.studentAnswer.deleteMany).toHaveBeenCalledWith({ where: { examAttemptId: 'att-1' } });
    expect(tx.examAttempt.update).toHaveBeenCalledWith({
      where: { studentId_examSessionId: { studentId: 'stu-A', examSessionId: 's1' } },
      data: { examId: 'exam-B', status: 'IN_PROGRESS', warningCount: 0, startTime: expect.any(Date), endTime: null, fraudLevel: null },
    });
    expect(redisService.delete).toHaveBeenCalledWith('exam:draft:s1:stu-A');
    expect(sse.notifyRetakePermissionGranted).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ examAttemptId: 'att-1', examId: 'exam-B', status: 'IN_PROGRESS' }),
    );
  });

  it('UT-ATT004-06: Controller lấy lượt thi theo studentId từ token', async () => {
    const attemptService = { findByStudentIdAndExamSessionId: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      controllers: [ExamAttemptController],
      providers: [{ provide: ExamAttemptService, useValue: attemptService }],
    }).compile();
    try {
  
      await moduleRef
        .get(ExamAttemptController)
        .getAttemptByExamSessionIdAndStudentId('s1', { accountId: 'acc-A', roleName: 'STUDENT', numberCode: 'stu-A' } as any);
  
      expect(attemptService.findByStudentIdAndExamSessionId).toHaveBeenCalledWith('stu-A', 's1');
    } finally {
      await moduleRef.close();
    }
  });

  it('UT-ATT004-07: TTL nháp = kết thúc ca + 2 giờ; TTL âm thì không đặt expire', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T09:00:00Z'));
    const changes = [{ questionId: 'q1', answer: 'A' }];
    const key = 'exam:draft:s1:stu-A';

    let ctx = createExamAttemptService();
    ctx.examSessionService.findById.mockResolvedValue({ status: 'IN_PROGRESS', date: new Date('2026-12-04T08:00:00Z'), duration: 60 });
    await ctx.service.saveDraft('s1', 'stu-A', changes);
    expect(ctx.examDraftService.saveDraft).toHaveBeenCalledWith('s1', 'stu-A', changes, 7200);
    expect(ctx.redisService.expire).toHaveBeenCalledWith(key, 7200);

    ctx = createExamAttemptService();
    ctx.examSessionService.findById.mockResolvedValue({ status: 'IN_PROGRESS', date: new Date('2026-12-04T05:00:00Z'), duration: 60 });
    await ctx.service.saveDraft('s1', 'stu-A', changes);
    // Ghi nhận rủi ro: nháp vẫn được ghi với TTL âm (khóa không có thời hạn)
    expect(ctx.examDraftService.saveDraft).toHaveBeenCalledWith('s1', 'stu-A', changes, -3600);
    expect(ctx.redisService.expire).not.toHaveBeenCalled();
  });

  it('UT-ATT004-08: Cấp quyền thi lại từ chối các trường hợp không hợp lệ; chỉ còn đề cũ thì giữ đề cũ', async () => {
    const cases: Array<[unknown, any, string?]> = [
      [null, NotFoundException, SAFE_MESSAGES.NOT_FOUND],
      [retakeSession({ status: 'FINISHED' }), BadRequestException, SAFE_MESSAGES.ACCESS_DENIED],
      [retakeSession({ examRegistrations: [{ studentCode: '26a4041675', status: 'REGISTERED' }] }), NotFoundException],
      [retakeSession({ examAttempts: [] }), NotFoundException],
      [retakeSession({ examSet: { exams: [] } }), BadRequestException, 'Ca thi không có đề để cấp thi lại'],
    ];
    for (const [session, ErrorType, message] of cases) {
      const { service, examSessionService, prisma, redisService } = createExamAttemptService();
      examSessionService.findDetailWithStudent.mockResolvedValue(session);
      const err = await service.enableRetakePermission(retakeDto).catch((e) => e);
      expect(err).toBeInstanceOf(ErrorType);
      if (message) expect(err.message).toBe(message);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(redisService.delete).not.toHaveBeenCalled();
    }

    const { service, examSessionService, tx } = createExamAttemptService();
    examSessionService.findDetailWithStudent.mockResolvedValue(retakeSession({ examSet: { exams: [{ examId: 'exam-A' }] } }));
    tx.examAttempt.update.mockResolvedValue({ examAttemptId: 'att-1', examId: 'exam-A', status: 'IN_PROGRESS' });
    await service.enableRetakePermission(retakeDto);
    expect(tx.examAttempt.update.mock.calls[0][0].data.examId).toBe('exam-A');
  });
});
