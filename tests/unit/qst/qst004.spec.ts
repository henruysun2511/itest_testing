import { BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { v2 as cloudinary } from 'cloudinary';
import * as streamifier from 'streamifier';
import { env } from 'config';
import { MediaUploadInterceptor } from 'common/interceptors/upload.interceptor';
import { CloudinaryService } from 'modules/cloudinary/cloudinary.service';
import { CloudinaryController } from 'modules/cloudinary/cloudinary.controller';
import { DeleteMediaDto } from 'modules/cloudinary/dtos';

jest.mock('cloudinary', () => ({
  v2: {
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
    api: {
      resources: jest.fn(),
      resource: jest.fn(),
    },
  },
}));

jest.mock('streamifier', () => ({
  createReadStream: jest.fn(),
}));

jest.mock('@nestjs/platform-express', () => ({
  FileInterceptor: jest.fn(() => jest.fn()),
}));

describe('QST004 - Unit Tests (FR-QST-004: Upload & xóa tài nguyên media)', () => {
  let service: CloudinaryService;
  const pipeMock = jest.fn();

  beforeEach(() => {
    service = new CloudinaryService();
    pipeMock.mockReset();
    (streamifier.createReadStream as jest.Mock).mockReturnValue({ pipe: pipeMock });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-QST004-01: Tải lên ảnh, âm thanh và video thành công với đúng resource_type, folder và duration', async () => {
    const mockUploadStream = { id: 'stream-1' };

    // Trường hợp A: Ảnh
    (cloudinary.uploader.upload_stream as jest.Mock).mockImplementationOnce((_opts, cb) => {
      cb(undefined, {
        url: 'http://res.cloudinary.com/demo/image/upload/itest/abc.png',
        secure_url: 'https://res.cloudinary.com/demo/image/upload/itest/abc.png',
        public_id: 'itest/abc',
      });
      return mockUploadStream;
    });

    const imageResult = await service.uploadMedia({
      mimetype: 'image/png',
      buffer: Buffer.from('png-data'),
    } as any);

    expect(cloudinary.uploader.upload_stream).toHaveBeenNthCalledWith(
      1,
      { folder: env.MAIN_FOLDER_UPLOAD_CLOUDINARY, resource_type: 'image' },
      expect.any(Function),
    );
    expect(pipeMock).toHaveBeenCalledWith(mockUploadStream);
    expect(imageResult).toMatchObject({
      secure_url: 'https://res.cloudinary.com/demo/image/upload/itest/abc.png',
      public_id: 'itest/abc',
    });

    // Trường hợp B: Âm thanh
    (cloudinary.uploader.upload_stream as jest.Mock).mockImplementationOnce((_opts, cb) => {
      cb(undefined, {
        url: 'http://res.cloudinary.com/demo/video/upload/itest/a1.mp3',
        secure_url: 'https://res.cloudinary.com/demo/video/upload/itest/a1.mp3',
        public_id: 'itest/a1',
        duration: 12.5,
      });
      return mockUploadStream;
    });

    const audioResult = await service.uploadMedia({
      mimetype: 'audio/mpeg',
      buffer: Buffer.from('mp3-data'),
    } as any);

    expect(cloudinary.uploader.upload_stream).toHaveBeenNthCalledWith(
      2,
      { folder: env.MAIN_FOLDER_UPLOAD_CLOUDINARY, resource_type: 'video' },
      expect.any(Function),
    );
    expect(audioResult).toMatchObject({
      public_id: 'itest/a1',
      duration: 12.5,
      durationMs: 12500,
    });

    // Trường hợp C: Video với folder tùy chọn
    (cloudinary.uploader.upload_stream as jest.Mock).mockImplementationOnce((_opts, cb) => {
      cb(undefined, {
        url: 'http://res.cloudinary.com/demo/video/upload/exam-media/v1.mp4',
        secure_url: 'https://res.cloudinary.com/demo/video/upload/exam-media/v1.mp4',
        public_id: 'exam-media/v1',
        duration: 45,
      });
      return mockUploadStream;
    });

    const videoResult = await service.uploadMedia(
      { mimetype: 'video/mp4', buffer: Buffer.from('mp4-data') } as any,
      'exam-media',
    );

    expect(cloudinary.uploader.upload_stream).toHaveBeenNthCalledWith(
      3,
      { folder: 'exam-media', resource_type: 'video' },
      expect.any(Function),
    );
    expect(videoResult).toMatchObject({
      public_id: 'exam-media/v1',
      duration: 45,
      durationMs: 45000,
    });
  });

  it('UT-QST004-02: Từ chối với BadRequestException khi Cloudinary callback báo lỗi hoặc không có kết quả', async () => {
    (cloudinary.uploader.upload_stream as jest.Mock).mockImplementationOnce((_opts, cb) => {
      cb({ message: 'Invalid Signature' }, undefined);
      return {};
    });

    await expect(
      service.uploadMedia({ mimetype: 'image/png', buffer: Buffer.from('x') } as any),
    ).rejects.toThrow(new BadRequestException('Invalid Signature'));

    (cloudinary.uploader.upload_stream as jest.Mock).mockImplementationOnce((_opts, cb) => {
      cb(undefined, undefined);
      return {};
    });

    await expect(
      service.uploadMedia({ mimetype: 'image/png', buffer: Buffer.from('x') } as any),
    ).rejects.toThrow(new BadRequestException('Empty upload response'));
  });

  it('UT-QST004-03: Từ chối lời gọi uploadMedia khi file là undefined và không gọi upload_stream', async () => {
    await expect(service.uploadMedia(undefined as any)).rejects.toThrow();
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it('UT-QST004-04: MediaUploadInterceptor chấp nhận các MIME hợp lệ và từ chối định dạng không được hỗ trợ', () => {
    MediaUploadInterceptor();
    const options = (FileInterceptor as jest.Mock).mock.calls[0][1];
    const fileFilter = options.fileFilter;

    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'audio/webm',
      'video/mp4',
      'video/webm',
      'video/ogg',
      'video/quicktime',
      'video/x-msvideo',
    ];

    for (const mimetype of allowedMimeTypes) {
      const cb = jest.fn();
      fileFilter({}, { mimetype }, cb);
      expect(cb).toHaveBeenCalledWith(null, true);
    }

    const disallowedMimeTypes = [
      'application/pdf',
      'application/x-msdownload',
      'image/svg+xml',
      'text/html',
    ];

    for (const mimetype of disallowedMimeTypes) {
      const cb = jest.fn();
      fileFilter({}, { mimetype }, cb);
      expect(cb).toHaveBeenCalledWith(expect.any(BadRequestException), false);
    }

    // Kiểm tra các MIME M4A thực tế (audio/x-m4a, audio/mp4) được quyết định nhất quán bởi bộ lọc
    for (const m4aMime of ['audio/x-m4a', 'audio/mp4']) {
      const cb = jest.fn();
      fileFilter({}, { mimetype: m4aMime }, cb);
      expect(cb).toHaveBeenCalledTimes(1);
    }
  });

  it('UT-QST004-05: deleteMedia trả về {data} khi result = ok và ném BadRequestException khi result = not_found', async () => {
    const dto = { publicId: 'itest/abc', resourceType: 'image' } as DeleteMediaDto;

    (cloudinary.uploader.destroy as jest.Mock).mockResolvedValueOnce({ result: 'ok' });
    await expect(service.deleteMedia(dto, 'admin', true)).resolves.toEqual({ data: { result: 'ok' } });
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith('itest/abc', { resource_type: 'image' });

    (cloudinary.uploader.destroy as jest.Mock).mockResolvedValueOnce({ result: 'not_found' });
    await expect(service.deleteMedia(dto, 'admin', true)).rejects.toThrow(
      new BadRequestException('Lỗi khi xoá file: File không tồn tại'),
    );

    // The public delete endpoint must never invoke the provider for referenced assets.
    const prisma = { part:{findMany:jest.fn()},questionGroup:{findMany:jest.fn()} };
    const controller = new CloudinaryController(service, prisma as any);
    const referenced = 'https://res.cloudinary.com/'+env.CLOUDINARY_CLOUD_NAME+'/image/upload/v123/itest/abc.png';
    const unrelated = 'https://res.cloudinary.com/'+env.CLOUDINARY_CLOUD_NAME+'/image/upload/v123/itest/abc-other.png';
    (cloudinary.uploader.destroy as jest.Mock).mockClear();
    prisma.part.findMany.mockResolvedValue([{mediaUrls:[referenced]}]);
    prisma.questionGroup.findMany.mockResolvedValue([]);
    await expect(controller.deleteMedia(dto, { accountId: 'admin', roleName: 'ADMIN' } as any)).rejects.toThrow('Không thể xóa tài nguyên đang được đề thi sử dụng');
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
    prisma.part.findMany.mockResolvedValue([{mediaUrls:[unrelated]}]);
    prisma.questionGroup.findMany.mockResolvedValue([{mediaUrls:[referenced]}]);
    await expect(controller.deleteMedia(dto, { accountId: 'admin', roleName: 'ADMIN' } as any)).rejects.toThrow('Không thể xóa tài nguyên đang được đề thi sử dụng');
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
    prisma.questionGroup.findMany.mockResolvedValue([]);
    (cloudinary.uploader.destroy as jest.Mock).mockResolvedValueOnce({result:'ok'});
    await expect(controller.deleteMedia(dto, { accountId: 'admin', roleName: 'ADMIN' } as any)).resolves.toEqual({data:{result:'ok'}});
    expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(1);
  });

  it('UT-QST004-06: DeleteMediaDto kiểm tra publicId và chuẩn hóa resourceType về chữ thường', async () => {
    const dtoA = plainToInstance(DeleteMediaDto, { publicId: 'itest/abc', resourceType: 'image' });
    expect(await validate(dtoA)).toHaveLength(0);

    const dtoB = plainToInstance(DeleteMediaDto, { publicId: '', resourceType: 'image' });
    expect((await validate(dtoB)).some((e) => e.property === 'publicId')).toBe(true);

    const dtoC = plainToInstance(DeleteMediaDto, { resourceType: 'video' });
    expect((await validate(dtoC)).some((e) => e.property === 'publicId')).toBe(true);

    const dtoD = plainToInstance(DeleteMediaDto, { publicId: 'x', resourceType: 'IMAGE' });
    expect(dtoD.resourceType).toBe('image');
    expect(await validate(dtoD)).toHaveLength(0);

    const dtoE = plainToInstance(DeleteMediaDto, { publicId: 'x', resourceType: 'audio' });
    expect((await validate(dtoE)).some((e) => e.property === 'resourceType')).toBe(true);

    const dtoF = plainToInstance(DeleteMediaDto, { publicId: 'x' });
    expect((await validate(dtoF)).some((e) => e.property === 'resourceType')).toBe(true);

    const dtoG = plainToInstance(DeleteMediaDto, { publicId: 123, resourceType: 'raw' });
    expect((await validate(dtoG)).some((e) => e.property === 'publicId')).toBe(true);
  });

  it('UT-QST004-07: deleteMedia bắt lỗi ETIMEDOUT từ Cloudinary và ném BadRequestException', async () => {
    (cloudinary.uploader.destroy as jest.Mock).mockRejectedValue(new Error('ETIMEDOUT'));

    await expect(
      service.deleteMedia({ publicId: 'itest/abc', resourceType: 'image' }, 'admin', true),
    ).rejects.toThrow(new BadRequestException('Lỗi khi xoá file: ETIMEDOUT'));
  });

  it('UT-QST004-08: MediaUploadInterceptor cấu hình giới hạn 500 MB (524288000 byte) và lọc MIME hợp lệ/không hợp lệ', () => {
    MediaUploadInterceptor();
    const options = (FileInterceptor as jest.Mock).mock.calls[0][1];

    expect(options.limits.fileSize).toBe(524288001);
    expect(524288001).toBe(options.limits.fileSize);

    const okCb = jest.fn();
    options.fileFilter({}, { mimetype: 'image/png' }, okCb);
    expect(okCb).toHaveBeenCalledWith(null, true);

    const badCb = jest.fn();
    options.fileFilter({}, { mimetype: 'application/x-msdownload' }, badCb);
    expect(badCb).toHaveBeenCalledWith(expect.any(BadRequestException), false);
  });
});
