import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamStatus, QuestionType } from 'generated/prisma/client';
import { CreateExamDto, UpdateStatusDto } from 'modules/exam/dtos';
import { ExamService } from 'modules/exam/services/exam.service';
import { QuestionAnswerItemDto } from 'modules/question-answer/dtos';

function createExamServiceHarness() {
  const examRepo = {
    findDetailById: jest.fn(),
    findById: jest.fn(),
    updateById: jest.fn(),
  };
  const accountService = { getRoleNameByAccountId: jest.fn() };
  const tx = {
    examSet: { findUnique: jest.fn() },
    exam: { create: jest.fn() },
    part: { create: jest.fn() },
    questionGroup: { create: jest.fn() },
    question: { createManyAndReturn: jest.fn() },
    questionAnswer: { upsert: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
  };

  const service = new ExamService(
    examRepo as any,
    accountService as any,
    {} as any,
    {} as any,
    {} as any,
    prisma as any,
    {} as any,
  );

  return { service, examRepo, accountService, prisma, tx };
}

function buildValidCreateExamDto(): CreateExamDto {
  return {
    title: 'Đề Toán 01',
    objectKey: 'exams/de-toan-01.pdf',
    examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
    examCodes: ['M01'],
    parsedJson: {
      hasParts: true,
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
              questionText: '1+1=?',
              questionType: 'SINGLE_CHOICE',
              options: [
                { label: 'A', text: '2' },
                { label: 'B', text: '3' },
              ],
            } as any,
          ],
        },
      ],
    },
    answers: [{ questionNumber: 1, correctAnswer: ['A'], points: 1 }],
    hasEssay: false,
  };
}

describe('QST002 - Unit Tests (FR-QST-002: Tạo đề thi & câu hỏi, đáp án)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-QST002-01: Xác định trạng thái đề theo vai trò (ADMIN -> ACCEPTED, khác -> PENDING) và lưu cấu trúc trong transaction', async () => {
    const roleCases = [
      { role: 'ADMIN', accountId: 'acc-admin', expectedStatus: ExamStatus.ACCEPTED },
      { role: 'TEACHER', accountId: 'acc-teacher', expectedStatus: ExamStatus.PENDING },
      { role: 'STUDENT', accountId: 'acc-student', expectedStatus: ExamStatus.PENDING },
    ];

    for (const tc of roleCases) {
      const { service, accountService, tx } = createExamServiceHarness();
      const dto = buildValidCreateExamDto();

      accountService.getRoleNameByAccountId.mockResolvedValue(tc.role);
      tx.examSet.findUnique.mockResolvedValue({ examSetId: dto.examSetId });
      tx.exam.create.mockResolvedValue({ examId: 'exam-01', status: tc.expectedStatus });
      tx.part.create.mockResolvedValue({ partId: 'part-01' });
      tx.questionGroup.create.mockResolvedValue({ groupId: 'group-01' });
      tx.question.createManyAndReturn.mockResolvedValue([{ questionId: 'question-01' }]);
      tx.questionAnswer.upsert.mockResolvedValue({ questionAnswerId: 'qa-01' });

      const result = await service.create(dto, tc.accountId);

      expect(result).toEqual({ examId: 'exam-01', status: tc.expectedStatus });
      expect(tx.exam.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: dto.title,
          examSetId: dto.examSetId,
          createdBy: tc.accountId,
          status: tc.expectedStatus,
        }),
      });
      expect(tx.part.create).toHaveBeenCalledTimes(1);
      expect(tx.questionGroup.create).toHaveBeenCalledTimes(1);
      expect(tx.question.createManyAndReturn).toHaveBeenCalledTimes(1);
      expect(tx.questionAnswer.upsert).toHaveBeenCalledWith({
        where: { questionId: 'question-01' },
        create: { examId: 'exam-01', questionId: 'question-01', correctAnswer: ['A'], points: 1 },
        update: { correctAnswer: ['A'], points: 1 },
      });
    }
  });

  it('UT-QST002-02: Kiểm tra ràng buộc CreateExamDto cho title, examSetId, examCodes, objectKey và parsedJson', async () => {
    const valid = buildValidCreateExamDto();
    expect(await validate(plainToInstance(CreateExamDto, valid))).toHaveLength(0);

    const invalidPatches: Array<{ patch: Record<string, unknown>; property: string }> = [
      { patch: { title: '' }, property: 'title' },
      { patch: { examSetId: 'abc' }, property: 'examSetId' },
      { patch: { examCodes: [] }, property: 'examCodes' },
      { patch: { examCodes: [''] }, property: 'examCodes' },
      { patch: { objectKey: '' }, property: 'objectKey' },
      { patch: { parsedJson: 'text' }, property: 'parsedJson' },
    ];

    for (const item of invalidPatches) {
      const dto = plainToInstance(CreateExamDto, { ...valid, ...item.patch });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === item.property)).toBe(true);
    }
  });

  it('UT-QST002-03: Từ chối tạo đề khi examSetId hợp lệ về định dạng nhưng không tồn tại trong DB', async () => {
    const { service, accountService, tx } = createExamServiceHarness();
    const missingSetId = '481f52ca-51b3-4244-a285-000000000000';
    tx.examSet.findUnique.mockResolvedValue(null);

    await expect((service as any).validateExamSet(tx, missingSetId)).rejects.toThrow(
      new BadRequestException(SAFE_MESSAGES.NOT_FOUND),
    );

    accountService.getRoleNameByAccountId.mockResolvedValue('ADMIN');
    const dto = { ...buildValidCreateExamDto(), examSetId: missingSetId };
    await expect(service.create(dto, 'acc-admin')).rejects.toThrow(
      new BadRequestException(SAFE_MESSAGES.NOT_FOUND),
    );
    expect(tx.exam.create).not.toHaveBeenCalled();
  });

  it('UT-QST002-04: Từ chối cấu trúc đề rỗng, phần rỗng, nhóm rỗng, tham chiếu câu sai hoặc câu trùng nhóm', async () => {
    const { service, accountService, tx } = createExamServiceHarness();
    accountService.getRoleNameByAccountId.mockResolvedValue('ADMIN');
    tx.examSet.findUnique.mockResolvedValue({ examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe' });
    tx.exam.create.mockResolvedValue({ examId: 'exam-01' });

    // Trường hợp A: parsedJson.parts rỗng trong create()
    const emptyPartsDto = buildValidCreateExamDto();
    emptyPartsDto.parsedJson.parts = [];
    await expect(service.create(emptyPartsDto, 'acc-admin')).rejects.toThrow(
      new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE),
    );
    expect(tx.part.create).not.toHaveBeenCalled();

    // Trường hợp B: phần rỗng (không nhóm, không câu hỏi)
    expect(() =>
      (service as any).validatePart({ questionGroups: [], questions: [] }),
    ).toThrow(new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE));

    // Trường hợp C: nhóm rỗng
    expect(() =>
      (service as any).validatePart({
        questionGroups: [{ questionIndices: [] }],
        questions: [{ questionNumber: 1 }],
      }),
    ).toThrow(new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE));

    // Trường hợp D: tham chiếu câu hỏi không tồn tại
    expect(() =>
      (service as any).validatePart({
        questionGroups: [{ questionIndices: [9] }],
        questions: [{ questionNumber: 1 }, { questionNumber: 2 }],
      }),
    ).toThrow(new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE));

    // Trường hợp E: câu hỏi bị xếp vào nhiều nhóm
    expect(() =>
      (service as any).validatePart({
        questionGroups: [{ questionIndices: [1, 2] }, { questionIndices: [2] }],
        questions: [{ questionNumber: 1 }, { questionNumber: 2 }],
      }),
    ).toThrow(new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE));

    // Đối chứng hợp lệ
    expect(() =>
      (service as any).validatePart({
        questionGroups: [{ questionIndices: [1, 2] }],
        questions: [{ questionNumber: 1 }, { questionNumber: 2 }],
      }),
    ).not.toThrow();
  });

  it('UT-QST002-05: buildAnswerData kiểm tra questionNumber, ánh xạ partIndex mặc định, chuẩn hóa correctAnswer và điểm mặc định 0', () => {
    const { service } = createExamServiceHarness();
    const questionIdMap = new Map<string, string>([
      ['1_1', 'qid-1-1'],
      ['1_2', 'qid-1-2'],
      ['2_1', 'qid-2-1'],
    ]);

    for (const invalid of [{ questionNumber: 0 }, { questionNumber: -1 }, { questionNumber: 'abc' }]) {
      expect(() => (service as any).buildAnswerData(invalid, 'exam-1', questionIdMap)).toThrow(
        new BadRequestException('Answer có questionNumber không hợp lệ'),
      );
    }

    expect(() =>
      (service as any).buildAnswerData({ questionNumber: 99, correctAnswer: ['A'] }, 'exam-1', questionIdMap),
    ).toThrow(new BadRequestException('Không tìm thấy câu hỏi cho answer part 1 question 99'));

    expect(
      (service as any).buildAnswerData(
        { questionNumber: 1, partIndex: 2, correctAnswer: 'B' },
        'exam-1',
        questionIdMap,
      ),
    ).toEqual({
      examId: 'exam-1',
      questionId: 'qid-2-1',
      correctAnswer: ['B'],
      points: 0,
    });

    expect(
      (service as any).buildAnswerData(
        { questionNumber: 2, correctAnswer: ['A', 'C'] },
        'exam-1',
        questionIdMap,
      ),
    ).toEqual({
      examId: 'exam-1',
      questionId: 'qid-1-2',
      correctAnswer: ['A', 'C'],
      points: 0,
    });

    expect(
      (service as any).buildAnswerData(
        { questionNumber: 1, correctAnswer: null, points: 2 },
        'exam-1',
        questionIdMap,
      ),
    ).toEqual({
      examId: 'exam-1',
      questionId: 'qid-1-1',
      correctAnswer: [],
      points: 2,
    });
  });

  it('UT-QST002-06: Giữ nguyên 5 QuestionType hợp lệ và từ chối loại MATCHING không thuộc enum', async () => {
    const { service, tx } = createExamServiceHarness();
    tx.questionGroup.create.mockResolvedValue({ groupId: 'group-1' });

    const validTypes = [
      QuestionType.SINGLE_CHOICE,
      QuestionType.MULTIPLE_CHOICE,
      QuestionType.TRUE_FALSE,
      QuestionType.FILL_IN_THE_BLANK,
      QuestionType.ESSAY,
    ];

    for (const qType of validTypes) {
      tx.question.createManyAndReturn.mockResolvedValueOnce([{ questionId: `qid-${qType}` }]);
      const map = new Map<string, string>();
      await (service as any).insertPartWithDefaultGroup(
        tx,
        'part-1',
        1,
        [{ questionIndex: 1, questionText: 'Q1', questionType: qType, options: [] }],
        map,
      );
      const lastCallData = tx.question.createManyAndReturn.mock.calls.at(-1)?.[0].data;
      expect(lastCallData[0].questionType).toBe(qType);
    }

    // MATCHING không thuộc QuestionType enum: phải bị từ chối, không âm thầm lưu thành MULTIPLE_CHOICE
    tx.question.createManyAndReturn.mockResolvedValueOnce([{ questionId: 'qid-MATCHING' }]);
    await expect(
      (service as any).insertPartWithDefaultGroup(
        tx,
        'part-1',
        1,
        [{ questionIndex: 1, questionText: 'Q1', questionType: 'MATCHING', options: [] }],
        new Map<string, string>(),
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('UT-QST002-07: Kiểm tra ràng buộc points của QuestionAnswerItemDto (>= 0 và là số)', async () => {
    const base = { questionNumber: 1, correctAnswer: ['A'] };

    for (const validPoints of [1, 0]) {
      const dto = plainToInstance(QuestionAnswerItemDto, { ...base, points: validPoints });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'points')).toBe(false);
    }

    for (const invalidPoints of [-1, 'abc', null]) {
      const dto = plainToInstance(QuestionAnswerItemDto, { ...base, points: invalidPoints });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'points')).toBe(true);
    }
  });

  it('UT-QST002-08: Validate UpdateStatusDto và chuyển status hợp lệ qua ExamService.updateStatus()', async () => {
    const { service, examRepo } = createExamServiceHarness();

    for (const validStatus of ['ACCEPTED', 'REJECTED', 'PENDING']) {
      const errors = await validate(plainToInstance(UpdateStatusDto, { status: validStatus }));
      expect(errors).toHaveLength(0);
    }

    for (const invalidStatus of ['APPROVED', 'accepted', '']) {
      const errors = await validate(plainToInstance(UpdateStatusDto, { status: invalidStatus }));
      expect(errors.some((e) => e.property === 'status')).toBe(true);
    }

    examRepo.updateById.mockResolvedValue({ examId: 'exam-1', status: ExamStatus.ACCEPTED });
    const dto = plainToInstance(UpdateStatusDto, { status: ExamStatus.ACCEPTED });
    const updated = await service.updateStatus('exam-1', dto);

    expect(examRepo.updateById).toHaveBeenCalledWith('exam-1', { status: ExamStatus.ACCEPTED });
    expect(updated).toEqual({ examId: 'exam-1', status: ExamStatus.ACCEPTED });
  });

  it('UT-QST002-09: Dừng giao dịch và không ghi đáp án khi tx.question.createManyAndReturn thất bại', async () => {
    const { service, accountService, tx } = createExamServiceHarness();
    const dto = buildValidCreateExamDto();

    accountService.getRoleNameByAccountId.mockResolvedValue('ADMIN');
    tx.examSet.findUnique.mockResolvedValue({ examSetId: dto.examSetId });
    tx.exam.create.mockResolvedValue({ examId: 'exam-01' });
    tx.part.create.mockResolvedValue({ partId: 'part-01' });
    tx.questionGroup.create.mockResolvedValue({ groupId: 'group-01' });
    tx.question.createManyAndReturn.mockRejectedValue(new Error('write failed'));

    await expect(service.create(dto, 'acc-admin')).rejects.toThrow('write failed');
    expect(tx.questionAnswer.upsert).not.toHaveBeenCalled();
  });
});
