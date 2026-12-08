import { BadRequestException } from '@nestjs/common';
import { StorageService } from 'modules/storage/services/storage.service';

describe('NFR-SEC / 005 — Kiểm thử đơn vị bảo mật tải tệp & lưu trữ', () => {
  afterEach(() => {
    jest.dontMock('@nestjs/platform-express');
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC005-01: kiểm tra bộ lọc MIME type và giới hạn kích thước của ImageUploadInterceptor và MediaUploadInterceptor', () => {
    const captured: Array<{ fieldName: string; options: any }> = [];
    jest.isolateModules(() => {
      jest.doMock('@nestjs/platform-express', () => ({
        FileInterceptor: jest.fn((fieldName: string, options: any) => {
          captured.push({ fieldName, options });
          return class MockInterceptor {};
        }),
      }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ImageUploadInterceptor, MediaUploadInterceptor } = require('common/interceptors/upload.interceptor');
      ImageUploadInterceptor();
      MediaUploadInterceptor();
    });

    const imageOpts = captured[0].options;
    expect(imageOpts.limits.fileSize).toBe(5120 * 1024);
    expect(5242881).toBeGreaterThan(imageOpts.limits.fileSize);

    const cb = jest.fn();
    imageOpts.fileFilter({}, { mimetype: 'image/png' }, cb);
    expect(cb).toHaveBeenLastCalledWith(null, true);

    imageOpts.fileFilter({}, { mimetype: 'image/gif' }, cb);
    expect(cb.mock.calls[1][0]?.name).toBe('BadRequestException');

    imageOpts.fileFilter({}, { mimetype: 'image/svg+xml' }, cb);
    expect(cb.mock.calls[2][0]?.name).toBe('BadRequestException');

    const mediaOpts = captured[1].options;
    mediaOpts.fileFilter({}, { mimetype: 'image/svg+xml' }, cb);
    expect(cb.mock.calls[3][0]?.name).toBe('BadRequestException');

    // MediaUploadInterceptor explicitly allows GIF in its current MIME allowlist.
    const gifCb = jest.fn();
    mediaOpts.fileFilter({}, { mimetype: 'image/gif' }, gifCb);
    expect(gifCb).toHaveBeenCalledWith(null, true);
  });

  it('UT-SEC005-02: StorageService.uploadFile tạo objectKey UUID an toàn và xử lý khi thiếu tệp', async () => {
    const upload = jest.fn().mockResolvedValue({ error: null });
    const createSignedUrl = jest.fn().mockResolvedValue({ data: { signedUrl: 'https://signed.url' }, error: null });
    const supabaseService = { getClient: () => ({ storage: { from: () => ({ upload, createSignedUrl }) } }) };
    const service = new StorageService(supabaseService as any);

    await expect(service.uploadFile(undefined as any, 'exams', { folder: 'exams' })).rejects.toThrow(
      new BadRequestException('Vui lòng upload file!')
    );

    const file = { originalname: '../../etc/passwd.pdf', mimetype: 'application/pdf', buffer: Buffer.from('pdf') } as any;
    const res = await service.uploadFile(file, 'exams', { folder: 'exams' });
    expect(res.objectKey).toMatch(/^exams\/[0-9a-f-]{36}\.pdf$/);
    expect(res.objectKey).not.toContain('passwd');
    expect(upload).toHaveBeenCalledWith(res.objectKey, file.buffer, { contentType: 'application/pdf', upsert: false });
  });

  it('UT-SEC005-03: StorageService.getSignedUrl từ chối bucket ngoài danh sách và giới hạn expiresIn', async () => {
    const createSignedUrl = jest.fn().mockResolvedValue({ data: { signedUrl: 'https://signed.url' }, error: null });
    const supabaseService = { getClient: () => ({ storage: { from: () => ({ createSignedUrl }) } }) };
    const service = new StorageService(supabaseService as any);

    await expect(service.getSignedUrl({ bucket: 'private-faces', filePath: 'x.jpg' })).rejects.toThrow(
      BadRequestException
    );

    await service.getSignedUrl({ bucket: 'exams', filePath: 'exams/a.pdf', expiresIn: 31536000 });
    expect(createSignedUrl.mock.calls[0][1]).toBeLessThanOrEqual(86400);
  });
});
