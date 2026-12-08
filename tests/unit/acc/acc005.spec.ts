import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AccountStatusType } from 'generated/prisma/enums';
import { AccountService } from 'modules/account/services/account.service';
import { AccountRepository } from 'modules/account/repositories/account.repository';
import { ChangeAccountStatusDto } from 'modules/account/dtos/change-status.dto';
import { AuthService } from 'modules/auth/services/auth.service';
import { RolesGuard } from 'common/guards/role.guard';
import { hashPassword } from 'shared/utils';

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

describe('ACC / 005 — Kiểm thử đơn vị khóa/mở khóa, xóa mềm & kiểm soát trạng thái', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-ACC005-01: changeStatus cập nhật INACTIVE và ACTIVE cho tài khoản khác hợp lệ', async () => {
    const { service, accountRepo } = createAccountService();
    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-sv02', status: 'INACTIVE' });
    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-sv02', status: 'ACTIVE' });

    await expect(service.changeStatus('acc-sv02', AccountStatusType.INACTIVE, 'acc-admin01')).resolves.toEqual({
      accountId: 'acc-sv02',
      status: 'INACTIVE',
    });
    await expect(service.changeStatus('acc-sv02', AccountStatusType.ACTIVE, 'acc-admin01')).resolves.toEqual({
      accountId: 'acc-sv02',
      status: 'ACTIVE',
    });

    expect(accountRepo.update).toHaveBeenNthCalledWith(1, 'acc-sv02', { status: 'INACTIVE' });
    expect(accountRepo.update).toHaveBeenNthCalledWith(2, 'acc-sv02', { status: 'ACTIVE' });
  });

  it('UT-ACC005-02: changeStatus chặn tự khóa chính mình (INACTIVE) nhưng cho phép tự đặt ACTIVE', async () => {
    const { service, accountRepo } = createAccountService();

    await expect(service.changeStatus('acc-admin01', AccountStatusType.INACTIVE, 'acc-admin01')).rejects.toThrow(
      new BadRequestException('Không thể khóa tài khoản của chính mình')
    );
    expect(accountRepo.update).not.toHaveBeenCalled();

    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-admin01', status: 'ACTIVE' });
    await expect(service.changeStatus('acc-admin01', AccountStatusType.ACTIVE, 'acc-admin01')).resolves.toEqual({
      accountId: 'acc-admin01',
      status: 'ACTIVE',
    });
    expect(accountRepo.update).toHaveBeenCalledTimes(1);
  });

  it('UT-ACC005-03: kiểm soát giá trị trạng thái không hợp lệ ở changeStatus và ChangeAccountStatusDto', async () => {
    const { service, accountRepo } = createAccountService();
    await expect(service.changeStatus('acc-sv02', 'LOCKED' as any, 'acc-admin01')).rejects.toThrow(
      new BadRequestException('Trạng thái không hợp lệ')
    );
    expect(accountRepo.update).not.toHaveBeenCalled();

    for (const invalid of [{ status: '' }, {}, { status: 'LOCKED' }, { status: 'active' }]) {
      expect(await validate(plainToInstance(ChangeAccountStatusDto, invalid))).not.toHaveLength(0);
    }
    expect(await validate(plainToInstance(ChangeAccountStatusDto, { status: 'ACTIVE' }))).toHaveLength(0);
  });

  it('UT-ACC005-04: softDelete gán mốc deletedAt thay vì xóa cứng bản ghi', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-01T08:00:00Z'));
    try {
      const { service, accountRepo } = createAccountService();
      const deleteMock = jest.fn();
      (accountRepo as any).delete = deleteMock;
      accountRepo.update.mockResolvedValue({ accountId: 'acc-sv02', deletedAt: new Date('2026-12-01T08:00:00Z') });

      await service.softDelete('acc-sv02');
      expect(accountRepo.update).toHaveBeenCalledWith('acc-sv02', {
        deletedAt: new Date('2026-12-01T08:00:00Z'),
      });
      expect(deleteMock).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('UT-ACC005-05: AccountRepository.findMany và count loại trừ tài khoản đã xóa mềm (deletedAt: null)', async () => {
    const prisma = {
      account: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const repo = new AccountRepository(prisma as any);

    await repo.findMany({ page: 1, limit: 10, search: 'sv', skip: 0, sortBy: 'createdAt', sortOrder: 'desc' } as any);
    await repo.count({ page: 1, limit: 10, search: 'sv' } as any);
    await repo.findMany({ page: 1, limit: 10, skip: 0, sortBy: 'createdAt', sortOrder: 'desc' } as any);

    expect(prisma.account.findMany.mock.calls[0][0].where).toMatchObject({ deletedAt: null });
    expect(prisma.account.count.mock.calls[0][0].where).toMatchObject({ deletedAt: null });
    expect(prisma.account.findMany.mock.calls[1][0].where).toMatchObject({ deletedAt: null });
  });

  it('UT-ACC005-06: validateUser từ chối tài khoản INACTIVE hoặc đã xóa mềm, chỉ chấp nhận ACTIVE', async () => {
    const passwordHash = await hashPassword('Student@123');
    const accountService = { findByUsername: jest.fn() };
    const roleService = { getRoleNameByRoleId: jest.fn().mockResolvedValue('ADMIN') };
    const authService = new AuthService(
      {} as any,
      accountService as any,
      {} as any,
      roleService as any,
      {} as any,
      {} as any
    );

    accountService.findByUsername.mockResolvedValueOnce({
      accountId: 'sv02',
      roleId: 'r-adm',
      password: passwordHash,
      status: 'INACTIVE',
      deletedAt: null,
    });
    await expect(authService.validateUser('sv02', 'Student@123')).rejects.toThrow();

    accountService.findByUsername.mockResolvedValueOnce({
      accountId: 'sv03',
      roleId: 'r-adm',
      password: passwordHash,
      status: 'ACTIVE',
      deletedAt: new Date('2026-12-01T00:00:00Z'),
    });
    await expect(authService.validateUser('sv03', 'Student@123')).rejects.toThrow();

    accountService.findByUsername.mockResolvedValueOnce({
      accountId: 'sv04',
      roleId: 'r-adm',
      password: passwordHash,
      status: 'ACTIVE',
      deletedAt: null,
    });
    await expect(authService.validateUser('sv04', 'Student@123')).resolves.toEqual({
      accountId: 'sv04',
      numberCode: undefined,
      roleName: 'ADMIN',
    });
  });

  it('UT-ACC005-07: RolesGuard kiểm tra các tổ hợp vai trò yêu cầu và thông tin người dùng', () => {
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
});
