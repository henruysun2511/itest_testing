import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ExamAttemptStatus, ExamSessionStatus } from 'generated/prisma/enums';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';

describe('NFR-SEC / 006 — Kiểm thử đơn vị bảo mật phòng thi & nộp bài', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC006-01: chặn nộp bài khi không có lượt làm bài, đã hoàn tất, ca FINISHED hoặc quá thời gian làm bài', async () => {
    const repo = { findByStudentIdAndExamSessionIdWithSessionStatus: jest.fn() };
    const redisService = { get: jest.fn().mockResolvedValue(null), delete: jest.fn().mockResolvedValue(1) };
    const questionAnswerService = { getAnswersByExamId: jest.fn().mockResolvedValue([]) };
    const sseService = { notifyStudentSubmitted: jest.fn() };

    const service = Object.create(ExamAttemptService.prototype) as ExamAttemptService;
    Object.assign(service, {
      examAttemptRepo: repo,
      redisService,
      questionAnswerService,
      examSessionSseService: sseService,
      logger: { warn: jest.fn(), error: jest.fn() },
    });
    const finalizeSpy = jest.spyOn(service as any, 'finalizeExamAttemptSubmission').mockResolvedValue({ totalScore: 10 });

    repo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValueOnce(null);
    await expect(service.studentSubmitExam('CS01', 'ST1', [])).rejects.toThrow(
      new NotFoundException('Yêu cầu không hợp lệ hoặc không được phép truy cập')
    );

    repo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValueOnce({
      examAttemptId: 'A1',
      status: ExamAttemptStatus.COMPLETED,
      examSession: { status: ExamSessionStatus.IN_PROGRESS },
    });
    await expect(service.studentSubmitExam('CS01', 'ST1', [])).rejects.toThrow(
      new NotFoundException('Yêu cầu không hợp lệ hoặc không được phép truy cập')
    );

    repo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValueOnce({
      examAttemptId: 'A1',
      status: ExamAttemptStatus.IN_PROGRESS,
      examSession: { status: ExamSessionStatus.FINISHED },
    });
    await expect(service.studentSubmitExam('CS01', 'ST1', [])).rejects.toThrow(
      new BadRequestException('Yêu cầu không hợp lệ hoặc không được phép truy cập')
    );

    finalizeSpy.mockClear();
    const expiredStartTime = new Date(Date.now() - 120 * 60 * 1000);
    repo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValueOnce({
      examAttemptId: 'A1',
      examId: 'E1',
      status: ExamAttemptStatus.IN_PROGRESS,
      startTime: expiredStartTime,
      examSession: { status: ExamSessionStatus.IN_PROGRESS, duration: 60 },
    });
    await expect(service.studentSubmitExam('CS01', 'ST1', [])).rejects.toThrow();
    expect(finalizeSpy).not.toHaveBeenCalled();
  });

  it('UT-SEC006-02: toJoinExamSessionDetail chỉ trả về thông tin vào thi, không lộ examRegistrations, examAttempts hay examSet', () => {
    const service = Object.create(ExamSessionService.prototype) as ExamSessionService;
    const rawSession = {
      examAttemptId: 'att-1',
      examSessionId: 'es-1',
      startTime: new Date('2026-12-01T08:00:00Z'),
      endTime: new Date('2026-12-01T09:00:00Z'),
      duration: 60,
      isCameraRequired: true,
      randomExamId: 'ex-1',
      examDetail: {
        parts: [
          {
            questionGroup: [
              {
                questions: [
                  {
                    questionId: 'q1',
                    answers: { correctAnswer: ['A'] },
                    isCorrect: true,
                    points: 1,
                  },
                ],
              },
            ],
          },
        ],
      },
      examRegistrations: [{ studentCode: 'SV001' }],
      examAttempts: [{ examAttemptId: 'att-other' }],
      examSet: { examSetId: 'set-1' },
    };

    const result = service.toJoinExamSessionDetail(rawSession);
    expect(Object.keys(result).sort()).toEqual([
      'duration',
      'endTime',
      'examAttemptId',
      'examDetail',
      'examSessionId',
      'isCameraRequired',
      'randomExamId',
      'startTime',
    ]);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('examRegistrations');
    expect(serialized).not.toContain('examAttempts');
    expect(serialized).not.toContain('examSet');
  });
});
