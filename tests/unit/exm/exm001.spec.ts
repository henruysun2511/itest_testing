import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExamSetStatus, Prisma } from 'generated/prisma/client';
import { CreateExamSetDto, UpdateExamSetDto } from 'modules/exam-set/dtos';
import { ExamSetSearchDto } from 'modules/exam-set/dtos/exam-set-search.dto';
import { ExamSetRepository } from 'modules/exam-set/repositories/exam-set.repository';
import { ExamSetService } from 'modules/exam-set/services/exam-set.service';

function createExamSetServiceHarness() {
  const repo = {
    create: jest.fn(),
    update: jest.fn(),
    findById: jest.fn(),
    findByIds: jest.fn(),
    softDelete: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
  };
  const roleService = {};
  const service = new ExamSetService(repo as any, roleService as any);

  return { service, repo };
}

describe('EXM001 - Unit Tests (FR-EXM-001: Quản lý bộ đề)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-EXM001-01: ExamSetService.create gán trạng thái PENDING cho TEACHER và APPROVED cho ADMIN/khác', async () => {
    const { service, repo } = createExamSetServiceHarness();
    const dto: CreateExamSetDto = {
      name: 'KT2_NLSUD_K26_1',
      courseId: '3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd',
    };

    repo.create
      .mockResolvedValueOnce({ examSetId: 'es-1', status: ExamSetStatus.APPROVED })
      .mockResolvedValueOnce({ examSetId: 'es-2', status: ExamSetStatus.PENDING });

    await expect(
      service.create(dto, { accountId: 'acc-admin', roleName: 'ADMIN' }),
    ).resolves.toEqual({ examSetId: 'es-1', status: ExamSetStatus.APPROVED });
    expect(repo.create).toHaveBeenNthCalledWith(
      1,
      { ...dto, status: ExamSetStatus.APPROVED },
      'acc-admin',
    );

    await expect(
      service.create(dto, { accountId: 'acc-gv', roleName: 'TEACHER' }),
    ).resolves.toEqual({ examSetId: 'es-2', status: ExamSetStatus.PENDING });
    expect(repo.create).toHaveBeenNthCalledWith(
      2,
      { ...dto, status: ExamSetStatus.PENDING },
      'acc-gv',
    );
  });

  it('UT-EXM001-02: ExamSetService.findAll trả đúng 10 bản ghi trang 2 và tổng số 25 bản ghi', async () => {
    const { service, repo } = createExamSetServiceHarness();
    const items = Array.from({ length: 10 }, (_, idx) => ({ examSetId: `es-${idx + 1}` }));
    const query = {
      page: 2,
      limit: 10,
      search: 'giữa kỳ',
      sortBy: 'createdAt',
      sortOrder: 'desc',
      skip: 10,
    } as any;

    repo.findMany.mockResolvedValue(items);
    repo.count.mockResolvedValue(25);

    const result = await service.findAll(query);

    expect(repo.findMany).toHaveBeenCalledWith(query);
    expect(repo.count).toHaveBeenCalledWith(query);
    expect(result.data).toHaveLength(10);
    expect(result.meta).toEqual({
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('UT-EXM001-03: ExamSetRepository.findMany bỏ lọc tên khi search rỗng và lọc insensitive khi có từ khóa', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const repository = new ExamSetRepository({ examSet: { findMany, count } } as any);

    await repository.findMany({
      search: '',
      skip: 0,
      limit: 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    } as any);
    expect(findMany.mock.calls[0][0].where).toEqual({ deletedAt: null });

    await repository.findMany({
      search: 'Toán',
      skip: 0,
      limit: 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    } as any);
    expect(findMany.mock.calls[1][0].where).toEqual({
      OR: [{ name: { contains: 'Toán', mode: 'insensitive' } }],
      deletedAt: null,
    });
  });

  it('UT-EXM001-04: ExamSetSearchDto kiểm tra page, limit, sortBy, sortOrder và trim search', async () => {
    const valid1 = plainToInstance(ExamSetSearchDto, { page: '1', limit: '1' });
    expect(valid1.page).toBe(1);
    expect(valid1.limit).toBe(1);
    expect(await validate(valid1)).toHaveLength(0);

    const valid100 = plainToInstance(ExamSetSearchDto, { page: '1', limit: '100' });
    expect(valid100.limit).toBe(100);
    expect(await validate(valid100)).toHaveLength(0);

    const trimmed = plainToInstance(ExamSetSearchDto, { search: '  toan  ' });
    expect(trimmed.search).toBe('toan');
    expect(await validate(trimmed)).toHaveLength(0);

    const sortDesc = plainToInstance(ExamSetSearchDto, { sortOrder: '0' });
    expect(sortDesc.sortOrder).toBe('desc');
    expect(await validate(sortDesc)).toHaveLength(0);

    const sortAsc = plainToInstance(ExamSetSearchDto, { sortOrder: '1' });
    expect(sortAsc.sortOrder).toBe('asc');
    expect(await validate(sortAsc)).toHaveLength(0);

    const invalidCases: Array<{ input: Record<string, unknown>; property: string }> = [
      { input: { page: '0' }, property: 'page' },
      { input: { limit: '0' }, property: 'limit' },
      { input: { limit: '101' }, property: 'limit' },
      { input: { sortBy: 'name' }, property: 'sortBy' },
      { input: { sortOrder: '2' }, property: 'sortOrder' },
    ];

    for (const item of invalidCases) {
      const errors = await validate(plainToInstance(ExamSetSearchDto, item.input));
      expect(errors.some((e) => e.property === item.property)).toBe(true);
    }
  });

  it('UT-EXM001-05: CreateExamSetDto và UpdateExamSetDto kiểm tra tính bắt buộc và định dạng UUID', async () => {
    const uuid = '3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd';

    expect(await validate(plainToInstance(CreateExamSetDto, { name: 'Đề A', courseId: uuid }))).toHaveLength(0);
    expect(
      (await validate(plainToInstance(CreateExamSetDto, { name: '', courseId: uuid }))).some(
        (e) => e.property === 'name',
      ),
    ).toBe(true);
    expect(
      (await validate(plainToInstance(CreateExamSetDto, { name: 'Đề A', courseId: 'abc' }))).some(
        (e) => e.property === 'courseId',
      ),
    ).toBe(true);
    expect(
      (await validate(plainToInstance(CreateExamSetDto, { courseId: uuid }))).some(
        (e) => e.property === 'name',
      ),
    ).toBe(true);

    expect(await validate(plainToInstance(UpdateExamSetDto, { name: 'Đề B' }))).toHaveLength(0);
    expect(await validate(plainToInstance(UpdateExamSetDto, {}))).toHaveLength(0);
  });

  it('UT-EXM001-06: ExamSetRepository.softDelete cập nhật deletedAt theo thời gian hiện tại và không gọi delete vật lý', async () => {
    const fixedDate = new Date('2026-12-08T10:00:00.000Z');
    jest.useFakeTimers().setSystemTime(fixedDate);

    const update = jest.fn().mockResolvedValue({ examSetId: 'exam-set-123', deletedAt: fixedDate });
    const del = jest.fn();
    const repository = new ExamSetRepository({ examSet: { update, delete: del } } as any);

    await repository.softDelete('exam-set-123');

    expect(update).toHaveBeenCalledWith({
      where: { examSetId: 'exam-set-123' },
      data: { deletedAt: fixedDate },
    });
    expect(del).not.toHaveBeenCalled();
  });

  it('UT-EXM001-07: ExamSetService.update chuyển tiếp lỗi P2025 và lỗi DB mà không gọi softDelete', async () => {
    const { service, repo } = createExamSetServiceHarness();
    const p2025 = new Prisma.PrismaClientKnownRequestError('Record to update not found', {
      code: 'P2025',
      clientVersion: 'x',
    });

    repo.update.mockRejectedValueOnce(p2025);
    await expect(service.update('not-exist', { name: 'New' })).rejects.toBe(p2025);

    repo.update.mockRejectedValueOnce(new Error('DB down'));
    await expect(service.update('not-exist', { name: 'New' })).rejects.toThrow('DB down');

    expect(repo.softDelete).not.toHaveBeenCalled();
  });
});
