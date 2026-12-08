import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRoleDto } from 'modules/role/dtos/create-role.dto';
import { UpdateRoleDto } from 'modules/role/dtos/update-role.dto';
import { RoleService } from 'modules/role/services/role.service';
import { RoleRepository } from 'modules/role/repositories/role.repository';
import { RolesGuard } from 'common/guards/role.guard';
import { JwtAuthGuard } from 'modules/auth/guards/jwt-auth.guard';

describe('ACC / 008 — Kiểm thử đơn vị quản lý vai trò & bảo vệ truy cập', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-ACC008-01: CreateRoleDto kiểm tra bắt buộc, kiểu dữ liệu, trường tùy chọn và chuẩn hóa chữ hoa', async () => {
    const dto1 = plainToInstance(CreateRoleDto, { roleName: 'giam_sat', description: 'Giám sát' });
    expect(dto1.roleName).toBe('GIAM_SAT');
    expect(await validate(dto1)).toHaveLength(0);

    expect(await validate(plainToInstance(CreateRoleDto, { roleName: '' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(CreateRoleDto, {}))).not.toHaveLength(0);
    expect(await validate(plainToInstance(CreateRoleDto, { roleName: 'GS', description: 123 }))).not.toHaveLength(0);

    const dtoOpt = plainToInstance(CreateRoleDto, { roleName: 'gs' });
    expect(dtoOpt.roleName).toBe('GS');
    expect(await validate(dtoOpt)).toHaveLength(0);
  });

  it('UT-ACC008-02: UpdateRoleDto cập nhật từng phần và RoleService.updateById gửi đúng dữ liệu cập nhật', async () => {
    const partial = plainToInstance(UpdateRoleDto, { description: 'Mô tả mới' });
    expect(await validate(partial)).toHaveLength(0);
    expect(partial).not.toHaveProperty('roleName');

    const withRole = plainToInstance(UpdateRoleDto, { roleName: 'giam_thi' });
    expect(withRole.roleName).toBe('GIAM_THI');
    expect(await validate(withRole)).toHaveLength(0);

    expect(await validate(plainToInstance(UpdateRoleDto, { roleName: '' }))).not.toHaveLength(0);

    const repo = { updateById: jest.fn().mockResolvedValue({ roleId: 'role-gs', description: 'Mô tả mới' }) };
    const service = new RoleService(repo as any);
    await service.updateById('role-gs', { description: 'Mô tả mới' });
    expect(repo.updateById).toHaveBeenCalledTimes(1);
    expect(repo.updateById).toHaveBeenCalledWith('role-gs', { description: 'Mô tả mới' });
  });

  it('UT-ACC008-03: RoleRepository.softDelete gán deletedAt và findAll/findRoleIdByName loại trừ bản ghi đã xóa mềm', async () => {
    const prisma = {
      role: {
        update: jest.fn().mockResolvedValue({ roleId: 'role-gs', deletedAt: new Date() }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({ roleId: 'role-gs', roleName: 'GIAM_SAT', deletedAt: new Date() }),
      },
    };
    const repo = new RoleRepository(prisma as any);

    await repo.softDelete('role-gs');
    expect(prisma.role.update).toHaveBeenCalledWith({
      where: { roleId: 'role-gs' },
      data: { deletedAt: expect.any(Date) },
    });

    await repo.findAll();
    expect(prisma.role.findMany.mock.calls[0][0].where).toMatchObject({ deletedAt: null });

    await expect(repo.findRoleIdByName('GIAM_SAT')).resolves.toBeNull();
  });

  it('UT-ACC008-04: RoleService từ chối xóa hoặc đổi tên vai trò hệ thống và vai trò đang có tài khoản sử dụng', async () => {
    const repo = {
      findById: jest.fn(),
      softDelete: jest.fn(),
      updateById: jest.fn(),
    };
    const service = new RoleService(repo as any);

    repo.findById.mockResolvedValueOnce({ roleId: 'role-admin', roleName: 'ADMIN', _count: { accounts: 1 } });
    await expect(service.softDelete('role-admin')).rejects.toThrow();

    repo.findById.mockResolvedValueOnce({ roleId: 'role-teacher', roleName: 'TEACHER', _count: { accounts: 2 } });
    await expect(service.updateById('role-teacher', { roleName: 'GV' })).rejects.toThrow();

    repo.findById.mockResolvedValueOnce({ roleId: 'role-gs', roleName: 'GIAM_SAT', _count: { accounts: 3 } });
    await expect(service.softDelete('role-gs')).rejects.toThrow();

    expect(repo.softDelete).not.toHaveBeenCalled();
    expect(repo.updateById).not.toHaveBeenCalled();
  });

  it('UT-ACC008-05: RoleService.getRoleIdByNameOrThrow và getRoleByIdOrThrow xử lý đúng khi tìm thấy hoặc thiếu', async () => {
    const repo = { findRoleIdByName: jest.fn(), findById: jest.fn() };
    const service = new RoleService(repo as any);

    repo.findRoleIdByName.mockResolvedValueOnce('role-st');
    await expect(service.getRoleIdByNameOrThrow('STUDENT')).resolves.toBe('role-st');

    repo.findRoleIdByName.mockResolvedValueOnce(null);
    await expect(service.getRoleIdByNameOrThrow('MANAGER')).rejects.toThrow(
      new NotFoundException('Quyền MANAGER không tồn tại')
    );

    repo.findById.mockResolvedValueOnce(null);
    await expect(service.getRoleByIdOrThrow('x')).rejects.toThrow(new NotFoundException('Quyền không tồn tại'));
  });

  it('UT-ACC008-06: RolesGuard phân quyền theo vai trò và phân biệt chữ hoa/thường', () => {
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
    expect(guard.canActivate(makeCtx({ roleName: 'ADMIN' }))).toBe(true);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx({ roleName: 'TEACHER' }))).toBe(false);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN', 'TEACHER']);
    expect(guard.canActivate(makeCtx({ roleName: 'TEACHER' }))).toBe(true);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx({ accountId: 'a1' }))).toBe(false);

    reflector.getAllAndOverride.mockReturnValueOnce(['ADMIN']);
    expect(guard.canActivate(makeCtx({ roleName: 'admin' }))).toBe(false);
  });

  it('UT-ACC008-07: JwtAuthGuard bỏ qua @Public và phân loại đúng lỗi JWT trong handleRequest', () => {
    const reflector = { getAllAndOverride: jest.fn() };
    const guard = new JwtAuthGuard(reflector as any);
    const ctx = { getHandler: () => ({}), getClass: () => ({}) } as any;

    reflector.getAllAndOverride.mockReturnValueOnce(true);
    expect(guard.canActivate(ctx)).toBe(true);

    expect(() => guard.handleRequest(null, false, { name: 'TokenExpiredError' })).toThrow(
      new UnauthorizedException('Token đã hết hạn')
    );
    expect(() => guard.handleRequest(null, false, { name: 'JsonWebTokenError' })).toThrow(
      new UnauthorizedException('Token không hợp lệ')
    );
    expect(() => guard.handleRequest(null, false, undefined)).toThrow(new UnauthorizedException('Vui lòng đăng nhập'));
    expect(guard.handleRequest(null, { accountId: 'a' }, undefined)).toEqual({ accountId: 'a' });
  });

  it('UT-ACC008-08: RoleService.softDelete từ chối xóa vai trò mặc định và vai trò tùy chỉnh đang có người dùng', async () => {
    const roleRepo = { findById: jest.fn(), delete: jest.fn(), softDelete: jest.fn() };
    const accountRepo = { countAccountsByRoleId: jest.fn() };
    const service = new (RoleService as any)(roleRepo, accountRepo);

    roleRepo.findById.mockResolvedValueOnce({ roleId: 'r-admin', roleName: 'ADMIN' });
    await expect(service.softDelete('r-admin')).rejects.toThrow(BadRequestException);

    roleRepo.findById.mockResolvedValueOnce({ roleId: 'r-custom', roleName: 'GIAM_SAT' });
    accountRepo.countAccountsByRoleId.mockResolvedValueOnce(3);
    await expect(service.softDelete('r-custom')).rejects.toThrow(BadRequestException);

    expect(roleRepo.delete).not.toHaveBeenCalled();
    expect(roleRepo.softDelete).not.toHaveBeenCalled();
  });
});
