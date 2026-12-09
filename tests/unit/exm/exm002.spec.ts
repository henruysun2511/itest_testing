import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { env } from 'config';
import { ExamSearchDto } from 'modules/exam/dtos';
import { ExamRepository } from 'modules/exam/repositories/exam.repository';
import { ExamService } from 'modules/exam/services/exam.service';
import { StorageService } from 'modules/storage/services/storage.service';

function createExamServiceHarness() {
  const examRepo = {
    findById: jest.fn(),
    findManyByExamSetId: jest.fn(),
    countByExamSetId: jest.fn(),
  };
  const storageService = {
    getSignedUrl: jest.fn(),
  };
  const service = new ExamService(
    examRepo as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    storageService as any,
  );

  return { service, examRepo, storageService };
}

function createStorageServiceHarness() {
  const upload = jest.fn();
  const createSignedUrl = jest.fn();
  const from = jest.fn().mockReturnValue({ upload, createSignedUrl });
  const supabaseService = {
    getClient: jest.fn().mockReturnValue({
      storage: { from },
    }),
  };

  const service = new StorageService(supabaseService as any);
  return { service, from, upload, createSignedUrl };
}

describe('EXM002 - Unit Tests (FR-EXM-002: Upload, lưu trữ & tìm kiếm đề thi)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-EXM002-01: getPdfUrl từ chối khi đề không tồn tại hoặc objectKey rỗng và không gọi getSignedUrl', async () => {
    const { service, examRepo, storageService } = createExamServiceHarness();

    examRepo.findById.mockResolvedValueOnce(null);
    await expect(service.getPdfUrl('e1')).rejects.toThrow(
      new NotFoundException('Đề thi không tồn tại'),
    );

    examRepo.findById.mockResolvedValueOnce({ examId: 'e1', objectKey: '' });
    await expect(service.getPdfUrl('e1')).rejects.toThrow(
      new BadRequestException('Đề thi không có file pdf'),
    );

    expect(storageService.getSignedUrl).not.toHaveBeenCalled();
  });

  it('UT-EXM002-02: getPdfUrl tạo signed URL với đúng objectKey khi đề thi hợp lệ', async () => {
    const { service, examRepo, storageService } = createExamServiceHarness();
    examRepo.findById.mockResolvedValue({
      examId: 'e1',
      title: 'Đề 1',
      examCodes: ['101', '102'],
      objectKey: 'exams/a.pdf',
    });
    storageService.getSignedUrl.mockResolvedValue('https://.../a.pdf?token=x');

    const result = await service.getPdfUrl('e1');

    expect(storageService.getSignedUrl).toHaveBeenCalledWith({
      filePath: 'exams/a.pdf',
      bucket: env.SUPABASE_STORAGE_BUCKET_EXAM,
      expiresIn: parseInt(env.SUPABASE_SIGNED_URL_EXPIRES_IN),
    });
    expect(result).toEqual({
      examId: 'e1',
      title: 'Đề 1',
      examCodes: ['101', '102'],
      pdfUrl: 'https://.../a.pdf?token=x',
      objectKey: 'exams/a.pdf',
    });
  });

  it('UT-EXM002-03: StorageService.uploadFile từ chối khi thiếu file và truyền lỗi khi Supabase upload thất bại', async () => {
    const { service, upload, createSignedUrl } = createStorageServiceHarness();

    await expect(service.uploadFile(undefined as any, 'exams')).rejects.toThrow(
      new BadRequestException('Vui lòng upload file!'),
    );
    expect(upload).not.toHaveBeenCalled();

    upload.mockResolvedValue({ error: { message: 'Bucket not found' } });
    await expect(
      service.uploadFile(
        { mimetype: 'application/pdf', buffer: Buffer.from('%PDF-1.4') } as any,
        'exams',
        { folder: 'exams' },
      ),
    ).rejects.toEqual({ message: 'Bucket not found' });
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it('UT-EXM002-04: StorageService.getSignedUrl ném BadRequestException khi Supabase trả lỗi và trả URL khi thành công', async () => {
    const { service, createSignedUrl } = createStorageServiceHarness();

    createSignedUrl.mockResolvedValueOnce({ data: null, error: { message: 'Object not found' } });
    await expect(
      service.getSignedUrl({ filePath: 'exams/a.pdf', bucket: 'exams', expiresIn: 3600 }),
    ).rejects.toThrow(new BadRequestException('Failed to create signed URL: Object not found'));

    createSignedUrl.mockResolvedValueOnce({
      data: { signedUrl: 'https://supabase.local/signed.pdf' },
      error: null,
    });
    await expect(
      service.getSignedUrl({ filePath: 'exams/a.pdf', bucket: 'exams', expiresIn: 3600 }),
    ).resolves.toBe('https://supabase.local/signed.pdf');
  });

  it('UT-EXM002-05: ExamSearchDto kiểm tra enum status, sortBy và giới hạn page, limit', async () => {
    expect(await validate(plainToInstance(ExamSearchDto, { status: 'ACCEPTED' }))).toHaveLength(0);
    expect(await validate(plainToInstance(ExamSearchDto, { sortBy: 'title' }))).toHaveLength(0);
    expect(await validate(plainToInstance(ExamSearchDto, { limit: '100' }))).toHaveLength(0);

    const invalidCases: Array<{ input: Record<string, unknown>; property: string }> = [
      { input: { status: 'APPROVED' }, property: 'status' },
      { input: { sortBy: 'score' }, property: 'sortBy' },
      { input: { limit: '101' }, property: 'limit' },
      { input: { page: '0' }, property: 'page' },
    ];

    for (const item of invalidCases) {
      const errors = await validate(plainToInstance(ExamSearchDto, item.input));
      expect(errors.some((e) => e.property === item.property)).toBe(true);
    }
  });

  it('UT-EXM002-06: ExamRepository.findManyByExamSetId dựng đúng where, orderBy, skip, take theo bộ đề và bộ lọc', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const repository = new ExamRepository({ exam: { findMany, count } } as any);

    await repository.findManyByExamSetId('set-1', {
      search: 'giữa',
      status: 'PENDING',
      sortBy: 'title',
      sortOrder: 'asc',
      page: 2,
      limit: 5,
      skip: 5,
    } as any);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        examSetId: 'set-1',
        deletedAt: null,
        status: 'PENDING',
        OR: [{ title: { contains: 'giữa', mode: 'insensitive' } }],
      },
      skip: 5,
      take: 5,
      orderBy: { title: 'asc' },
      select: {
        examId: true,
        title: true,
        objectKey: true,
        examSetId: true,
        status: true,
      },
    });

    await repository.findManyByExamSetId('set-1', {
      sortBy: 'createdAt',
      sortOrder: 'desc',
      page: 1,
      limit: 10,
      skip: 0,
    } as any);
    expect(findMany.mock.calls[1][0].where).toEqual({
      examSetId: 'set-1',
      deletedAt: null,
    });
  });
});
