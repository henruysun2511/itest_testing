import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginLocalDto } from 'modules/auth/dtos/login.dto';
import { AuthLegacyController } from 'modules/auth/controllers/auth-legacy.controller';
import { PaginationDto } from 'shared/base/base-pagination.dto';

describe('NFR-SEC / 004 — Kiểm thử đơn vị Validation đầu vào & chống XSS', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC004-01: ValidationPipe toàn cục loại bỏ/từ chối trường lạ, sai định dạng, sai kiểu và mảng DTO', async () => {
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
    const meta = { type: 'body' as const, metatype: LoginLocalDto };

    await expect(
      pipe.transform({ username: 'sv001', password: 'Abc12345', roleName: 'ADMIN' }, meta)
    ).rejects.toThrow(BadRequestException);

    await expect(pipe.transform({ username: 'sv 001', password: 'Abc12345' }, meta)).rejects.toThrow(
      BadRequestException
    );

    await expect(pipe.transform({ username: 123, password: 'Abc12345' }, meta)).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform([{ username: 'sv001', password: 'Abc12345', roleName: 'ADMIN' }], meta)
    ).rejects.toThrow(BadRequestException);
  });

  it('UT-SEC004-02: PaginationDto kiểm tra giới hạn page >= 1 và limit từ 1 đến 100', async () => {
    for (const invalid of [{ page: '0' }, { page: 'abc' }, { limit: '101' }, { limit: '-1' }]) {
      expect(await validate(plainToInstance(PaginationDto, invalid))).not.toHaveLength(0);
    }
    expect(await validate(plainToInstance(PaginationDto, { limit: '100' }))).toHaveLength(0);
  });

  it('UT-SEC004-03: AuthLegacyController.authError mã hóa HTML để tránh XSS phản chiếu', () => {
    const controller = new AuthLegacyController({} as any);
    const makeRes = () => {
      const res: any = {
        status: jest.fn().mockReturnThis(),
        contentType: jest.fn().mockReturnThis(),
        send: jest.fn().mockReturnThis(),
      };
      return res;
    };

    const res1 = makeRes();
    controller.authError(res1, '<script>alert(document.domain)</script>');
    const html1 = res1.send.mock.calls[0][0] as string;
    expect(html1).not.toContain('<script>');

    const res2 = makeRes();
    controller.authError(res2, '%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E');
    const html2 = res2.send.mock.calls[0][0] as string;
    expect(html2).not.toContain('<img');

    const resDefault = makeRes();
    controller.authError(resDefault, undefined);
    expect(resDefault.send.mock.calls[0][0]).toContain('Something went wrong');
  });
});
