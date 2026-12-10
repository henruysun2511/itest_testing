import { env } from 'config';
import { AppConfig } from 'common/constants';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from 'modules/auth/guards/jwt-auth.guard';
import { AuthService } from 'modules/auth/services/auth.service';
import { hashToken } from 'shared/utils';

function createAuthService() {
  const jwtService = { sign: jest.fn().mockReturnValue('signed-token'), verify: jest.fn() };
  const accountService = {
    findById: jest.fn(),
    findByGoogleId: jest.fn(),
    findByEmail: jest.fn(),
    updateByGoogle: jest.fn(),
    createByGoogle: jest.fn(),
  };
  const authRepo = {
    create: jest.fn().mockResolvedValue({}),
    findTokenByAccountIdAndToken: jest.fn(),
    deleteTokenByAccountIdAndToken: jest.fn(),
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

describe('NFR-SEC / 001 — Kiểm thử đơn vị xác thực JWT, Google OAuth & phiên', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC001-01: JwtAuthGuard.handleRequest phân loại đúng 4 nhánh lỗi và trả về user khi hợp lệ', () => {
    const guard = new JwtAuthGuard({ getAllAndOverride: jest.fn() } as any);

    expect(() => guard.handleRequest(null, false, { name: 'TokenExpiredError' })).toThrow(
      new UnauthorizedException('Token đã hết hạn')
    );
    expect(() => guard.handleRequest(null, false, { name: 'JsonWebTokenError' })).toThrow(
      new UnauthorizedException('Token không hợp lệ')
    );
    expect(() => guard.handleRequest(null, false, undefined)).toThrow(new UnauthorizedException('Vui lòng đăng nhập'));

    const customErr = new Error('x');
    expect(() => guard.handleRequest(customErr, null, undefined)).toThrow(customErr);
    expect(guard.handleRequest(null, { accountId: 'a1' }, undefined)).toEqual({ accountId: 'a1' });
  });

  it('UT-SEC001-02: JwtAuthGuard.canActivate chỉ bỏ qua xác thực JWT trên route @Public()', () => {
    const reflector = { getAllAndOverride: jest.fn() };
    const guard = new JwtAuthGuard(reflector as any);
    const ctx = { getHandler: () => ({}), getClass: () => ({}) } as any;
    const parentSpy = jest.spyOn(AuthGuard('jwt').prototype, 'canActivate').mockReturnValue(true as any);

    reflector.getAllAndOverride.mockReturnValueOnce(true);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(parentSpy).not.toHaveBeenCalled();

    reflector.getAllAndOverride.mockReturnValueOnce(undefined);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(parentSpy).toHaveBeenCalledTimes(1);
  });

  it('UT-SEC001-03: AuthService.refreshToken bao phủ 5 nhánh và tra cứu token đã băm', async () => {
    const { service, jwtService, authRepo, accountService, roleService } = createAuthService();

    await expect(service.refreshToken(undefined as any)).rejects.toThrow(new UnauthorizedException('Vui lòng đăng nhập'));

    jwtService.verify.mockReturnValue({ sub: 'a1' });
    authRepo.findTokenByAccountIdAndToken.mockResolvedValueOnce(null);
    await expect(service.refreshToken('raw-rt')).rejects.toThrow(new UnauthorizedException('Token đã bị thu hồi'));
    expect(authRepo.findTokenByAccountIdAndToken).toHaveBeenCalledWith('a1', hashToken('raw-rt'));

    authRepo.findTokenByAccountIdAndToken.mockResolvedValueOnce({ token: hashToken('raw-rt') });
    accountService.findById.mockResolvedValueOnce(null);
    await expect(service.refreshToken('raw-rt')).rejects.toThrow(new NotFoundException('Tài khoản không tồn tại'));

    jwtService.verify.mockImplementationOnce(() => {
      throw Object.assign(new Error('expired'), { name: 'TokenExpiredError' });
    });
    await expect(service.refreshToken('raw-rt')).rejects.toThrow(new UnauthorizedException('Token đã hết hạn'));

    authRepo.findTokenByAccountIdAndToken.mockResolvedValueOnce({ token: hashToken('raw-rt') });
    accountService.findById.mockResolvedValueOnce({ accountId: 'a1', roleId: 'r-sv', password: 'hash', status: 'ACTIVE' });
    roleService.getRoleNameByRoleId.mockResolvedValueOnce('STUDENT');
    await expect(service.refreshToken('raw-rt')).resolves.toEqual({ accessToken: 'signed-token' });
  });

  it('UT-SEC001-04: validateGoogleUser từ chối email ngoài miền hoặc hậu tố giả mạo và chấp nhận miền hợp lệ', async () => {
    const { service, accountService, roleService } = createAuthService();
    roleService.getRoleNameByRoleId.mockResolvedValue('STUDENT');

    for (const badEmail of ['abc@gmail.com', 'x@hvnh.edu.vn.evil.com']) {
      await expect(
        service.validateGoogleUser({ email: badEmail, googleId: 'g1', username: 'ABC' })
      ).rejects.toThrow(new BadRequestException('Email không được phép'));
    }
    expect(accountService.createByGoogle).not.toHaveBeenCalled();

    const account = { accountId: 'a-sv', roleId: 'r-sv', password: null };
    accountService.findByGoogleId.mockResolvedValueOnce(null);
    accountService.findByEmail.mockResolvedValueOnce(null);
    accountService.createByGoogle.mockResolvedValueOnce(account);

    await expect(
      service.validateGoogleUser({ email: 'sv001@hvnh.edu.vn', googleId: 'g2', username: 'SV001' })
    ).resolves.toEqual({ account, refreshToken: 'signed-token', accessToken: 'signed-token' });
  });

  it('UT-SEC001-05: AuthService.logout thu hồi token đã băm và xóa cookie refreshToken an toàn', async () => {
    const { service, authRepo } = createAuthService();
    const res = { clearCookie: jest.fn() } as any;

    const previousStage = env.PROJECT_STAGE;
    try {
      for (const stage of ['test', AppConfig.STAGES.PRODUCTION]) {
        env.PROJECT_STAGE = stage;
        res.clearCookie.mockClear();
        await service.logout('a1', 'rt-raw', res);
        expect(authRepo.deleteTokenByAccountIdAndToken).toHaveBeenCalledWith('a1', hashToken('rt-raw'));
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
    await service.logout('a1', undefined as any, res);
    expect(authRepo.deleteTokenByAccountIdAndToken).not.toHaveBeenCalled();
    expect(res.clearCookie).toHaveBeenCalledTimes(1);
  });
});
