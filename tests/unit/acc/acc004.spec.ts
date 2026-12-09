import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { AuthService } from 'modules/auth/services/auth.service';
import { GoogleStrategy } from 'modules/auth/strategies/google.strategy';
import { AccountService } from 'modules/account/services/account.service';
import { UpdateProfileDto } from 'modules/profile/dtos/update-profile.dto';

function createAuthServiceForGoogle() {
  const jwtService = { sign: jest.fn((payload: any) => JSON.stringify(payload)), verify: jest.fn() };
  const accountService = {
    findByGoogleId: jest.fn(),
    findByEmail: jest.fn(),
    updateByGoogle: jest.fn(),
    createByGoogle: jest.fn(),
  };
  const authRepo = { create: jest.fn().mockResolvedValue({}) };
  const roleService = { getRoleNameByRoleId: jest.fn() };
  const studentService = { getIdByAccountId: jest.fn() };
  const teacherService = { getIdByAccountId: jest.fn() };

  const service = new AuthService(
    jwtService as any,
    accountService as any,
    authRepo as any,
    roleService as any,
    studentService as any,
    teacherService as any
  );

  return { service, jwtService, accountService, authRepo, roleService, studentService, teacherService };
}

describe('ACC / 004 — Kiểm thử đơn vị đăng nhập Google & cập nhật hồ sơ', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-ACC004-01: tự động liên kết tài khoản Google vào tài khoản cục bộ cùng email', async () => {
    const { service, accountService, roleService, teacherService, jwtService } = createAuthServiceForGoogle();
    const existingTeacher = { accountId: 'acc-gv01', roleId: 'r-gv', password: '$2b$10$existing', status: 'ACTIVE' };
    const updatedTeacher = { ...existingTeacher, googleId: 'g-555' };

    accountService.findByGoogleId.mockResolvedValueOnce(null);
    accountService.findByEmail.mockResolvedValueOnce(existingTeacher);
    accountService.updateByGoogle.mockResolvedValueOnce(updatedTeacher);
    roleService.getRoleNameByRoleId.mockResolvedValueOnce('TEACHER');
    teacherService.getIdByAccountId.mockResolvedValueOnce('tea-01');

    const result = await service.validateGoogleUser({
      email: 'gv.nguyenvana@hvnh.edu.vn',
      googleId: 'g-555',
      username: 'GV.NGUYENVANA',
    });

    expect(accountService.updateByGoogle).toHaveBeenCalledTimes(1);
    expect(accountService.updateByGoogle).toHaveBeenCalledWith('acc-gv01', 'g-555');
    expect(accountService.createByGoogle).not.toHaveBeenCalled();
    expect(result.account).toEqual(updatedTeacher);
    const signedPayload = JSON.parse(jwtService.sign.mock.calls[0][0] ? result.accessToken : '{}');
    expect(signedPayload.roleName).toBe('TEACHER');
    expect(signedPayload).not.toHaveProperty('needSetPassword');
  });

  it('UT-ACC004-02: updateByGoogle chỉ cập nhật duy nhất trường googleId', async () => {
    const accountRepo = { update: jest.fn().mockResolvedValue({ accountId: 'acc-gv01', googleId: 'g-555' }) };
    const accountService = new AccountService(
      accountRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any
    );

    await accountService.updateByGoogle('acc-gv01', 'g-555');
    expect(accountRepo.update).toHaveBeenCalledWith('acc-gv01', { googleId: 'g-555' });
  });

  it('UT-ACC004-03: các lần đăng nhập Google tiếp theo nhận diện trực tiếp qua googleId', async () => {
    const { service, accountService, roleService } = createAuthServiceForGoogle();
    const linked = { accountId: 'acc-gv01', roleId: 'r-gv', password: 'hash', googleId: 'g-555' };
    accountService.findByGoogleId.mockResolvedValueOnce(linked);
    roleService.getRoleNameByRoleId.mockResolvedValueOnce('TEACHER');

    const result = await service.validateGoogleUser({
      email: 'gv.nguyenvana@hvnh.edu.vn',
      googleId: 'g-555',
      username: 'GV.NGUYENVANA',
    });

    expect(accountService.findByEmail).not.toHaveBeenCalled();
    expect(accountService.updateByGoogle).not.toHaveBeenCalled();
    expect(accountService.createByGoogle).not.toHaveBeenCalled();
    expect(result.account).toEqual(linked);
  });

  it('UT-ACC004-04: kiểm tra miền email Google ở các trường hợp biên và giá trị giả mạo', async () => {
    const { service, accountService, roleService } = createAuthServiceForGoogle();
    accountService.findByGoogleId.mockResolvedValue({ accountId: 'a-1', roleId: 'r-sv', password: 'hash' });
    roleService.getRoleNameByRoleId.mockResolvedValue('STUDENT');

    await expect(
      service.validateGoogleUser({ email: 'a@hvnh.edu.vn', googleId: 'g-1', username: 'A' })
    ).resolves.toBeDefined();

    accountService.findByGoogleId.mockClear();
    for (const badEmail of ['a@gmail.com', 'a@hvnh.edu.vn.evil.com', 'a@sub.hvnh.edu.vn', 'a@HVNH.EDU.VN', 'hvnh.edu.vn']) {
      await expect(
        service.validateGoogleUser({ email: badEmail, googleId: 'g-1', username: 'A' })
      ).rejects.toThrow(new BadRequestException('Email không được phép'));
    }
    expect(accountService.findByGoogleId).not.toHaveBeenCalled();
  });

  it('UT-ACC004-05: không phát hành token khi updateByGoogle lỗi và GoogleStrategy truyền authError qua callback', async () => {
    const { service, accountService, jwtService, authRepo } = createAuthServiceForGoogle();
    accountService.findByGoogleId.mockResolvedValueOnce(null);
    accountService.findByEmail.mockResolvedValueOnce({ accountId: 'acc-gv01', roleId: 'r-gv' });
    accountService.updateByGoogle.mockRejectedValueOnce(new Error('Unique constraint on googleId'));

    await expect(
      service.validateGoogleUser({ email: 'gv.nguyenvana@hvnh.edu.vn', googleId: 'g-dup', username: 'GV' })
    ).rejects.toThrow('Unique constraint on googleId');
    expect(jwtService.sign).not.toHaveBeenCalled();
    expect(authRepo.create).not.toHaveBeenCalled();

    const mockAuthService = {
      validateGoogleUser: jest.fn().mockRejectedValue(new BadRequestException('Email không được phép')),
    };
    const strategy = new GoogleStrategy(mockAuthService as any);
    const done = jest.fn();
    await strategy.validate(
      'at',
      'rt',
      { id: 'g-dup', emails: [{ value: 'gv@gmail.com', verified: true }], provider: 'google', displayName: 'GV' },
      done
    );
    expect(done).toHaveBeenCalledWith(null, { authError: 'Email không được phép' });
  });

  it('UT-ACC004-06: UpdateProfileDto từ chối các trường định danh hoặc phân quyền nhạy cảm', async () => {
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
    const meta = { type: 'body' as const, metatype: UpdateProfileDto };

    for (const payload of [
      { fullName: 'Nguyễn Văn A', username: 'admin' },
      { email: 'x@hvnh.edu.vn' },
      { roleId: 'role-admin-id' },
      { roleName: 'ADMIN' },
    ]) {
      await expect(pipe.transform(payload, meta)).rejects.toThrow(BadRequestException);
    }
  });
});
