import { BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { CreateExamSessionDto } from 'modules/exam-session/dtos/create-exam-session.dto';

function createMockExamSessionService() {
  const examSessionRepo = {};
  const questionAnswerService = { getAnswersByExamIds: jest.fn() };
  const examService = { getExamsByExamSetId: jest.fn(), getExamsByExamSetIds: jest.fn() };
  const examRegistrationService = {};
  const examDraftService = {};
  const redisService = { getTtl: jest.fn(), set: jest.fn() };
  const sseService = {};
  const examAttemptService = {};
  const tx = {
    examSession: { create: jest.fn(), createMany: jest.fn() },
    examSessionTeacher: { createMany: jest.fn() },
  };
  const prisma = {
    examSessionTeacher: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
  };
  const profileService = {};
  const faceVerificationService = {};
  const studentService = {};
  const teacherService = {};
  const logger = { setContext: jest.fn(), log: jest.fn(), warn: jest.fn(), error: jest.fn() };

  const service = new ExamSessionService(
    examSessionRepo as any,
    questionAnswerService as any,
    examService as any,
    examRegistrationService as any,
    examDraftService as any,
    redisService as any,
    sseService as any,
    examAttemptService as any,
    prisma as any,
    profileService as any,
    faceVerificationService as any,
    studentService as any,
    teacherService as any,
    logger as any,
  );

  return { service, examService, questionAnswerService, redisService, prisma, tx };
}

describe('SES001 - Unit Tests (FR-SES-001: Tạo ca thi)', () => {
  const fixedNow = new Date('2026-12-04T08:00:00Z');
  const validDto: CreateExamSessionDto = {
    examSessionCode: 'KTPM-2612-01',
    examSetId: '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e01',
    date: '2026-12-20T07:00:00Z',
    room: 'P.A101',
    duration: 90,
    isCameraRequired: true,
  };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(fixedNow);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SES001-01: Tạo ca thi trong transaction, ghi createdBy và cache đáp án lên Redis', async () => {
    const { service, examService, questionAnswerService, redisService, tx } = createMockExamSessionService();

    examService.getExamsByExamSetId.mockResolvedValue([{ examId: 'ex-1' }, { examId: 'ex-2' }]);
    questionAnswerService.getAnswersByExamIds.mockResolvedValue([
      { examId: 'ex-1', questionId: 'q1', correctAnswer: ['A'], points: 1 },
      { examId: 'ex-1', questionId: 'q2', correctAnswer: ['B'], points: 1 },
      { examId: 'ex-1', questionId: 'q3', correctAnswer: ['C'], points: 1 },
      { examId: 'ex-2', questionId: 'q4', correctAnswer: ['D'], points: 1 },
      { examId: 'ex-2', questionId: 'q5', correctAnswer: ['A'], points: 1 },
    ]);
    redisService.getTtl.mockResolvedValue(-2);
    const createdSession = { examSessionId: 'ses-001', ...validDto, status: 'NOT_STARTED', createdBy: 'acc-admin-01' };
    tx.examSession.create.mockResolvedValue(createdSession);

    const result = await service.create(validDto, 'acc-admin-01');

    const expectedTtl =
      Math.floor((new Date('2026-12-20T07:00:00Z').getTime() - fixedNow.getTime()) / 1000) + 90 * 60 + 2 * 3600;

    expect(redisService.set).toHaveBeenCalledTimes(2);
    expect(redisService.set).toHaveBeenCalledWith('exam:ex-1:answers', expect.any(Array), expectedTtl);
    expect(redisService.set).toHaveBeenCalledWith('exam:ex-2:answers', expect.any(Array), expectedTtl);
    expect(tx.examSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        examSessionCode: 'KTPM-2612-01',
        createdBy: 'acc-admin-01',
      }),
    });
    expect(tx.examSession.create.mock.calls[0][0].data).not.toHaveProperty('teacherIds');
    expect(tx.examSessionTeacher.createMany).not.toHaveBeenCalled();
    expect(result).toEqual(createdSession);
  });

  it('UT-SES001-02: Loại bỏ mã giám thị trùng lặp và lưu phân công trong transaction', async () => {
    const { service, examService, questionAnswerService, redisService, tx } = createMockExamSessionService();
    const t1 = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
    const t2 = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5e';

    examService.getExamsByExamSetId.mockResolvedValue([{ examId: 'ex-1' }]);
    questionAnswerService.getAnswersByExamIds.mockResolvedValue([]);
    redisService.getTtl.mockResolvedValue(-2);
    tx.examSession.create.mockResolvedValue({ examSessionId: 'ses-001', status: 'NOT_STARTED' });

    await service.create({ ...validDto, teacherIds: [t1, t1, t2] }, 'acc-admin-01');

    expect(tx.examSession.create.mock.calls[0][0].data).not.toHaveProperty('teacherIds');
    expect(tx.examSessionTeacher.createMany).toHaveBeenCalledTimes(1);
    expect(tx.examSessionTeacher.createMany).toHaveBeenCalledWith({
      data: [
        { examSessionId: 'ses-001', teacherId: t1 },
        { examSessionId: 'ses-001', teacherId: t2 },
      ],
    });
  });

  it('UT-SES001-03: Từ chối tạo ca thi khi bộ đề chưa có đề thi', async () => {
    const { service, examService, questionAnswerService, redisService, prisma } = createMockExamSessionService();
    examService.getExamsByExamSetId.mockResolvedValue([]);

    await expect(
      service.create({ ...validDto, examSetId: '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e02' }, 'acc-admin-01'),
    ).rejects.toThrow(new BadRequestException('Bộ đề chưa có đề nào'));

    expect(questionAnswerService.getAnswersByExamIds).not.toHaveBeenCalled();
    expect(redisService.set).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-SES001-04: Kiểm tra ràng buộc CreateExamSessionDto với dữ liệu hợp lệ và lỗi', async () => {
    const validSample = {
      examSessionCode: 'KTPM-2612-01',
      examSetId: '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e01',
      date: '2026-12-20T07:00:00Z',
      room: 'P.A101',
      duration: 1,
      isCameraRequired: false,
      teacherIds: ['9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d'],
    };

    expect(await validate(plainToInstance(CreateExamSessionDto, validSample))).toHaveLength(0);

    const invalidCases: Array<{ patch: Record<string, unknown>; prop: string; constraint: string }> = [
      { patch: { duration: 0 }, prop: 'duration', constraint: 'min' },
      { patch: { duration: -1 }, prop: 'duration', constraint: 'min' },
      { patch: { duration: 1.5 }, prop: 'duration', constraint: 'isInt' },
      { patch: { duration: '90' }, prop: 'duration', constraint: 'isInt' },
      { patch: { date: '20/12/2026' }, prop: 'date', constraint: 'isDateString' },
      { patch: { room: '' }, prop: 'room', constraint: 'isNotEmpty' },
      { patch: { examSessionCode: '' }, prop: 'examSessionCode', constraint: 'isNotEmpty' },
      { patch: { examSetId: 'abc' }, prop: 'examSetId', constraint: 'isUuid' },
      { patch: { isCameraRequired: 'yes' }, prop: 'isCameraRequired', constraint: 'isBoolean' },
      { patch: { teacherIds: ['123'] }, prop: 'teacherIds', constraint: 'isUuid' },
      { patch: { teacherIds: 'abc' }, prop: 'teacherIds', constraint: 'isArray' },
    ];

    for (const c of invalidCases) {
      const errors = await validate(plainToInstance(CreateExamSessionDto, { ...validSample, ...c.patch }));
      const matched = errors.find((e) => e.property === c.prop);
      expect(matched).toBeDefined();
      expect(matched?.constraints).toHaveProperty(c.constraint);
    }
  });

  it('UT-SES001-05: Từ chối tạo hàng loạt ca thi khi danh sách rỗng hoặc undefined', async () => {
    const { service, examService, prisma } = createMockExamSessionService();

    await expect(service.createMany([], 'acc-admin-01')).rejects.toThrow(
      new BadRequestException('Danh sách ca thi không được để trống'),
    );
    await expect(service.createMany(undefined as any, 'acc-admin-01')).rejects.toThrow(
      new BadRequestException('Danh sách ca thi không được để trống'),
    );

    expect(examService.getExamsByExamSetIds).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-SES001-06: Từ chối toàn bộ danh sách nếu một bộ đề chưa có đề thi', async () => {
    const { service, examService, redisService, prisma } = createMockExamSessionService();
    const setA = '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e01';
    const setEmpty = '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e02';

    examService.getExamsByExamSetIds.mockResolvedValue([
      { examId: 'ex-1', examSetId: setA },
      { examId: 'ex-2', examSetId: setA },
    ]);

    const rows: CreateExamSessionDto[] = [
      { ...validDto, examSessionCode: 'S1', examSetId: setA },
      { ...validDto, examSessionCode: 'S2', examSetId: setA },
      { ...validDto, examSessionCode: 'S3', examSetId: setEmpty },
    ];

    await expect(service.createMany(rows, 'acc-admin-01')).rejects.toThrow(
      new BadRequestException(`Bộ đề ${setEmpty} chưa có đề nào`),
    );
    expect(redisService.set).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-SES001-07: Tạo đủ ca thi hàng loạt, loại trùng giám thị và TTL theo ca muộn nhất', async () => {
    const { service, examService, questionAnswerService, redisService, tx } = createMockExamSessionService();
    const setA = '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e01';
    const setB = '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e03';
    const t1 = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';

    examService.getExamsByExamSetIds.mockResolvedValue([
      { examId: 'ex-1', examSetId: setA },
      { examId: 'ex-3', examSetId: setB },
    ]);
    questionAnswerService.getAnswersByExamIds.mockResolvedValue([
      { examId: 'ex-1', questionId: 'q1', correctAnswer: ['A'], points: 1 },
      { examId: 'ex-3', questionId: 'q2', correctAnswer: ['B'], points: 1 },
    ]);
    redisService.getTtl.mockResolvedValue(-2);
    tx.examSession.createMany.mockResolvedValue({ count: 3 });

    const rows: CreateExamSessionDto[] = [
      { ...validDto, examSessionCode: 'S1', examSetId: setA, date: '2026-12-20T07:00:00Z', duration: 60, teacherIds: [t1, t1] },
      { ...validDto, examSessionCode: 'S2', examSetId: setA, date: '2026-12-20T09:00:00Z', duration: 90 },
      { ...validDto, examSessionCode: 'S3', examSetId: setB, date: '2026-12-21T07:00:00Z', duration: 60 },
    ];

    const res = await service.createMany(rows, 'acc-admin-01');
    expect(res).toEqual({ count: 3 });
    expect(tx.examSession.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ examSessionCode: 'S1', createdBy: 'acc-admin-01', examSessionId: expect.any(String) }),
        expect.objectContaining({ examSessionCode: 'S2', createdBy: 'acc-admin-01', examSessionId: expect.any(String) }),
        expect.objectContaining({ examSessionCode: 'S3', createdBy: 'acc-admin-01', examSessionId: expect.any(String) }),
      ]),
    });
    expect(tx.examSessionTeacher.createMany).toHaveBeenCalledWith({
      data: [{ examSessionId: expect.any(String), teacherId: t1 }],
    });

    const expectedLatestTtl =
      Math.floor((new Date('2026-12-20T09:00:00Z').getTime() - fixedNow.getTime()) / 1000) + 90 * 60 + 2 * 3600;
    expect(redisService.set).toHaveBeenCalledWith('exam:ex-1:answers', expect.any(Array), expectedLatestTtl);
  });

  it('UT-SES001-08: Trả về đúng lỗi khi transaction tạo ca thi thất bại', async () => {
    const { service, examService, questionAnswerService, redisService, prisma } = createMockExamSessionService();
    examService.getExamsByExamSetId.mockResolvedValue([{ examId: 'ex-1' }]);
    questionAnswerService.getAnswersByExamIds.mockResolvedValue([{ examId: 'ex-1', questionId: 'q1', correctAnswer: ['A'], points: 1 }]);
    redisService.getTtl.mockResolvedValue(-2);

    const fkError = Object.assign(new Error('Foreign key constraint failed'), { code: 'P2003' });
    prisma.$transaction.mockRejectedValue(fkError);

    await expect(
      service.create({ ...validDto, teacherIds: ['9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d'] }, 'acc-admin-01'),
    ).rejects.toMatchObject({ code: 'P2003' });
    expect(redisService.set).toHaveBeenCalledTimes(1);
  });

  it('UT-SES001-09: Từ chối tạo ca thi có ngày trong quá khứ', async () => {
    const { service, examService, questionAnswerService, redisService, tx } = createMockExamSessionService();
    examService.getExamsByExamSetId.mockResolvedValue([{ examId: 'ex-1' }]);
    questionAnswerService.getAnswersByExamIds.mockResolvedValue([]);
    redisService.getTtl.mockResolvedValue(-2);
    tx.examSession.create.mockResolvedValue({ examSessionId: 'ses-past' });

    await expect(
      service.create({ ...validDto, date: '2026-11-01T07:00:00Z', duration: 60 }, 'acc-admin-01'),
    ).rejects.toThrow(BadRequestException);

    expect(redisService.getTtl).not.toHaveBeenCalled();
    expect(redisService.set).not.toHaveBeenCalled();
    expect(tx.examSession.create).not.toHaveBeenCalled();
  });
});
