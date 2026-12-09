jest.mock(
  'events/audit-log.events',
  () => ({
    AuditLogEvent: class AuditLogEvent {
      constructor(public readonly payload: any) {}
    },
  }),
  { virtual: true }
);

import { BadRequestException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { of, throwError, lastValueFrom } from 'rxjs';
import { Prisma } from 'generated/prisma/client';
import { AccountStatusType } from 'generated/prisma/enums';
import { AccountService } from 'modules/account/services/account.service';
import { ChangeAccountStatusDto } from 'modules/account/dtos/change-status.dto';
import { GlobalExceptionFilter } from 'common/exceptions/global-exception.filter';
import { RolesGuard } from 'common/guards/role.guard';
import { AuditLogInterceptor } from 'modules/audit-log/interceptors/audit-log.interceptor';
import { AUDIT_LOG_EVENT } from 'common/constants';

function createAccountService() {
  const accountRepo = { update: jest.fn(), findById: jest.fn() };
  const service = new AccountService(
    accountRepo as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any
  );
  return { service, accountRepo };
}

describe('ACC / 002 — Kiểm thử đơn vị quản lý trạng thái, xóa mềm & phân quyền', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

  it('UT-ACC002-01: changeStatus chuyển đổi INACTIVE và ACTIVE cho tài khoản khác hợp lệ', async () => {
    const { service, accountRepo } = createAccountService();
    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-sv01', status: 'INACTIVE' });
    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-sv01', status: 'ACTIVE' });

    await expect(service.changeStatus('acc-sv01', AccountStatusType.INACTIVE, 'acc-admin')).resolves.toEqual({
      accountId: 'acc-sv01',
      status: 'INACTIVE',
    });
    await expect(service.changeStatus('acc-sv01', AccountStatusType.ACTIVE, 'acc-admin')).resolves.toEqual({
      accountId: 'acc-sv01',
      status: 'ACTIVE',
    });

    expect(accountRepo.update).toHaveBeenNthCalledWith(1, 'acc-sv01', { status: 'INACTIVE' });
    expect(accountRepo.update).toHaveBeenNthCalledWith(2, 'acc-sv01', { status: 'ACTIVE' });
  });

  it('UT-ACC002-02: ngăn tự khóa tài khoản của chính mình (INACTIVE), cho phép tự đặt ACTIVE và khóa tài khoản khác', async () => {
    const { service, accountRepo } = createAccountService();

    await expect(service.changeStatus('acc-admin', AccountStatusType.INACTIVE, 'acc-admin')).rejects.toThrow(
      new BadRequestException('Không thể khóa tài khoản của chính mình')
    );
    expect(accountRepo.update).not.toHaveBeenCalled();

    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-admin', status: 'ACTIVE' });
    await service.changeStatus('acc-admin', AccountStatusType.ACTIVE, 'acc-admin');

    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-sv01', status: 'INACTIVE' });
    await service.changeStatus('acc-sv01', AccountStatusType.INACTIVE, 'acc-admin');

    expect(accountRepo.update).toHaveBeenCalledTimes(2);
  });

  it('UT-ACC002-03: kiểm tra ràng buộc ChangeAccountStatusDto và từ chối trạng thái ngoài tập cho phép trong service', async () => {
    const meta = { type: 'body' as const, metatype: ChangeAccountStatusDto };
    for (const payload of [{ status: '' }, {}, { status: 'LOCKED' }, { status: 'active' }, { status: 1 }, { status: 'ACTIVE', roleId: 'x' }]) {
      await expect(pipe.transform(payload, meta)).rejects.toThrow(BadRequestException);
    }

    const { service, accountRepo } = createAccountService();
    await expect(service.changeStatus('acc-sv01', 'DELETED' as any, 'acc-admin')).rejects.toThrow(
      new BadRequestException('Trạng thái không hợp lệ')
    );
    expect(accountRepo.update).not.toHaveBeenCalled();
  });

  it('UT-ACC002-04: GlobalExceptionFilter trả về 404 khi gặp lỗi Prisma P2025', () => {
    const logger = { setContext: jest.fn(), error: jest.fn(), debug: jest.fn() };
    const filter = new GlobalExceptionFilter(logger as any);
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ method: 'PATCH', url: '/api/v1/accounts/khong-ton-tai/status' }),
      }),
    } as any;

    const p2025 = new Prisma.PrismaClientKnownRequestError('Record not found', { code: 'P2025', clientVersion: '6.0.0' });
    filter.catch(p2025, host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({ success: false, message: 'Không tìm thấy dữ liệu', data: null });
  });

  it('UT-ACC002-05: softDelete cập nhật deletedAt theo đồng hồ hệ thống mà không xóa cứng', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T08:00:00Z'));
    try {
      const { service, accountRepo } = createAccountService();
      accountRepo.update.mockResolvedValue({ accountId: 'acc-sv02', deletedAt: new Date('2026-12-04T08:00:00Z') });

      await service.softDelete('acc-sv02');
      expect(accountRepo.update).toHaveBeenCalledWith('acc-sv02', {
        deletedAt: new Date('2026-12-04T08:00:00Z'),
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('UT-ACC002-06: RolesGuard kiểm tra metadata vai trò và thông tin user trên request', () => {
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

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx({ roleName: 'STUDENT' }))).toBe(false);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx({ roleName: 'ADMIN' }))).toBe(true);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx(undefined))).toBe(false);
  });

  it('UT-ACC002-07: AuditLogInterceptor phát sự kiện SUCCESS và FAILED đúng trạng thái khi xóa tài khoản', async () => {
    const logger = { error: jest.fn() };
    const reflector = { get: jest.fn().mockReturnValue({ entityName: 'ACCOUNT', action: 'DELETE', entityIdParam: 'id' }) };
    const eventEmitter = { emit: jest.fn() };
    const interceptor = new AuditLogInterceptor(logger as any, reflector as any, eventEmitter as any);

    const context = {
      getHandler: () => ({}),
      getClass: () => ({ prototype: { constructor: { name: 'AccountController' } } }),
      switchToHttp: () => ({
        getRequest: () => ({
          route: { path: '/api/v1/accounts/:id' },
          params: { id: 'acc-sv02' },
          headers: { 'user-agent': 'jest' },
          user: { accountId: 'acc-admin' },
          ip: '127.0.0.1',
        }),
      }),
    } as any;

    await lastValueFrom(interceptor.intercept(context, { handle: () => of({ data: { accountId: 'acc-sv02' } }) }));
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      AUDIT_LOG_EVENT,
      expect.objectContaining({
        payload: expect.objectContaining({ entityId: 'acc-sv02', accountId: 'acc-admin', status: 'SUCCESS' }),
      })
    );

    eventEmitter.emit.mockClear();
    await expect(
      lastValueFrom(interceptor.intercept(context, { handle: () => throwError(() => new NotFoundException('Not found')) }))
    ).rejects.toThrow(NotFoundException);
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      AUDIT_LOG_EVENT,
      expect.objectContaining({
        payload: expect.objectContaining({ entityId: 'acc-sv02', accountId: 'acc-admin', status: 'FAILED' }),
      })
    );
  });
});
