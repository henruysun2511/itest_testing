import { BadRequestException, ForbiddenException, HttpException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from 'generated/prisma/client';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamSessionHandlingService } from 'modules/exam-session-handling/services/exam-session-handling.service';
import { CreateExamSessionHandlingDto } from 'modules/exam-session-handling/dtos/create-exam-session-handling.dto';
import { FraudDetailService } from 'modules/fraud-detail/services/fraud-detail.service';
import { FraudDetailRepository } from 'modules/fraud-detail/repositories/fraud-detail.repository';

const dto = (type = 'WARNING') =>
  ({ studentId: 'stu-01', examSessionId: 'ses-01', reason: 'Sử dụng điện thoại', type }) as CreateExamSessionHandlingDto;

/** Service với các bước kiểm tra tiên quyết mặc định đều đạt. */
function handlingService() {
  const repo = { findManyWithSearch: jest.fn(), countWithSearch: jest.fn() };
  const tx = {
    examSessionHandling: {
      create: jest.fn(async ({ data }: any) => ({ examSessionHandlingId: 'h-01', ...data })),
    },
    examAttempt: { update: jest.fn().mockResolvedValue({}) },
  };
  const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)) };
  const sse = { notifySessionHandlingEvent: jest.fn() };
  const examSessionService = { findStatusById: jest.fn().mockResolvedValue('IN_PROGRESS') };
  const teacherService = { isTeacherAssignedToSession: jest.fn().mockResolvedValue(true) };
  const attemptService = {
    findByStudentIdAndExamSessionId: jest.fn().mockResolvedValue({ examAttemptId: '550e8400-e29b-41d4-a716-446655440010', status: 'IN_PROGRESS' }),
    finalizeSuspendedAttempt: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ExamSessionHandlingService(
    repo as any, prisma as any, sse as any, examSessionService as any, teacherService as any, attemptService as any,
  );
  return { service, repo, tx, prisma, sse, examSessionService, teacherService, attemptService };
}

describe('MON004 - Unit Tests (FR-MON-004: Xử lý vi phạm)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-MON004-01: Chỉ lập quyết định khi ca thi IN_PROGRESS', async () => {
    for (const status of ['NOT_STARTED', 'PAUSE', 'FINISHED', null]) {
      const { service, examSessionService, teacherService, attemptService, prisma } = handlingService();
      examSessionService.findStatusById.mockResolvedValue(status);

      await expect(service.create('550e8400-e29b-41d4-a716-446655440010', dto(), 'acc-gv01')).rejects.toThrow(new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED));
      expect(teacherService.isTeacherAssignedToSession).not.toHaveBeenCalled();
      expect(attemptService.findByStudentIdAndExamSessionId).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }

    const { service, teacherService } = handlingService();
    await service.create('550e8400-e29b-41d4-a716-446655440010', dto(), 'acc-gv01');
    expect(teacherService.isTeacherAssignedToSession).toHaveBeenCalled();
  });

  it('UT-MON004-02: Giám thị không được phân công bị từ chối Forbidden', async () => {
    const { service, teacherService, attemptService, prisma } = handlingService();
    teacherService.isTeacherAssignedToSession.mockResolvedValue(false);

    await expect(service.create('550e8400-e29b-41d4-a716-446655440010', dto(), 'acc-gv02')).rejects.toThrow(new ForbiddenException(SAFE_MESSAGES.ACCESS_DENIED));
    expect(teacherService.isTeacherAssignedToSession).toHaveBeenCalledWith('acc-gv02', 'ses-01');
    expect(attemptService.findByStudentIdAndExamSessionId).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-MON004-03: Thí sinh không có lượt thi trong ca thì NotFound', async () => {
    const { service, attemptService, prisma } = handlingService();
    attemptService.findByStudentIdAndExamSessionId.mockResolvedValue(null);

    await expect(service.create('550e8400-e29b-41d4-a716-446655440010', dto(), 'acc-gv01')).rejects.toThrow(new NotFoundException('Thí sinh không thuộc ca thi này'));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-MON004-04: Loại quyết định ánh xạ đúng trạng thái lượt thi', async () => {
    const cases: Array<[string, string | null]> = [
      ['STOP_FOR_SESSION_TRANSFER', 'TRANSFERRED'], ['SUSPENSION', null], ['WARNING', null], ['REPRIMAND', null],
    ];
    for (const [type, nextStatus] of cases) {
      const { service, tx, attemptService } = handlingService();
      await service.create('550e8400-e29b-41d4-a716-446655440010', dto(type), 'acc-gv01');

      expect(tx.examSessionHandling.create).toHaveBeenCalledTimes(1);
      if (nextStatus) {
        expect(tx.examAttempt.update).toHaveBeenCalledWith({ where: { examAttemptId: '550e8400-e29b-41d4-a716-446655440010' }, data: { status: nextStatus } });
      } else {
        expect(tx.examAttempt.update).not.toHaveBeenCalled();
      }
      if (type === 'SUSPENSION') {
        expect(attemptService.finalizeSuspendedAttempt).toHaveBeenCalledWith(
          'ses-01', expect.objectContaining({ examAttemptId: '550e8400-e29b-41d4-a716-446655440010' }),
        );
      }
    }
  });

  it('UT-MON004-05: Lưu quyết định WARNING đủ dữ liệu, thông báo thí sinh sau khi commit', async () => {
    const { service, tx, sse } = handlingService();

    const result = await service.create('550e8400-e29b-41d4-a716-446655440010', dto('WARNING'), 'acc-gv01');

    expect(tx.examSessionHandling.create).toHaveBeenCalledWith({
      data: { reason: 'Sử dụng điện thoại', studentId: 'stu-01', examSessionId: 'ses-01', createdBy: 'acc-gv01', type: 'WARNING' },
    });
    expect(tx.examAttempt.update).not.toHaveBeenCalled();
    expect(sse.notifySessionHandlingEvent).toHaveBeenCalledTimes(1);
    expect(sse.notifySessionHandlingEvent).toHaveBeenCalledWith('ses-01', 'stu-01', 'WARNING', { reason: 'Sử dụng điện thoại', examAttemptId: '550e8400-e29b-41d4-a716-446655440010' });
    expect(result).toEqual({
      examSessionHandlingId: 'h-01', reason: 'Sử dụng điện thoại', studentId: 'stu-01', examSessionId: 'ses-01', createdBy: 'acc-gv01', type: 'WARNING',
    });
  });

  it('UT-MON004-06: Lỗi P2025 khi đổi trạng thái được ném ra, không thông báo', async () => {
    const { service, tx, sse } = handlingService();
    const p2025 = new Prisma.PrismaClientKnownRequestError('Record to update not found', { code: 'P2025', clientVersion: '6.19.2' });
    tx.examAttempt.update.mockRejectedValue(p2025);

    const err = await service.create('550e8400-e29b-41d4-a716-446655440010', dto('STOP_FOR_SESSION_TRANSFER'), 'acc-gv01').catch((e) => e);
    expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(err.code).toBe('P2025');
    expect(tx.examSessionHandling.create).toHaveBeenCalledTimes(1);
    expect(sse.notifySessionHandlingEvent).not.toHaveBeenCalled();
  });

  it('UT-MON004-07: Mã lượt thi trên đường dẫn phải thuộc đúng thí sinh/ca thi (BR-MON-004-03)', async () => {
    const { service, tx } = handlingService();

    const err = await service.create('550e8400-e29b-41d4-a716-446655440099', dto('STOP_FOR_SESSION_TRANSFER'), 'acc-gv01').catch((e) => e);

    expect(err).toBeInstanceOf(NotFoundException);
    expect(tx.examAttempt.update).not.toHaveBeenCalled();
  });

  it('UT-MON004-08: Ràng buộc CreateExamSessionHandlingDto (whitelist + forbidNonWhitelisted)', async () => {
    const valid = {
      studentId: '550e8400-e29b-41d4-a716-446655440001', examSessionId: '550e8400-e29b-41d4-a716-446655440002',
      reason: 'Sử dụng tài liệu', type: 'WARNING',
    };
    const constraintsOf = async (plain: object, prop: string) =>
      (await validate(plainToInstance(CreateExamSessionHandlingDto, plain), { whitelist: true, forbidNonWhitelisted: true }))
        .find((e) => e.property === prop)?.constraints;

    expect(await constraintsOf({ ...valid, reason: '' }, 'reason')).toHaveProperty('isNotEmpty');
    expect(await constraintsOf({ ...valid, reason: ' ' }, 'reason')).toHaveProperty('matches');
    for (const type of ['EXPEL', 'warning']) expect(await constraintsOf({ ...valid, type }, 'type')).toHaveProperty('isEnum');
    expect(await constraintsOf({ ...valid, studentId: 'abc' }, 'studentId')).toHaveProperty('isUuid');
    const { examSessionId: _omit, ...withoutSession } = valid;
    const missing = await constraintsOf(withoutSession, 'examSessionId');
    expect(missing).toHaveProperty('isUuid');
    expect(missing).toHaveProperty('isNotEmpty');
    expect(await constraintsOf({ ...valid, createdBy: 'acc-gv01' }, 'createdBy')).toEqual({ whitelistValidation: 'property createdBy should not exist' });
    expect(await validate(plainToInstance(CreateExamSessionHandlingDto, valid), { whitelist: true, forbidNonWhitelisted: true })).toHaveLength(0);
  });

  it('UT-MON004-09: FraudDetailService.findById ánh xạ chi tiết vi phạm, chịu dữ liệu thiếu', async () => {
    const repo = { findByIdWithStudent: jest.fn() };
    const service = new FraudDetailService(repo as any);
    const occurredAt = new Date('2026-03-14T01:30:00Z');
    const base = { fraudDetailId: 'fd-1', examAttemptId: 'att-01', fraudType: 'TAB_SWITCHING', occurredAt };

    repo.findByIdWithStudent.mockResolvedValueOnce(null);
    await expect(service.findById('fd-1')).rejects.toThrow(new NotFoundException('Fraud detail not found'));

    repo.findByIdWithStudent.mockResolvedValueOnce({
      ...base,
      examAttempt: { examSessionId: 'ses-01', examSession: { examSessionCode: 'ES001' }, student: { studentCode: 'SV001', account: { profile: { fullName: 'Nguyễn Văn A' } } } },
    });
    await expect(service.findById('fd-1')).resolves.toEqual({
      fraudDetailId: 'fd-1', examAttemptId: 'att-01', examSessionId: 'ses-01', examSessionCode: 'ES001',
      fraudType: 'TAB_SWITCHING', occurredAt, fullName: 'Nguyễn Văn A', studentCode: 'SV001',
    });

    repo.findByIdWithStudent.mockResolvedValueOnce({
      ...base,
      examAttempt: { examSessionId: 'ses-01', examSession: { examSessionCode: 'ES001' }, student: { studentCode: 'SV001', account: { profile: null } } },
    });
    await expect(service.findById('fd-1')).resolves.toMatchObject({ fullName: null, studentCode: 'SV001' });

    repo.findByIdWithStudent.mockResolvedValueOnce({ ...base, examAttempt: null });
    await expect(service.findById('fd-1')).resolves.toMatchObject({ examSessionId: null, examSessionCode: null, fullName: null, studentCode: null });
  });

  it('UT-MON004-10: FraudDetailRepository.countWithSearch dựng điều kiện where theo bộ lọc', async () => {
    const prisma = { fraudDetail: { count: jest.fn().mockResolvedValue(0) } };
    const repo = new FraudDetailRepository(prisma as any);
    const byCode = { student: { studentCode: { contains: 'sv2026', mode: 'insensitive' } } };
    const cases: Array<[object, object]> = [
      [{}, {}],
      [{ examSessionId: 'ses-01' }, { examAttempt: { examSessionId: 'ses-01' } }],
      [{ studentCode: 'sv2026' }, { examAttempt: byCode }],
      [{ examSessionId: 'ses-01', studentCode: 'sv2026' }, { examAttempt: { examSessionId: 'ses-01', ...byCode } }],
      [{ studentCode: '' }, {}],
    ];
    for (const [query, where] of cases) {
      prisma.fraudDetail.count.mockClear();
      await repo.countWithSearch(query as any);
      expect(prisma.fraudDetail.count).toHaveBeenCalledWith({ where });
    }
  });

  it('UT-MON004-11: findAll ánh xạ danh sách quyết định và meta phân trang', async () => {
    const { service, repo } = handlingService();
    const createdAt = new Date('2026-03-14T02:00:00Z');
    const query = { examSessionId: 'ses-01', studentCode: 'SV2026', type: 'SUSPENSION', page: 1, limit: 10 } as any;
    const record = {
      examSessionHandlingId: 'h-01', reason: 'Sử dụng tài liệu', studentId: 'stu-01', createdBy: 'acc-gv01', createdAt,
      type: 'SUSPENSION', examSessionId: 'ses-01', student: { studentCode: 'SV2026001' }, examSession: { examSessionCode: 'ES001' },
      creator: { accountId: 'acc-gv01', profile: { fullName: 'Nguyễn Văn A' } },
    };
    repo.findManyWithSearch.mockResolvedValue([record, { ...record, examSessionHandlingId: 'h-02', creator: { accountId: 'acc-gv01', profile: null }, student: null }]);
    repo.countWithSearch.mockResolvedValue(1);

    const result = await service.findAll(query);

    expect(repo.findManyWithSearch).toHaveBeenCalledWith(query);
    expect(repo.countWithSearch).toHaveBeenCalledWith(query);
    expect(result.data[0]).toEqual({
      examSessionHandlingId: 'h-01', reason: 'Sử dụng tài liệu', studentId: 'stu-01', studentCode: 'SV2026001', examSessionId: 'ses-01',
      examSessionCode: 'ES001', teacherId: 'acc-gv01', teacherName: 'Nguyễn Văn A', createdAt, type: 'SUSPENSION',
    });
    expect(result.data[1]).toMatchObject({ teacherName: null, studentCode: null });
    expect(result.meta).toEqual({ total: 1, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false });
  });

  it('UT-MON004-12: Không đổi trạng thái lượt đã COMPLETED / TRANSFERRED', async () => {
    for (const status of ['COMPLETED', 'TRANSFERRED']) {
      for (const type of ['STOP_FOR_SESSION_TRANSFER', 'SUSPENSION']) {
        const { service, attemptService, tx } = handlingService();
        attemptService.findByStudentIdAndExamSessionId.mockResolvedValue({ examAttemptId: '550e8400-e29b-41d4-a716-446655440010', status });

        await expect(service.create('550e8400-e29b-41d4-a716-446655440010', dto(type), 'acc-gv01')).rejects.toThrow();
        expect(tx.examAttempt.update).not.toHaveBeenCalled();
      }
    }
  });
});
