import { BadRequestException } from '@nestjs/common';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamStatus, QuestionType } from 'generated/prisma/client';
import { ExamService } from 'modules/exam/services/exam.service';

function createExamServiceHarness() {
  const accountService = { getRoleNameByAccountId: jest.fn().mockResolvedValue('ADMIN') };
  const tx = {
    examSet: { findUnique: jest.fn().mockResolvedValue({ examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe' }) },
    exam: { create: jest.fn().mockResolvedValue({ examId: 'exam-1', status: ExamStatus.ACCEPTED }) },
    part: { create: jest.fn() },
    questionGroup: { create: jest.fn() },
    question: { createManyAndReturn: jest.fn() },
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

  return { service, tx, prisma };
}

describe('QST003 - Unit Tests (FR-QST-003: Tạo phần thi, nhóm câu hỏi & quản lý câu hỏi)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-QST003-01: insertSinglePart tạo phần thi có mô tả, nhóm mặc định và lưu đủ câu hỏi gắn groupId', async () => {
    const { service, tx } = createExamServiceHarness();
    const part = {
      partIndex: 2,
      partTitle: 'Reading',
      partDescription: 'Đọc hiểu',
      questionGroups: [],
      questions: [
        {
          questionIndex: 1,
          questionText: 'Q1',
          questionType: 'SINGLE_CHOICE',
          options: [
            { label: 'A', text: 'a' },
            { label: 'B', text: 'b' },
          ],
        },
        {
          questionIndex: 2,
          questionText: 'Q2',
          questionType: 'ESSAY',
          options: null,
        },
      ],
    };

    tx.part.create.mockResolvedValue({ partId: 'part-reading' });
    tx.questionGroup.create.mockResolvedValue({ groupId: 'group-default' });
    tx.question.createManyAndReturn.mockResolvedValue([{ questionId: 'qid-1' }, { questionId: 'qid-2' }]);

    const questionIdMap = new Map<string, string>();
    await (service as any).insertSinglePart(tx, 'exam-1', part, questionIdMap);

    expect(tx.part.create).toHaveBeenCalledWith({
      data: {
        examId: 'exam-1',
        partIndex: 2,
        content: 'Reading - Đọc hiểu',
        mediaUrls: [],
      },
    });
    expect(tx.questionGroup.create).toHaveBeenCalledWith({
      data: { partId: 'part-reading', instruction: '', groupIndex: 1 },
    });
    expect(tx.question.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        {
          groupId: 'group-default',
          questionNumber: 1,
          content: 'Q1',
          options: [
            { label: 'A', text: 'a' },
            { label: 'B', text: 'b' },
          ],
          questionType: QuestionType.SINGLE_CHOICE,
        },
        {
          groupId: 'group-default',
          questionNumber: 2,
          content: 'Q2',
          options: [],
          questionType: QuestionType.ESSAY,
        },
      ],
    });
    expect(questionIdMap.get('2_1')).toBe('qid-1');
    expect(questionIdMap.get('2_2')).toBe('qid-2');
  });

  it('UT-QST003-02: insertQuestions gán đúng groupId theo questionIndices, lưu instruction và lấy loại từ part khi câu thiếu questionType', async () => {
    const { service, tx } = createExamServiceHarness();
    const part = { questionType: QuestionType.TRUE_FALSE };
    const questionGroups = [
      { groupInstruction: 'Nhóm A', questionIndices: [1, 2] },
      { groupInstruction: undefined, questionIndices: [3] },
    ];
    const questionMap = new Map<number, any>([
      [1, { questionIndex: 1, questionText: 'Q1', questionType: QuestionType.SINGLE_CHOICE, options: [] }],
      [2, { questionIndex: 2, questionText: 'Q2', questionType: QuestionType.TRUE_FALSE, options: [] }],
      [3, { questionIndex: 3, questionText: 'Q3', options: [] }],
    ]);

    tx.questionGroup.create
      .mockResolvedValueOnce({ groupId: 'g-1' })
      .mockResolvedValueOnce({ groupId: 'g-2' });
    tx.question.createManyAndReturn.mockResolvedValue([
      { questionId: 'qid-1' },
      { questionId: 'qid-2' },
      { questionId: 'qid-3' },
    ]);

    const createdGroups = await (service as any).insertQuestionGroups(tx, 'part-1', questionGroups);
    expect(tx.questionGroup.create).toHaveBeenNthCalledWith(1, {
      data: { partId: 'part-1', instruction: 'Nhóm A', groupIndex: 1, mediaUrls: [] },
    });
    expect(tx.questionGroup.create).toHaveBeenNthCalledWith(2, {
      data: { partId: 'part-1', instruction: '', groupIndex: 2, mediaUrls: [] },
    });

    const questionIdMap = new Map<string, string>();
    await (service as any).insertQuestions(tx, part, 1, questionGroups, questionMap, createdGroups, questionIdMap);

    expect(tx.question.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        { groupId: 'g-1', questionNumber: 1, content: 'Q1', options: [], questionType: QuestionType.SINGLE_CHOICE },
        { groupId: 'g-1', questionNumber: 2, content: 'Q2', options: [], questionType: QuestionType.TRUE_FALSE },
        { groupId: 'g-2', questionNumber: 3, content: 'Q3', options: [], questionType: QuestionType.TRUE_FALSE },
      ],
    });
    expect(questionIdMap.get('1_3')).toBe('qid-3');
  });

  it('UT-QST003-03: validatePart kiểm tra danh sách questionIndices trong từng nhóm (rỗng, ngoài phần, trùng, sai kiểu và hợp lệ)', () => {
    const { service } = createExamServiceHarness();
    const questions = [{ questionNumber: 1 }, { questionNumber: 2 }, { questionNumber: 3 }];

    const invalidCases = [
      [{ questionIndices: [] }],
      [{ questionIndices: [1, 7] }],
      [{ questionIndices: [1, 2] }, { questionIndices: [2, 3] }],
      [{ questionIndices: 'abc' }],
    ];

    for (const questionGroups of invalidCases) {
      expect(() => (service as any).validatePart({ questionGroups, questions })).toThrow(
        new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE),
      );
    }

    expect(() =>
      (service as any).validatePart({
        questionGroups: [{ questionIndices: [1, 2] }, { questionIndices: [3] }],
        questions,
      }),
    ).not.toThrow();
  });

  it('UT-QST003-04: validatePart từ chối phần không có nhóm và không có câu hỏi, chấp nhận phần phẳng có câu hỏi', () => {
    const { service } = createExamServiceHarness();

    expect(() => (service as any).validatePart({ questionGroups: [], questions: [] })).toThrow(
      new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE),
    );
    expect(() =>
      (service as any).validatePart({ questionGroups: undefined, questions: undefined }),
    ).toThrow(new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE));
    expect(() =>
      (service as any).validatePart({ questionGroups: [], questions: [{ questionNumber: 1 }] }),
    ).not.toThrow();
  });

  it('UT-QST003-05: safePositiveInt chuẩn hóa số nguyên dương và create() từ chối partIndex không phải số nguyên dương', async () => {
    const { service, tx } = createExamServiceHarness();

    expect((service as any).safePositiveInt(1, 1)).toBe(1);
    expect((service as any).safePositiveInt(2, 1)).toBe(2);
    for (const v of [0, -1, 'abc', null]) {
      expect((service as any).safePositiveInt(v, 1)).toBe(1);
    }

    tx.part.create.mockResolvedValue({ partId: 'part-1' });
    tx.questionGroup.create.mockResolvedValue({ groupId: 'group-1' });
    tx.question.createManyAndReturn.mockResolvedValue([{ questionId: 'qid-1' }]);

    for (const invalidPartIndex of [0, -1, 'abc', null, 1.5]) {
      tx.part.create.mockClear();
      const dto = {
        title: 'Đề Toán',
        objectKey: 'exams/toan.pdf',
        examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
        examCodes: ['101'],
        parsedJson: {
          hasParts: true,
          parts: [
            {
              partIndex: invalidPartIndex as any,
              partTitle: 'Phần 1',
              partDescription: null,
              questionType: 'SINGLE_CHOICE',
              mediaPlaceholders: [],
              questionGroups: [],
              questions: [
                {
                  questionIndex: 1,
                  questionNumber: 1,
                  questionText: '1+1=?',
                  questionType: 'SINGLE_CHOICE',
                  options: [{ label: 'A', text: '2' }],
                },
              ],
            },
          ],
        },
        answers: [],
        hasEssay: false,
      };

      await expect(service.create(dto as any, 'acc-admin')).rejects.toThrow(BadRequestException);
      expect(tx.part.create).not.toHaveBeenCalled();
    }
  });

  it('UT-QST003-06: Từ chối câu hỏi thiếu nội dung/lựa chọn khi lưu và tạo nhóm mặc định với dữ liệu đối chứng hợp lệ', async () => {
    const { service, tx } = createExamServiceHarness();
    tx.part.create.mockResolvedValue({ partId: 'part-1' });
    tx.questionGroup.create.mockResolvedValue({ groupId: 'group-default' });
    tx.question.createManyAndReturn.mockImplementation(async ({ data }: { data: unknown[] }) =>
      data.map((_, idx) => ({ questionId: `qid-${idx + 1}` })),
    );

    const invalidDto = {
      title: 'Đề kiểm tra nội dung câu hỏi',
      objectKey: 'exams/test.pdf',
      examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
      examCodes: ['101'],
      parsedJson: {
        hasParts: false,
        parts: [
          {
            partIndex: 1,
            partTitle: 'Phần 1',
            partDescription: null,
            questionType: 'SINGLE_CHOICE',
            mediaPlaceholders: [],
            questionGroups: [],
            questions: [
              {
                questionIndex: 1,
                questionText: '',
                questionType: 'SINGLE_CHOICE',
                options: [{ label: 'A', text: 'x' }],
              },
              {
                questionIndex: 2,
                questionType: 'TRUE_FALSE',
              },
            ],
          },
        ],
      },
      answers: [],
      hasEssay: false,
    };

    await expect(service.create(invalidDto as any, 'acc-admin')).rejects.toThrow(BadRequestException);
    expect(tx.question.createManyAndReturn).not.toHaveBeenCalled();

    tx.part.create.mockClear();
    tx.questionGroup.create.mockClear();
    tx.question.createManyAndReturn.mockClear();

    const validDto = {
      ...invalidDto,
      parsedJson: {
        hasParts: false,
        parts: [
          {
            partIndex: 1,
            partTitle: 'Phần 1',
            partDescription: null,
            questionType: 'SINGLE_CHOICE',
            mediaPlaceholders: [],
            questionGroups: [],
            questions: [
              {
                questionIndex: 1,
                questionNumber: 1,
                questionText: '2 + 2 = ?',
                questionType: 'SINGLE_CHOICE',
                options: [
                  { label: 'A', text: '3' },
                  { label: 'B', text: '4' },
                ],
              },
            ],
          },
        ],
      },
    };

    await service.create(validDto as any, 'acc-admin');

    expect(tx.questionGroup.create).toHaveBeenCalledWith({
      data: { partId: 'part-1', instruction: '', groupIndex: 1 },
    });
    expect(tx.question.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        {
          groupId: 'group-default',
          questionNumber: 1,
          content: '2 + 2 = ?',
          options: [
            { label: 'A', text: '3' },
            { label: 'B', text: '4' },
          ],
          questionType: QuestionType.SINGLE_CHOICE,
        },
      ],
    });
  });

  it('UT-QST003-07: Chuyển tiếp lỗi khi tạo nhóm câu hỏi thất bại và không tạo câu hỏi hoặc đáp án', async () => {
    const { service, tx } = createExamServiceHarness();
    tx.part.create.mockResolvedValue({ partId: 'part-1' });
    tx.questionGroup.create.mockRejectedValue(new Error('insert group failed'));

    const dto = {
      title: 'Đề lỗi nhóm',
      objectKey: 'exams/err.pdf',
      examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
      examCodes: ['101'],
      parsedJson: {
        hasParts: true,
        parts: [
          {
            partIndex: 1,
            partTitle: 'Phần 1',
            partDescription: null,
            questionType: 'SINGLE_CHOICE',
            mediaPlaceholders: [],
            questionGroups: [{ groupInstruction: 'Nhóm 1', questionIndices: [1] }],
            questions: [
              {
                questionIndex: 1,
                questionNumber: 1,
                questionText: 'Q1',
                questionType: 'SINGLE_CHOICE',
                options: [{ label: 'A', text: '1' }],
              },
            ],
          },
        ],
      },
      answers: [{ questionNumber: 1, correctAnswer: ['A'], points: 1 }],
      hasEssay: false,
    };

    await expect(service.create(dto as any, 'acc-admin')).rejects.toThrow('insert group failed');
    expect(tx.question.createManyAndReturn).not.toHaveBeenCalled();
    expect(tx.questionAnswer.upsert).not.toHaveBeenCalled();
  });
});
