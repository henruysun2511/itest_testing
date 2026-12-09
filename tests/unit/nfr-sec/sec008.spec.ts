import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { GlobalExceptionFilter } from 'common/exceptions/global-exception.filter';
import { RolesGuard } from 'common/guards/role.guard';

describe('NFR-SEC / 008 — Kiểm thử đơn vị phân quyền RBAC & xử lý ngoại lệ toàn cục', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC008-01: RolesGuard bao phủ các nhánh metadata vai trò, vai trò hợp lệ/không hợp lệ và thiếu user', () => {
    const reflector = { getAllAndOverride: jest.fn() };
    const guard = new RolesGuard(reflector as any);
    const makeCtx = (user: any) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as any;

    reflector.getAllAndOverride.mockReturnValueOnce(undefined);
    expect(guard.canActivate(makeCtx({ roleName: 'STUDENT' }))).toBe(true);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN', 'TEACHER']);
    expect(guard.canActivate(makeCtx({ roleName: 'TEACHER' }))).toBe(true);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx({ roleName: 'STUDENT' }))).toBe(false);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx(undefined))).toBe(false);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx({ roleName: undefined }))).toBe(false);
  });

  it('UT-SEC008-02: GlobalExceptionFilter chuẩn hóa mã trạng thái và ẩn chi tiết lỗi nội bộ ở production', () => {
    const logger = { setContext: jest.fn(), error: jest.fn(), debug: jest.fn() };
    const filter = new GlobalExceptionFilter(logger as any);

    const invoke = (err: unknown) => {
      const json = jest.fn();
      const status = jest.fn().mockReturnValue({ json });
      const host = {
        switchToHttp: () => ({
          getResponse: () => ({ status }),
          getRequest: () => ({ method: 'GET', url: '/api/v1/test' }),
        }),
      } as any;
      filter.catch(err, host);
      return { statusCode: status.mock.calls[0][0], body: json.mock.calls[0][0] };
    };

    expect(invoke(new ForbiddenException()).statusCode).toBe(403);
    expect(invoke(new ForbiddenException('Yêu cầu không hợp lệ hoặc không được phép truy cập'))).toEqual({
      statusCode: 403,
      body: { success: false, message: 'Yêu cầu không hợp lệ hoặc không được phép truy cập', data: null },
    });
    expect(invoke(new UnauthorizedException('Vui lòng đăng nhập')).statusCode).toBe(401);

    const p2002 = new Prisma.PrismaClientKnownRequestError('Dup', {
      code: 'P2002',
      clientVersion: '6.0.0',
      meta: { target: ['username'] },
    });
    expect(invoke(p2002).statusCode).toBe(409);

    const p1001 = new Prisma.PrismaClientKnownRequestError('Conn', { code: 'P1001', clientVersion: '6.0.0' });
    const res1001 = invoke(p1001);
    expect(res1001.statusCode).toBe(500);
    expect(res1001.body.data).toBeNull();

    const rawErr = invoke(new Error('relation "accounts" does not exist'));
    expect(rawErr.statusCode).toBe(500);
    expect(rawErr.body.data).toBeNull();
    expect(JSON.stringify(rawErr.body)).not.toContain('accounts');
  });
});
