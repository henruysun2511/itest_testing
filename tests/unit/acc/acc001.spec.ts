import { env } from 'config';
import { AppConfig } from 'common/constants';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthService } from 'modules/auth/services/auth.service';
import { LocalStrategy } from 'modules/auth/strategies/local.strategy';
import { LoginLocalDto } from 'modules/auth/dtos/login.dto';
import { AccountService } from 'modules/account/services/account.service';
import { hashPassword, hashToken } from 'shared/utils';

function createAuthService() {
  const jwtService = { sign: jest.fn().mockReturnValue('signed-token'), verify: jest.fn() };
  const accountService = {
    findByUsername: jest.fn(),
    findByGoogleId: jest.fn(),
    findByEmail: jest.fn(),
    updateByGoogle: jest.fn(),
    createByGoogle: jest.fn(),
    findById: jest.fn(),
  };
  const authRepo = {
    create: jest.fn().mockResolvedValue({}),
    findTokenByAccountIdAndToken: jest.fn(),
    deleteTokenByAccountIdAndToken: jest.fn(),
    deleteAllTokenByAccountId: jest.fn(),
  };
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

describe('ACC / 001 — Kiểm thử đơn vị đăng nhập & phiên', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-ACC001-01: validateUser trả về đúng thông tin tài khoản cho STUDENT, TEACHER và ADMIN', async () => {
    const { service, accountService, roleService, studentService, teacherService } = createAuthService();
    const passwordHash = await hashPassword('Student@123');

    accountService.findByUsername.mockResolvedValueOnce({ accountId: 'acc-sv', roleId: 'r-sv', password: passwordHash, status: 'ACTIVE' });
    roleService.getRoleNameByRoleId.mockResolvedValueOnce('STUDENT');
    studentService.getIdByAccountId.mockResolvedValueOnce('stu-001');
    await expect(service.validateUser('26A4041675', 'Student@123')).resolves.toEqual({
      accountId: 'acc-sv',
      numberCode: 'stu-001',
      roleName: 'STUDENT',
    });

    accountService.findByUsername.mockResolvedValueOnce({ accountId: 'acc-gv', roleId: 'r-gv', password: passwordHash, status: 'ACTIVE' });
    roleService.getRoleNameByRoleId.mockResolvedValueOnce('TEACHER');
    teacherService.getIdByAccountId.mockResolvedValueOnce('tea-001');
    await expect(service.validateUser('gv.nguyenvana', 'Student@123')).resolves.toEqual({
      accountId: 'acc-gv',
      numberCode: 'tea-001',
      roleName: 'TEACHER',
    });

    studentService.getIdByAccountId.mockClear();
    teacherService.getIdByAccountId.mockClear();
    accountService.findByUsername.mockResolvedValueOnce({ accountId: 'acc-adm', roleId: 'r-adm', password: passwordHash, status: 'ACTIVE' });
    roleService.getRoleNameByRoleId.mockResolvedValueOnce('ADMIN');
    await expect(service.validateUser('admin01', 'Student@123')).resolves.toEqual({
      accountId: 'acc-adm',
      numberCode: undefined,
      roleName: 'ADMIN',
    });
    expect(studentService.getIdByAccountId).not.toHaveBeenCalled();
    expect(teacherService.getIdByAccountId).not.toHaveBeenCalled();
  });

  it('UT-ACC001-02: từ chối đăng nhập khi sai mật khẩu, không tồn tại hoặc tài khoản Google chưa có mật khẩu', async () => {
    const { service, accountService, roleService, jwtService, authRepo } = createAuthService();
    const strategy = new LocalStrategy(service);
    const passwordHash = await hashPassword('Student@123');

    accountService.findByUsername.mockResolvedValueOnce({ accountId: 'acc-adm', roleId: 'r-adm', password: passwordHash, status: 'ACTIVE' });
    await expect(service.validateUser('admin01', 'SaiMatKhau')).rejects.toThrow(
      new BadRequestException('Mật khẩu không đúng')
    );

    accountService.findByUsername.mockResolvedValueOnce(null);
    await expect(service.validateUser('khongtontai', 'Student@123')).resolves.toBeNull();
    accountService.findByUsername.mockResolvedValueOnce(null);
    await expect(strategy.validate('khongtontai', 'Student@123')).rejects.toThrow(
      new NotFoundException('Tài khoản không tồn tại')
    );

    accountService.findByUsername.mockResolvedValueOnce({ accountId: 'acc-gg', roleId: 'r-sv', password: null, status: 'ACTIVE' });
    await expect(service.validateUser('gg.sv', 'Student@123')).resolves.toBeNull();
    accountService.findByUsername.mockResolvedValueOnce({ accountId: 'acc-gg', roleId: 'r-sv', password: null, status: 'ACTIVE' });
    await expect(strategy.validate('gg.sv', 'Student@123')).rejects.toThrow(
      new NotFoundException('Tài khoản không tồn tại')
    );

    expect(roleService.getRoleNameByRoleId).not.toHaveBeenCalled();
    expect(jwtService.sign).not.toHaveBeenCalled();
    expect(authRepo.create).not.toHaveBeenCalled();
  });

  it('UT-ACC001-03: kiểm tra ràng buộc bắt buộc, khoảng trắng và độ dài mật khẩu trên LoginLocalDto', async () => {
    const emptyUser = await validate(plainToInstance(LoginLocalDto, { username: '', password: '12345' }));
    expect(emptyUser.some((e) => e.property === 'username' && e.constraints?.isNotEmpty)).toBe(true);

    const spaceUser = await validate(plainToInstance(LoginLocalDto, { username: 'nguyen van', password: '12345' }));
    expect(spaceUser.find((e) => e.property === 'username')?.constraints?.matches).toBe(
      'username không được chứa khoảng trắng'
    );

    const emptyPass = await validate(plainToInstance(LoginLocalDto, { username: 'sv01', password: '' }));
    expect(emptyPass.some((e) => e.property === 'password')).toBe(true);

    const shortPass = await validate(plainToInstance(LoginLocalDto, { username: 'sv01', password: '1234' }));
    expect(shortPass.some((e) => e.property === 'password' && e.constraints?.minLength)).toBe(true);

    const validPass = await validate(plainToInstance(LoginLocalDto, { username: 'sv01', password: '12345' }));
    expect(validPass).toHaveLength(0);

    const missingBoth = await validate(plainToInstance(LoginLocalDto, {}));
    expect(missingBoth.map((e) => e.property)).toEqual(expect.arrayContaining(['username', 'password']));
  });

  it('UT-ACC001-04: validateGoogleUser xử lý domain, tìm theo googleId, liên kết theo email và tạo mới', async () => {
    const { service, accountService, roleService } = createAuthService();
    roleService.getRoleNameByRoleId.mockResolvedValue('STUDENT');

    await expect(
      service.validateGoogleUser({ email: 'sv01@gmail.com', googleId: 'g-1', username: 'SV01' })
    ).rejects.toThrow(new BadRequestException('Email không được phép'));
    expect(accountService.findByGoogleId).not.toHaveBeenCalled();
    expect(accountService.createByGoogle).not.toHaveBeenCalled();

    const accA = { accountId: 'a-1', roleId: 'r-sv', password: 'hash', status: 'ACTIVE' };
    accountService.findByGoogleId.mockResolvedValueOnce(accA);
    const resA = await service.validateGoogleUser({ email: 'sv01@hvnh.edu.vn', googleId: 'g-1', username: 'SV01' });
    expect(resA).toEqual({ account: accA, refreshToken: 'signed-token', accessToken: 'signed-token' });
    expect(accountService.updateByGoogle).not.toHaveBeenCalled();
    expect(accountService.createByGoogle).not.toHaveBeenCalled();

    const accB = { accountId: 'a-2', roleId: 'r-sv', password: 'hash', status: 'ACTIVE' };
    accountService.findByGoogleId.mockResolvedValueOnce(null);
    accountService.findByEmail.mockResolvedValueOnce(accB);
    accountService.updateByGoogle.mockResolvedValueOnce({ ...accB, googleId: 'g-2' });
    const resB = await service.validateGoogleUser({ email: 'sv02@hvnh.edu.vn', googleId: 'g-2', username: 'SV02' });
    expect(accountService.updateByGoogle).toHaveBeenCalledTimes(1);
    expect(accountService.updateByGoogle).toHaveBeenCalledWith('a-2', 'g-2');
    expect(accountService.createByGoogle).not.toHaveBeenCalled();
    expect(resB.accessToken).toBe('signed-token');

    const accC = { accountId: 'a-3', roleId: 'r-sv', password: null, status: 'ACTIVE' };
    accountService.findByGoogleId.mockResolvedValueOnce(null);
    accountService.findByEmail.mockResolvedValueOnce(null);
    accountService.createByGoogle.mockResolvedValueOnce(accC);
    const resC = await service.validateGoogleUser({ email: 'sv03@hvnh.edu.vn', googleId: 'g-3', username: 'SV03' });
    expect(accountService.createByGoogle).toHaveBeenCalledTimes(1);
    expect(resC).toEqual({ account: accC, refreshToken: 'signed-token', accessToken: 'signed-token' });
  });

  it('UT-ACC001-05: createByGoogle tạo account GOOGLE, profile và student trong transaction, từ chối khi tạo student lỗi', async () => {
    const tx = {
      account: { create: jest.fn().mockResolvedValue({ accountId: 'acc-999' }) },
      profile: { create: jest.fn().mockResolvedValue({}) },
      student: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)) };
    const roleService = { findRoleIdByName: jest.fn().mockResolvedValue('role-stu') };
    const accountService = new AccountService(
      {} as any,
      roleService as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      prisma as any
    );

    const data = { googleId: 'g-999', email: '26a4041675@hvnh.edu.vn', username: '26A4041675' };
    await expect(accountService.createByGoogle(data)).resolves.toEqual({ accountId: 'acc-999' });
    expect(tx.account.create).toHaveBeenCalledWith({
      data: { googleId: 'g-999', email: '26a4041675@hvnh.edu.vn', username: '26A4041675', type: 'GOOGLE', roleId: 'role-stu' },
    });
    expect(tx.profile.create).toHaveBeenCalledWith({ data: { accountId: 'acc-999' } });
    expect(tx.student.create).toHaveBeenCalledWith({ data: { accountId: 'acc-999', studentCode: '26A4041675' } });

    tx.student.create.mockRejectedValueOnce(new Error('DB error'));
    await expect(accountService.createByGoogle(data)).rejects.toThrow('DB error');
  });

  it('UT-ACC001-06: đính kèm cờ needSetPassword khi tài khoản Google chưa có mật khẩu', async () => {
    const { service, accountService, roleService, jwtService } = createAuthService();
    roleService.getRoleNameByRoleId.mockResolvedValue('STUDENT');

    accountService.findByGoogleId.mockResolvedValueOnce({ accountId: 'a-1', roleId: 'r-sv', password: null, status: 'ACTIVE' });
    await service.validateGoogleUser({ email: 'sv01@hvnh.edu.vn', googleId: 'g-1', username: 'SV01' });
    expect(jwtService.sign.mock.calls[0][0]).toMatchObject({ needSetPassword: true });

    jwtService.sign.mockClear();
    accountService.findByGoogleId.mockResolvedValueOnce({ accountId: 'a-2', roleId: 'r-sv', password: '$2b$10$hashedvalue', status: 'ACTIVE' });
    await service.validateGoogleUser({ email: 'sv02@hvnh.edu.vn', googleId: 'g-2', username: 'SV02' });
    expect(jwtService.sign.mock.calls[0][0]).not.toHaveProperty('needSetPassword');
  });

  it('UT-ACC001-07: refreshToken xử lý đủ các trường hợp thiếu, hết hạn, thu hồi, không tồn tại, hợp lệ và lỗi token', async () => {
    const { service, jwtService, authRepo, accountService, roleService } = createAuthService();

    await expect(service.refreshToken(undefined as any)).rejects.toThrow(new UnauthorizedException('Vui lòng đăng nhập'));

    jwtService.verify.mockImplementationOnce(() => {
      throw Object.assign(new Error('jwt expired'), { name: 'TokenExpiredError' });
    });
    await expect(service.refreshToken('expired-rt')).rejects.toThrow(new UnauthorizedException('Token đã hết hạn'));

    jwtService.verify.mockReturnValue({ sub: 'acc-1' });
    authRepo.findTokenByAccountIdAndToken.mockResolvedValueOnce(null);
    await expect(service.refreshToken('raw-rt')).rejects.toThrow(new UnauthorizedException('Token đã bị thu hồi'));
    expect(authRepo.findTokenByAccountIdAndToken).toHaveBeenCalledWith('acc-1', hashToken('raw-rt'));

    authRepo.findTokenByAccountIdAndToken.mockResolvedValueOnce({ token: hashToken('raw-rt') });
    accountService.findById.mockResolvedValueOnce(null);
    await expect(service.refreshToken('raw-rt')).rejects.toThrow(new NotFoundException('Tài khoản không tồn tại'));

    authRepo.findTokenByAccountIdAndToken.mockResolvedValueOnce({ token: hashToken('raw-rt') });
    accountService.findById.mockResolvedValueOnce({ accountId: 'acc-1', roleId: 'r-sv', password: '$2b$10$password', status: 'ACTIVE' });
    roleService.getRoleNameByRoleId.mockResolvedValueOnce('STUDENT');
    await expect(service.refreshToken('raw-rt')).resolves.toEqual({ accessToken: 'signed-token' });

    jwtService.verify.mockImplementationOnce(() => {
      throw Object.assign(new Error('invalid signature'), { name: 'JsonWebTokenError' });
    });
    await expect(service.refreshToken('bad-rt')).rejects.toThrow(UnauthorizedException);
  });

  it('UT-ACC001-08: logout thu hồi token đã băm, xóa cookie và revokeAllRefreshTokens xóa toàn bộ token', async () => {
    const { service, authRepo } = createAuthService();
    const res = { clearCookie: jest.fn() } as any;

    const previousStage = env.PROJECT_STAGE;
    try {
      for (const stage of ['test', AppConfig.STAGES.PRODUCTION]) {
        env.PROJECT_STAGE = stage;
        res.clearCookie.mockClear();
        await service.logout('acc-1', 'rt-abc', res);
        expect(authRepo.deleteTokenByAccountIdAndToken).toHaveBeenCalledWith('acc-1', hashToken('rt-abc'));
        expect(res.clearCookie).toHaveBeenCalledTimes(1);
        expect(res.clearCookie).toHaveBeenCalledWith('refreshToken', expect.objectContaining({
          httpOnly: true,
          sameSite: stage === AppConfig.STAGES.PRODUCTION ? 'none' : 'lax',
          secure: stage === AppConfig.STAGES.PRODUCTION,
        }));
      }
    } finally {
      env.PROJECT_STAGE = previousStage;
    }

    authRepo.deleteTokenByAccountIdAndToken.mockClear();
    res.clearCookie.mockClear();
    await service.logout('acc-1', undefined as any, res);
    expect(authRepo.deleteTokenByAccountIdAndToken).not.toHaveBeenCalled();
    expect(res.clearCookie).toHaveBeenCalledTimes(1);

    authRepo.deleteAllTokenByAccountId.mockResolvedValueOnce(3);
    await expect(service.revokeAllRefreshTokens('acc-1')).resolves.toBe(3);
    expect(authRepo.deleteAllTokenByAccountId).toHaveBeenCalledWith('acc-1');
  });

  it('UT-ACC001-09: từ chối tài khoản INACTIVE khi đăng nhập cục bộ, làm mới phiên và đăng nhập Google', async () => {
    const { service, accountService, authRepo, jwtService, roleService } = createAuthService();
    const passwordHash = await hashPassword('Student@123');
    const inactiveAccount = {
      accountId: 'acc-khoa',
      username: 'sv.khoa01',
      roleId: 'r-sv',
      password: passwordHash,
      status: 'INACTIVE',
      deletedAt: null,
    };

    accountService.findByUsername.mockResolvedValueOnce(inactiveAccount);
    roleService.getRoleNameByRoleId.mockResolvedValue('STUDENT');
    await expect(service.validateUser('sv.khoa01', 'Student@123')).rejects.toThrow();

    jwtService.verify.mockReturnValueOnce({ sub: 'acc-khoa' });
    authRepo.findTokenByAccountIdAndToken.mockResolvedValueOnce({ token: 'hashed' });
    accountService.findById.mockResolvedValueOnce(inactiveAccount);
    await expect(service.refreshToken('valid-rt')).rejects.toThrow();

    accountService.findByGoogleId.mockResolvedValueOnce(inactiveAccount);
    await expect(
      service.validateGoogleUser({ email: 'sv.khoa01@hvnh.edu.vn', googleId: 'g-khoa', username: 'SV.KHOA01' })
    ).rejects.toThrow();
  });
});
