import { BadRequestException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SAFE_MESSAGES } from 'common/constants';
import { SubmitExamDto } from 'modules/exam-attempt/dtos/submit-exam.dto';
import { createExamAttemptService } from './att.helper';

const qa = (questionId: string, correctAnswer: string[], points: number, partIndex = 1, questionType = 'SINGLE_CHOICE') => ({
  examId: 'exam-1',
  question: { questionId, questionType, group: { part: { partIndex } } },
  correctAnswer,
  points,
});

const inProgressAttempt = (overrides: Record<string, unknown> = {}) => ({
  examAttemptId: 'att-1',
  examId: 'exam-1',
  status: 'IN_PROGRESS',
  examSession: { status: 'IN_PROGRESS' },
  ...overrides,
});

const answers = [{ questionId: 'q1', answer: 'A' }];

describe('ATT005 - Unit Tests (FR-ATT-005: Nộp bài và chấm điểm)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-ATT005-01: Từ chối nộp bài khi lượt thi hoặc ca thi không IN_PROGRESS', async () => {
    const cases: Array<[unknown, any, string]> = [
      [null, NotFoundException, SAFE_MESSAGES.NOT_FOUND],
      [inProgressAttempt({ status: 'PAUSE' }), NotFoundException, SAFE_MESSAGES.NOT_FOUND],
      [inProgressAttempt({ status: 'DISCONNECTED' }), NotFoundException, SAFE_MESSAGES.NOT_FOUND],
      [inProgressAttempt({ status: 'COMPLETED' }), NotFoundException, SAFE_MESSAGES.NOT_FOUND],
      [inProgressAttempt({ examSession: { status: 'PAUSE' } }), BadRequestException, SAFE_MESSAGES.ACCESS_DENIED],
      [inProgressAttempt({ examSession: { status: 'FINISHED' } }), BadRequestException, SAFE_MESSAGES.ACCESS_DENIED],
    ];
    for (const [attempt, ErrorType, message] of cases) {
      const { service, examAttemptRepo } = createExamAttemptService();
      const finalize = jest.spyOn(service, 'finalizeExamAttemptSubmission');
      examAttemptRepo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValue(attempt);

      const err = await service.studentSubmitExam('s1', 'stu-A', answers).catch((e) => e);
      expect(err).toBeInstanceOf(ErrorType);
      expect(err.message).toBe(message);
      expect(finalize).not.toHaveBeenCalled();
    }
  });

  it('UT-ATT005-02: Lỗi finalize trả InternalServerError, không thông báo và không xóa nháp', async () => {
    const { service, examAttemptRepo, redisService, sse } = createExamAttemptService();
    examAttemptRepo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValue(inProgressAttempt());
    redisService.get.mockResolvedValue(JSON.stringify([qa('q1', ['A'], 1)]));
    jest.spyOn(service, 'finalizeExamAttemptSubmission').mockRejectedValue(new Error('DB down'));

    await expect(service.studentSubmitExam('s1', 'stu-A', answers)).rejects.toThrow(
      new InternalServerErrorException('Hệ thống lỗi khi nộp bài.'),
    );
    expect(sse.notifyStudentSubmitted).not.toHaveBeenCalled();
    expect(redisService.delete).not.toHaveBeenCalled();
  });

  it('UT-ATT005-03: Cache đáp án hỏng/rỗng/không phải mảng thì lấy từ DB; cache hợp lệ thì dùng cache', async () => {
    const dbAnswers = [qa('q1', ['A'], 1)];
    for (const cached of ['not-json', '[]', '{}']) {
      const { service, examAttemptRepo, redisService, questionAnswerService, logger: log } = createExamAttemptService();
      examAttemptRepo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValue(inProgressAttempt());
      redisService.get.mockResolvedValue(cached);
      questionAnswerService.getAnswersByExamId.mockResolvedValue(dbAnswers);
      const finalize = jest.spyOn(service, 'finalizeExamAttemptSubmission').mockResolvedValue({} as any);

      await service.studentSubmitExam('s1', 'stu-A', answers);

      expect(questionAnswerService.getAnswersByExamId).toHaveBeenCalledWith('exam-1');
      expect(finalize.mock.calls[0][0].questionAnswers).toBe(dbAnswers);
      if (cached === 'not-json') expect(log.warn).toHaveBeenCalled();
    }

    const tenAnswers = Array.from({ length: 10 }, (_, i) => qa(`q${i + 1}`, ['A'], 1));
    const { service, examAttemptRepo, redisService, questionAnswerService } = createExamAttemptService();
    examAttemptRepo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValue(inProgressAttempt());
    redisService.get.mockResolvedValue(JSON.stringify(tenAnswers));
    const finalize = jest.spyOn(service, 'finalizeExamAttemptSubmission').mockResolvedValue({} as any);

    await service.studentSubmitExam('s1', 'stu-A', answers);

    expect(questionAnswerService.getAnswersByExamId).not.toHaveBeenCalled();
    expect(finalize.mock.calls[0][0].questionAnswers).toHaveLength(10);
  });

  it('UT-ATT005-04: Chấm điểm chuẩn hóa hoa/thường, khoảng trắng, thứ tự và chuỗi CSV', async () => {
    const { service, questionAnswerService } = createExamAttemptService();
    const preloaded: any[] = [qa('q1', ['B'], 1, 1), qa('q2', ['A', 'C'], 2, 1), qa('q3', ['TRUE'], 1, 2), qa('q4', ['HANOI'], 1, 2)];
    const correct = [
      { questionId: 'q1', answer: 'b' },
      { questionId: 'q2', answer: ['C', 'a'] },
      { questionId: 'q3', answer: 'true' },
      { questionId: 'q4', answer: ' hanoi ' },
    ];
    const withQ2 = (answer: unknown) => correct.map((a) => (a.questionId === 'q2' ? { ...a, answer } : a));

    const full = await service.calculateScore('exam-1', correct, preloaded);
    expect(full).toMatchObject({ totalScore: 5, totalCorrect: 4, totalQuestions: 4, maxScore: 5, percent: 100 });
    expect(full.parts).toEqual([
      expect.objectContaining({ partIndex: 1, score: 3 }),
      expect.objectContaining({ partIndex: 2, score: 2 }),
    ]);

    await expect(service.calculateScore('exam-1', withQ2(['A']), preloaded)).resolves.toMatchObject({
      totalScore: 3, totalCorrect: 3, percent: 60,
    });
    await expect(service.calculateScore('exam-1', withQ2('C, a'), preloaded)).resolves.toEqual(full);
    expect(questionAnswerService.getAnswersByExamId).not.toHaveBeenCalled();
  });

  it('UT-ATT005-05: Câu tự luận (correctAnswer = []) không tính vào maxScore; dữ liệu trả lời rỗng/lỗi = 0 điểm', async () => {
    const { service } = createExamAttemptService();
    const preloaded: any[] = [qa('q1', ['A'], 2), qa('q5', [], 3)];

    for (const userResults of [[], [{ questionId: 'q5', answer: 'Bài luận' }], [null, { answer: 'A' }]] as any[]) {
      await expect(service.calculateScore('exam-1', userResults, preloaded)).resolves.toMatchObject({
        totalScore: 0, totalQuestions: 1, maxScore: 2, percent: 0,
      });
    }
  });

  it('UT-ATT005-06: Không có đáp án chuẩn ở cache lẫn DB thì NotFound và không ghi cache', async () => {
    const { service, redisService, questionAnswerService } = createExamAttemptService();
    redisService.get.mockResolvedValue(null);
    questionAnswerService.getAnswersByExamId.mockResolvedValue([]);

    await expect(service.calculateScore('exam-1', answers)).rejects.toThrow(new NotFoundException(SAFE_MESSAGES.NOT_FOUND));
    expect(redisService.set).not.toHaveBeenCalled();
  });

  it('UT-ATT005-07: finalize cập nhật COMPLETED (+consumedTime nếu có) và upsert kết quả đúng trạng thái', async () => {
    const score = { totalScore: 1, totalCorrect: 1, totalQuestions: 1, maxScore: 1, percent: 100, parts: [] };
    const input = { examSessionId: 's1', studentId: 'stu-A', examId: 'exam-1', examAttemptId: 'att-1', answers, questionAnswers: [] as any[] };
    const where = { studentId_examSessionId: { studentId: 'stu-A', examSessionId: 's1' } };

    for (const [hasEssay, consumedTime, status] of [[true, 1800, 'NOT_GRADED'], [false, undefined, 'PUBLISHED']] as const) {
      const { service, examService, tx } = createExamAttemptService();
      jest.spyOn(service, 'calculateScore').mockResolvedValue(score);
      examService.hasEssayByExamId.mockResolvedValue(hasEssay);

      await expect(
        service.finalizeExamAttemptSubmission(consumedTime === undefined ? input : { ...input, consumedTime }),
      ).resolves.toBe(score);

      const data = consumedTime === undefined
        ? { status: 'COMPLETED', endTime: expect.any(Date) }
        : { status: 'COMPLETED', endTime: expect.any(Date), consumedTime };
      expect(tx.examAttempt.update).toHaveBeenCalledWith({ where, data });
      if (consumedTime === undefined) expect(tx.examAttempt.update.mock.calls[0][0].data).not.toHaveProperty('consumedTime');
      expect(tx.result.upsert).toHaveBeenCalledWith({
        where: { examAttemptId: 'att-1' },
        create: { examAttemptId: 'att-1', scoreDetail: score, status },
        update: { scoreDetail: score, status },
      });
    }
  });

  it('UT-ATT005-08: Lỗi lưu chi tiết câu trả lời phải làm nộp bài thất bại (CT-ATT005-10)', async () => {
    const { service, studentAnswerService, examService, tx } = createExamAttemptService();
    studentAnswerService.createMany.mockRejectedValue(new Error('FK violation'));
    examService.hasEssayByExamId.mockResolvedValue(false);

    const result = service.finalizeExamAttemptSubmission({
      examSessionId: 's1', studentId: 'stu-A', examId: 'exam-1', examAttemptId: 'att-1',
      answers: [{ questionId: 'q1', answer: 'A' }, { questionId: 'q2', answer: 'B' }, { questionId: 'q3', answer: 'C' }],
      questionAnswers: [qa('q1', ['A'], 1), qa('q2', ['B'], 1), qa('q3', ['C'], 1)] as any,
    });

    const outcome = await result.then(
      () => ({ rejected: false }),
      (error: unknown) => ({ rejected: error instanceof Error }),
    );
    expect({
      ...outcome,
      answerWrites: studentAnswerService.createMany.mock.calls.length,
      attemptWrites: tx.examAttempt.update.mock.calls.length,
      resultWrites: tx.result.upsert.mock.calls.length,
    }).toEqual({ rejected: true, answerWrites: 1, attemptWrites: 0, resultWrites: 0 });
  });

  it('UT-ATT005-09: Ràng buộc SubmitExamDto', async () => {
    for (const plain of [{}, { answers: 'A' }, { answers: {} }]) {
      const errors = await validate(plainToInstance(SubmitExamDto, plain));
      expect(errors.find((e) => e.property === 'answers')?.constraints).toHaveProperty('isArray');
    }
    expect(await validate(plainToInstance(SubmitExamDto, { answers: [] }))).toHaveLength(0);
  });

  it('UT-ATT005-10: Câu tự luận có correctAnswer = [\'\'] không được tính vào maxScore / totalQuestions', async () => {
    const { service } = createExamAttemptService();
    const preloaded: any[] = [qa('q1', ['A'], 2), qa('q5', [''], 3, 1, 'ESSAY')];

    await expect(
      service.calculateScore('exam-1', [{ questionId: 'q1', answer: 'A' }, { questionId: 'q5', answer: 'Bài luận' }], preloaded),
    ).resolves.toMatchObject({ totalScore: 2, maxScore: 2, totalQuestions: 1, percent: 100 });
  });

  it('UT-ATT005-11: Thí sinh tự nộp bài phải ghi nhận consumedTime tại thời điểm nộp', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T10:00:00Z'));
    const { service, examAttemptRepo, redisService } = createExamAttemptService();
    examAttemptRepo.findByStudentIdAndExamSessionIdWithSessionStatus.mockResolvedValue(
      inProgressAttempt({ consumedTime: 600, lastResumedAt: new Date('2026-12-04T09:30:00Z'), startTime: new Date('2026-12-04T09:00:00Z') }),
    );
    redisService.get.mockResolvedValue(JSON.stringify([qa('q1', ['A'], 1)]));
    const finalize = jest.spyOn(service, 'finalizeExamAttemptSubmission').mockResolvedValue({} as any);

    await service.studentSubmitExam('s1', 'stu-A', answers);

    expect(finalize).toHaveBeenCalledWith(expect.objectContaining({ consumedTime: 2400 }));
  });
});
