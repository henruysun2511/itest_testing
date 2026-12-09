import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExamStatus } from 'generated/prisma/client';
import { CreateExamDto } from 'modules/exam/dtos';
import { ExamService } from 'modules/exam/services/exam.service';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { ExamShuffleHelper } from 'shared/helpers';

function buildMultiPartExamParts() {
  return [
    {
      partId: 'p1',
      partIndex: 1,
      questionGroup: [
        {
          groupId: 'g1',
          groupIndex: 1,
          questions: [
            {
              questionId: 'q1',
              questionNumber: 1,
              options: [{ label: 'A' }, { label: 'B' }, { label: 'C' }, { label: 'D' }],
            },
            {
              questionId: 'q2',
              questionNumber: 2,
              options: [{ label: 'A' }, { label: 'B' }, { label: 'C' }, { label: 'D' }],
            },
            {
              questionId: 'q3',
              questionNumber: 3,
              options: [{ label: 'A' }, { label: 'B' }, { label: 'C' }, { label: 'D' }],
            },
          ],
        },
        {
          groupId: 'g2',
          groupIndex: 2,
          questions: [
            {
              questionId: 'q4',
              questionNumber: 4,
              options: [{ label: 'A' }, { label: 'B' }],
            },
          ],
        },
      ],
    },
    {
      partId: 'p2',
      partIndex: 2,
      questionGroup: [
        {
          groupId: 'g3',
          groupIndex: 1,
          questions: [
            {
              questionId: 'q5',
              questionNumber: 5,
              options: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
            },
          ],
        },
      ],
    },
  ];
}

function collectQuestionIds(parts: any[]): string[] {
  return parts.flatMap((p) =>
    (p.questionGroup ?? []).flatMap((g: any) => (g.questions ?? []).map((q: any) => q.questionId)),
  );
}

describe('EXM003 - Unit Tests (FR-EXM-003: Trộn mã đề, kiểm tra mã đề & chấm điểm)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-EXM003-01: generateExamVariants giữ nguyên mã đầu tiên, xáo trộn các mã sau theo seed và không mutate dữ liệu gốc', () => {
    const parts = buildMultiPartExamParts();
    const originalSnapshot = JSON.parse(JSON.stringify(parts));

    const variants = ExamShuffleHelper.generateExamVariants(parts, ['101', '102', '103']);

    expect(parts).toEqual(originalSnapshot);
    expect(variants).toHaveLength(3);
    expect(variants[0]).toEqual({ examCode: '101', parts: originalSnapshot });

    const expected102 = ExamShuffleHelper.shuffleExam(JSON.parse(JSON.stringify(originalSnapshot)), '102');
    const expected103 = ExamShuffleHelper.shuffleExam(JSON.parse(JSON.stringify(originalSnapshot)), '103');
    expect(variants[1]).toEqual({ examCode: '102', parts: expected102 });
    expect(variants[2]).toEqual({ examCode: '103', parts: expected103 });

    const expectedIds = collectQuestionIds(originalSnapshot).sort();
    expect(collectQuestionIds(variants[1].parts).sort()).toEqual(expectedIds);
    expect(collectQuestionIds(variants[2].parts).sort()).toEqual(expectedIds);
  });

  it('UT-EXM003-02: shuffleExam ổn định khi dùng cùng seed attempt-001 và bảo toàn cấu trúc khi dùng seed attempt-002', () => {
    const baseParts = [
      ...buildMultiPartExamParts(),
      {
        partId: 'p-empty',
        partIndex: 3,
        questionGroup: [{ groupId: 'g-empty', groupIndex: 1, questions: [] }],
      },
    ];

    const cloneA = JSON.parse(JSON.stringify(baseParts));
    const cloneB = JSON.parse(JSON.stringify(baseParts));
    const cloneC = JSON.parse(JSON.stringify(baseParts));

    const resultA = ExamShuffleHelper.shuffleExam(cloneA, 'attempt-001');
    const resultB = ExamShuffleHelper.shuffleExam(cloneB, 'attempt-001');
    const resultC = ExamShuffleHelper.shuffleExam(cloneC, 'attempt-002');

    expect(resultA).toEqual(resultB);
    expect(resultC).toHaveLength(baseParts.length);
    expect(collectQuestionIds(resultC).sort()).toEqual(collectQuestionIds(baseParts).sort());
  });

  it('UT-EXM003-03: shuffleExam xử lý seed xyz, nhóm không phải mảng, nhóm rỗng và lựa chọn có dữ liệu mà không lỗi', () => {
    const parts = [
      ...buildMultiPartExamParts(),
      { partId: 'p-no-array', partIndex: 3, questionGroup: null },
      { partId: 'p-empty-q', partIndex: 4, questionGroup: [{ groupId: 'g-empty', questions: [] }] },
    ];
    const expectedIds = collectQuestionIds(parts).sort();

    const returned = ExamShuffleHelper.shuffleExam(parts, 'xyz');

    expect(returned).toBe(parts);
    expect(returned).toHaveLength(4);
    expect(collectQuestionIds(returned).sort()).toEqual(expectedIds);
  });

  it('UT-EXM003-04: ExamService.getExamContent từ chối đề không tồn tại và xáo trộn theo seed att-1 khi đề tồn tại', async () => {
    const examRepo = { findDetailById: jest.fn(), findExamCodeByAttemptId: jest.fn().mockResolvedValue(null) };
    const service = new ExamService(
      examRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
    const parts = buildMultiPartExamParts();
    const expectedParts = ExamShuffleHelper.shuffleExam(JSON.parse(JSON.stringify(parts)), 'att-1');

    examRepo.findDetailById
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ examId: 'e1', title: 'Đề 1', parts });

    await expect(service.getExamContent('att-1', 'e1')).rejects.toThrow(
      new NotFoundException('Đề thi không tồn tại'),
    );

    const content = await service.getExamContent('att-1', 'e1');
    expect(content.parts).toEqual(expectedParts);
  });

  it('UT-EXM003-05: CreateExamDto kiểm tra ràng buộc mảng examCodes hợp lệ và từ chối rỗng, thiếu hoặc sai kiểu', async () => {
    const baseValid = {
      title: 'Đề Toán 01',
      objectKey: 'exams/de-toan-01.pdf',
      examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
      parsedJson: { hasParts: false, parts: [] },
      answers: [{ questionNumber: 1, correctAnswer: ['A'], points: 1 }],
    };

    expect(
      await validate(plainToInstance(CreateExamDto, { ...baseValid, examCodes: ['101', '102'] })),
    ).toHaveLength(0);

    for (const invalidCodes of [[], [''], ['101', ' '], undefined, '101']) {
      const payload =
        invalidCodes === undefined
          ? { ...baseValid }
          : { ...baseValid, examCodes: invalidCodes };
      const errors = await validate(plainToInstance(CreateExamDto, payload));
      expect(errors.some((e) => e.property === 'examCodes')).toBe(true);
    }
  });

  it('UT-EXM003-06: ExamAttemptService.calculateScore chấm đúng câu 1 đáp án, nhiều đáp án không phụ thuộc thứ tự và sắp xếp parts tăng dần', async () => {
    const attemptService = Object.create(ExamAttemptService.prototype) as ExamAttemptService;
    Object.assign(attemptService, {
      redisService: { get: jest.fn(), set: jest.fn() },
      questionAnswerService: { getAnswersByExamId: jest.fn() },
    });

    const preloadedAnswers: any[] = [
      {
        examId: 'e1',
        questionId: 'q1',
        correctAnswer: ['A'],
        points: 1,
        question: { questionId: 'q1', group: { part: { partIndex: 2 } } },
      },
      {
        examId: 'e1',
        questionId: 'q2',
        correctAnswer: ['B', 'D'],
        points: 2,
        question: { questionId: 'q2', group: { part: { partIndex: 1 } } },
      },
      {
        examId: 'e1',
        questionId: 'q3',
        correctAnswer: ['C'],
        points: 1,
        question: { questionId: 'q3', group: { part: { partIndex: 1 } } },
      },
    ];

    const userResultsA = [
      { questionId: 'q1', answer: 'A' },
      { questionId: 'q2', answer: ['D', 'B'] },
      { questionId: 'q3', answer: 'A' },
    ];
    const userResultsB = [
      { questionId: 'q3', answer: 'A' },
      { questionId: 'q2', answer: ['B', 'D'] },
      { questionId: 'q1', answer: 'A' },
    ];

    const scoreA = await attemptService.calculateScore('e1', userResultsA, preloadedAnswers);
    const scoreB = await attemptService.calculateScore('e1', userResultsB, preloadedAnswers);

    const expected = {
      totalScore: 3,
      totalCorrect: 2,
      totalQuestions: 3,
      maxScore: 4,
      percent: 75,
      parts: [
        { partIndex: 1, score: 2, correct: 1, totalQuestions: 2 },
        { partIndex: 2, score: 1, correct: 1, totalQuestions: 1 },
      ],
    };

    expect(scoreA).toEqual(expected);
    expect(scoreB).toEqual(expected);

    // Kiểm tra câu chưa trả lời (undefined) và câu thiếu đáp án thành phần không được tính điểm
    const partialScore = await attemptService.calculateScore(
      'e1',
      [{ questionId: 'q2', answer: ['B'] }],
      preloadedAnswers,
    );
    expect(partialScore.totalScore).toBe(0);
    expect(partialScore.totalCorrect).toBe(0);
  });

  it('UT-EXM003-07: ExamService.create không cho phép lưu hasEssay = false khi đề chứa câu hỏi ESSAY', async () => {
    const accountService = { getRoleNameByAccountId: jest.fn().mockResolvedValue('ADMIN') };
    const tx = {
      examSet: { findUnique: jest.fn().mockResolvedValue({ examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe' }) },
      exam: { create: jest.fn().mockResolvedValue({ examId: 'exam-essay', status: ExamStatus.ACCEPTED }) },
      part: { create: jest.fn().mockResolvedValue({ partId: 'part-1' }) },
      questionGroup: { create: jest.fn().mockResolvedValue({ groupId: 'group-1' }) },
      question: { createManyAndReturn: jest.fn().mockResolvedValue([{ questionId: 'qid-1' }]) },
      questionAnswer: { upsert: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
    };
    const service = new ExamService(
      {} as any,
      accountService as any,
      {} as any,
      {} as any,
      {} as any,
      prisma as any,
      {} as any,
    );

    const dto = {
      title: 'Đề có tự luận',
      objectKey: 'exams/essay.pdf',
      examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
      examCodes: ['101'],
      hasEssay: false,
      parsedJson: {
        hasParts: true,
        parts: [
          {
            partIndex: 1,
            partTitle: 'Phần tự luận',
            partDescription: null,
            questionType: 'ESSAY',
            mediaPlaceholders: [],
            questionGroups: [],
            questions: [
              {
                questionIndex: 1,
                questionNumber: 1,
                questionText: 'Viết đoạn văn ngắn',
                questionType: 'ESSAY',
                options: [],
              },
            ],
          },
        ],
      },
      answers: [],
    };

    let thrown: unknown;
    try {
      await service.create(dto as any, 'acc-admin');
    } catch (error) {
      thrown = error;
    }

    if (thrown) {
      expect(thrown).toBeInstanceOf(BadRequestException);
      expect(tx.exam.create).not.toHaveBeenCalled();
    } else {
      expect(tx.exam.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ hasEssay: true }),
        }),
      );
    }
  });
});
