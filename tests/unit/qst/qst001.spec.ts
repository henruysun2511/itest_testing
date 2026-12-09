import { NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamRepository } from 'modules/exam/repositories/exam.repository';
import { ExamService } from 'modules/exam/services/exam.service';
import { ExamShuffleHelper } from 'shared/helpers';

function createExamServiceHarness() {
  const examRepo = {
    findDetailById: jest.fn(),
    findExamCodeByAttemptId: jest.fn().mockResolvedValue(null),
    findById: jest.fn(),
    updateById: jest.fn(),
    findManyByExamSetId: jest.fn(),
    countByExamSetId: jest.fn(),
  };
  const accountService = { getRoleNameByAccountId: jest.fn() };
  const geminiService = {};
  const questionAnswerService = {};
  const examSetService = {};
  const prisma = { $transaction: jest.fn() };
  const storageService = { getSignedUrl: jest.fn() };

  const service = new ExamService(
    examRepo as any,
    accountService as any,
    geminiService as any,
    questionAnswerService as any,
    examSetService as any,
    prisma as any,
    storageService as any,
  );

  return { service, examRepo };
}

function buildSampleExamDetail(examId = '6f1c2a4e-1d2b-4c3a-9b8e-111111111111') {
  return {
    examId,
    title: 'Đề Toán 01',
    examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
    parts: [
      {
        partId: 'part-1',
        partIndex: 1,
        content: 'Phần 1',
        mediaUrls: [],
        questionGroup: [
          {
            groupId: 'group-1',
            groupIndex: 1,
            instruction: '',
            questions: [
              {
                questionId: 'q-1',
                questionNumber: 1,
                questionType: 'SINGLE_CHOICE',
                content: '1 + 1 = ?',
                options: [
                  { label: 'A', text: '2' },
                  { label: 'B', text: '3' },
                ],
              },
              {
                questionId: 'q-2',
                questionNumber: 2,
                questionType: 'MULTIPLE_CHOICE',
                content: 'Số chẵn?',
                options: [
                  { label: 'A', text: '2' },
                  { label: 'B', text: '4' },
                  { label: 'C', text: '5' },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

describe('QST001 - Unit Tests (FR-QST-001: Xem chi tiết đề thi)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-QST001-01: Trả về đầy đủ cấu trúc phần, nhóm, câu hỏi, lựa chọn theo đúng dữ liệu khi đề tồn tại', async () => {
    const { service, examRepo } = createExamServiceHarness();
    const examId = '6f1c2a4e-1d2b-4c3a-9b8e-111111111111';
    const expected = buildSampleExamDetail(examId);

    examRepo.findDetailById.mockResolvedValue(expected);

    const result = await service.getDetailByIdOrThrow(examId);

    expect(examRepo.findDetailById).toHaveBeenCalledTimes(1);
    expect(examRepo.findDetailById).toHaveBeenCalledWith(examId);
    expect(result).toEqual(expected);
    expect(result.parts[0].questionGroup[0].questions.map((q) => q.questionNumber)).toEqual([1, 2]);
  });

  it('UT-QST001-02: Ném NotFoundException khi mã đề không tồn tại hoặc sai định dạng', async () => {
    const { service, examRepo } = createExamServiceHarness();
    examRepo.findDetailById.mockResolvedValue(null);

    for (const examId of ['00000000-0000-0000-0000-000000000000', 'abc']) {
      await expect(service.getDetailByIdOrThrow(examId)).rejects.toThrow(
        new NotFoundException(SAFE_MESSAGES.NOT_FOUND),
      );
      expect(examRepo.findDetailById).toHaveBeenCalledWith(examId);
    }
  });

  it('UT-QST001-03: Repository truy vấn chi tiết đề thi theo đúng examId, deletedAt và thứ tự quan hệ', async () => {
    const examId = '6f1c2a4e-1d2b-4c3a-9b8e-111111111111';
    const sample = buildSampleExamDetail(examId);
    const findUnique = jest.fn().mockResolvedValue(sample);
    const repository = new ExamRepository({ exam: { findUnique } } as any);

    const result = await repository.findDetailById(examId);

    expect(result).toEqual(sample);
    expect(findUnique).toHaveBeenCalledTimes(1);
    const queryArg = findUnique.mock.calls[0][0];
    expect(queryArg.where).toEqual({ examId, deletedAt: null });
    expect(queryArg.select.parts.orderBy).toEqual({ partIndex: 'asc' });
    expect(queryArg.select.parts.select.questionGroup.orderBy).toEqual({ groupIndex: 'asc' });
    expect(queryArg.select.parts.select.questionGroup.select.questions.orderBy).toEqual({
      questionNumber: 'asc',
    });
  });

  it('UT-QST001-04: Repository sử dụng cấu trúc select chứa đúng các trường và quan hệ theo thiết kế', async () => {
    const examId = '6f1c2a4e-1d2b-4c3a-9b8e-111111111111';
    const findUnique = jest.fn().mockResolvedValue(buildSampleExamDetail(examId));
    const repository = new ExamRepository({ exam: { findUnique } } as any);

    await repository.findDetailById(examId);

    const selectArg = findUnique.mock.calls[0][0].select;
    expect(selectArg).toEqual({
      examId: true,
      title: true,
      examSetId: true,
      examCodes: true,
      parts: {
        orderBy: { partIndex: 'asc' },
        select: {
          partId: true,
          partIndex: true,
          content: true,
          mediaUrls: true,
          questionGroup: {
            orderBy: { groupIndex: 'asc' },
            select: {
              groupId: true,
              groupIndex: true,
              instruction: true,
              mediaUrls: true,
              questions: {
                orderBy: { questionNumber: 'asc' },
                select: {
                  questionId: true,
                  questionNumber: true,
                  questionType: true,
                  content: true,
                  options: true,
                },
              },
            },
          },
        },
      },
    });
  });

  it('UT-QST001-05: Chuyển tiếp lỗi PrismaClientKnownRequestError khi repository thất bại', async () => {
    const { service, examRepo } = createExamServiceHarness();
    const prismaError = new Prisma.PrismaClientKnownRequestError('Connection lost', {
      code: 'P1001',
      clientVersion: 'x',
    });
    examRepo.findDetailById.mockRejectedValue(prismaError);

    await expect(service.getDetailByIdOrThrow('6f1c2a4e-1d2b-4c3a-9b8e-111111111111')).rejects.toBe(
      prismaError,
    );
  });

  it('UT-QST001-06: Lấy nội dung đề theo mã lượt làm bài để xáo trộn và từ chối khi đề không tồn tại', async () => {
    const { service, examRepo } = createExamServiceHarness();
    const examId = '6f1c2a4e-1d2b-4c3a-9b8e-111111111111';
    const attemptId = 'attempt-001';
    const sample = buildSampleExamDetail(examId);
    const expectedParts = ExamShuffleHelper.shuffleExam(JSON.parse(JSON.stringify(sample.parts)), attemptId);
    const shuffleSpy = jest.spyOn(ExamShuffleHelper, 'shuffleExam');

    examRepo.findDetailById.mockResolvedValueOnce(sample).mockResolvedValueOnce(null);

    const content = await service.getExamContent(attemptId, examId);
    expect(shuffleSpy).toHaveBeenCalledWith(expect.any(Array), attemptId);
    expect(content.parts).toEqual(expectedParts);

    await expect(service.getExamContent(attemptId, '00000000-0000-0000-0000-000000000000')).rejects.toThrow(
      new NotFoundException('Đề thi không tồn tại'),
    );
    expect(shuffleSpy).toHaveBeenCalledTimes(1);
  });
});
