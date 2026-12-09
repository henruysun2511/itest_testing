import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AccountService } from 'modules/account/services/account.service';
import { CreateAccountLocalDto } from 'modules/account/dtos/create-account-local.dto';
import { UpdatePasswordDto } from 'modules/account/dtos/update-password.dto';
import { comparePassword, hashPassword } from 'shared/utils/password.util';

describe('NFR-SEC / 002 — Kiểm thử đơn vị bảo mật mật khẩu', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC002-01: hashPassword và comparePassword sử dụng bcrypt với salt ngẫu nhiên', async () => {
    const hash1 = await hashPassword('Abc12345');
    const hash2 = await hashPassword('Abc12345');

    expect(hash1).toMatch(/^\$2[aby]\$10\$/);
    expect(hash2).toMatch(/^\$2[aby]\$10\$/);
    expect(hash1).not.toBe(hash2);
    await expect(comparePassword('Abc12345', hash1)).resolves.toBe(true);
    await expect(comparePassword('Abc12346', hash1)).resolves.toBe(false);
  });

  it('UT-SEC002-02: kiểm tra mật khẩu tối thiểu 5 ký tự theo chính sách ACC trên DTO', async () => {
    const cases: Array<[string, boolean]> = [
      ['abcd', false],
      ['abcde', true],
      ['12345', true],
    ];

    for (const [pw, expectedValid] of cases) {
      const updateErrors = await validate(plainToInstance(UpdatePasswordDto, { password: pw, passwordConfirm: pw }));
      const createErrors = await validate(
        plainToInstance(CreateAccountLocalDto, { username: 'sv01', password: pw, roleName: 'STUDENT', code: 'SV01' })
      );

      if (expectedValid) {
        expect(updateErrors).toHaveLength(0);
        expect(createErrors).toHaveLength(0);
      } else {
        expect(updateErrors.length).toBeGreaterThan(0);
        expect(createErrors.length).toBeGreaterThan(0);
      }
    }
  });

  it('UT-SEC002-03: changePassword xác thực mật khẩu cũ và chỉ lưu giá trị băm mới', async () => {
    const accountRepo = {
      findById: jest.fn(),
      update: jest.fn().mockResolvedValue({ accountId: 'a1' }),
    };
    const service = new AccountService(
      accountRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any
    );
    const oldHash = await hashPassword('Abc12345');
    accountRepo.findById.mockResolvedValue({ accountId: 'a1', password: oldHash });

    await expect(
      service.changePassword('a1', { oldPassword: 'Sai12345', password: 'Xyz98765', passwordConfirm: 'Xyz98765' })
    ).rejects.toThrow(new BadRequestException('Mật khẩu cũ không đúng'));

    await expect(
      service.changePassword('a1', { oldPassword: 'Abc12345', password: 'Xyz98765', passwordConfirm: 'Khac9876' })
    ).rejects.toThrow(new BadRequestException('Mật khẩu xác nhận không khớp'));

    await service.changePassword('a1', { oldPassword: 'Abc12345', password: 'Xyz98765', passwordConfirm: 'Xyz98765' });
    const saved = accountRepo.update.mock.calls[0][1].password;
    expect(saved).not.toBe('Xyz98765');
    expect(saved).toMatch(/^\$2[aby]\$/);
    await expect(comparePassword('Xyz98765', saved)).resolves.toBe(true);
  });
});
