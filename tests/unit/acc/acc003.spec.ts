import { BadRequestException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { AccountService } from 'modules/account/services/account.service';
import { CreateAccountLocalDto } from 'modules/account/dtos/create-account-local.dto';
import { RoleService } from 'modules/role/services/role.service';
import { GlobalExceptionFilter } from 'common/exceptions/global-exception.filter';
import { comparePassword } from 'shared/utils';

function createLocalAccountDeps() {
  const tx = {
    account: {
      create: jest.fn(async ({ data }: any) => ({
        accountId: 'acc-new',
        username: data.username,
        type: data.type,
        roleId: data.roleId,
        password: data.password,
      })),
    },
    profile: { create: jest.fn().mockResolvedValue({}) },
    student: { create: jest.fn().mockResolvedValue({}) },
    teacher: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)) };
  const roleService = {
    getRoleIdByNameOrThrow: jest.fn(async (name: string) => `role-${name.toLowerCase()}`),
  };
  const examSessionTeacherService = {
    assertCanManageSession: jest.fn().mockResolvedValue(undefined),
    validateNotFinishedInvigilatorAssignment: jest.fn().mockResolvedValue(undefined),
  };

  const service = new AccountService(
    {} as any,
    roleService as any,
    {} as any,
    {} as any,
    examSessionTeacherService as any,
    {} as any,
    prisma as any
  );

  return { service, tx, prisma, roleService, examSessionTeacherService };
}

describe('ACC / 003 — Kiểm thử đơn vị tạo tài khoản cục bộ', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

  it('UT-ACC003-01: ADMIN tạo tài khoản LOCAL sinh đúng bản ghi tài khoản, hồ sơ và bản ghi chuyên biệt theo vai trò', async () => {
    const { service, tx } = createLocalAccountDeps();
    const admin = { accountId: 'acc-admin', roleName: 'ADMIN' } as any;

    await service.createByLocal(admin, { username: 'sv.moi01', password: 'Abc12', roleName: 'STUDENT', code: '26A4049999' });
    expect(tx.account.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ type: 'LOCAL' }) }));
    expect(tx.profile.create).toHaveBeenCalledWith({ data: { accountId: 'acc-new' } });
    expect(tx.student.create).toHaveBeenCalledWith({ data: { accountId: 'acc-new', studentCode: '26A4049999' } });

    tx.student.create.mockClear();
    tx.teacher.create.mockClear();
    await service.createByLocal(admin, { username: 'gv.moi01', password: 'Abc12', roleName: 'TEACHER', code: 'GV0099' });
    expect(tx.teacher.create).toHaveBeenCalledWith({ data: { accountId: 'acc-new', teacherCode: 'GV0099' } });
    expect(tx.student.create).not.toHaveBeenCalled();

    tx.student.create.mockClear();
    tx.teacher.create.mockClear();
    await service.createByLocal(admin, { username: 'adm.moi01', password: 'Abc12', roleName: 'ADMIN', code: '' });
    expect(tx.student.create).not.toHaveBeenCalled();
    expect(tx.teacher.create).not.toHaveBeenCalled();
  });

  it('UT-ACC003-02: luồng tạo tài khoản cục bộ khi người tạo là TEACHER hoặc STUDENT', async () => {
    const { service, roleService, examSessionTeacherService, prisma } = createLocalAccountDeps();
    const teacher = { accountId: 'acc-gv01', roleName: 'TEACHER' } as any;
    const dto = { username: 'sv.moi', password: 'Abc12', roleName: 'ADMIN', code: '26A404' };

    await expect(service.createByLocal(teacher, dto)).rejects.toThrow(
      new BadRequestException('Thiếu ca thi để giám thị tạo tài khoản')
    );

    await service.createByLocal(teacher, dto, 'es-01');
    expect(examSessionTeacherService.validateNotFinishedInvigilatorAssignment).toHaveBeenCalledWith('es-01', 'acc-gv01');
    expect(roleService.getRoleIdByNameOrThrow).toHaveBeenCalledWith('STUDENT');

    prisma.$transaction.mockClear();
    const student = { accountId: 'acc-sv01', roleName: 'STUDENT' } as any;
    await expect(service.createByLocal(student, dto, 'es-01')).rejects.toThrow('Không có quyền tạo tài khoản');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-ACC003-03: kiểm tra ràng buộc dữ liệu đầu vào trên CreateAccountLocalDto', async () => {
    const meta = { type: 'body' as const, metatype: CreateAccountLocalDto };
    const base = { username: 'sv01', password: 'abcd1', roleName: 'STUDENT', code: '26A4041675' };

    for (const field of ['username', 'password', 'roleName', 'code'] as const) {
      const invalid = { ...base };
      delete (invalid as any)[field];
      await expect(pipe.transform(invalid, meta)).rejects.toThrow(BadRequestException);
    }

    await expect(pipe.transform({ ...base, code: '' }, meta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ ...base, username: 'sv moi' }, meta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ ...base, password: 'abcd' }, meta)).rejects.toThrow(BadRequestException);
    await expect(pipe.transform({ ...base, password: 'abcd1' }, meta)).resolves.toMatchObject({ password: 'abcd1' });
    await expect(pipe.transform({ ...base, status: 'INACTIVE' }, meta)).rejects.toThrow(BadRequestException);
  });

  it('UT-ACC003-04: RoleService.getRoleIdByNameOrThrow trả về roleId hoặc ném NotFoundException', async () => {
    const roleRepo = { findRoleIdByName: jest.fn() };
    const roleService = new RoleService(roleRepo as any);

    roleRepo.findRoleIdByName.mockResolvedValueOnce('role-stu');
    await expect(roleService.getRoleIdByNameOrThrow('STUDENT')).resolves.toBe('role-stu');

    roleRepo.findRoleIdByName.mockResolvedValueOnce(null);
    await expect(roleService.getRoleIdByNameOrThrow('GUEST')).rejects.toThrow(
      new NotFoundException('Quyền GUEST không tồn tại')
    );

    roleRepo.findRoleIdByName.mockResolvedValueOnce(null);
    await expect(roleService.getRoleIdByNameOrThrow('student')).rejects.toThrow(
      new NotFoundException('Quyền student không tồn tại')
    );
  });

  it('UT-ACC003-05: mật khẩu được băm bằng bcrypt trước khi lưu và loại bỏ khỏi kết quả trả về', async () => {
    const { service, tx } = createLocalAccountDeps();
    const admin = { accountId: 'acc-admin', roleName: 'ADMIN' } as any;

    const result = await service.createByLocal(admin, {
      username: 'gv.moi01',
      password: 'Teach12',
      roleName: 'TEACHER',
      code: 'GV0100',
    });

    const savedPassword = tx.account.create.mock.calls[0][0].data.password;
    expect(savedPassword).not.toBe('Teach12');
    expect(savedPassword.startsWith('$2')).toBe(true);
    await expect(comparePassword('Teach12', savedPassword)).resolves.toBe(true);
    expect(result).not.toHaveProperty('password');
  });

  it('UT-ACC003-06: lỗi P2002 trong transaction tạo tài khoản được ném ra đúng', async () => {
    const { service, tx } = createLocalAccountDeps();
    const admin = { accountId: 'acc-admin', roleName: 'ADMIN' } as any;
    const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '6.0.0',
      meta: { target: ['student_code'] },
    });
    tx.student.create.mockRejectedValueOnce(p2002);

    await expect(
      service.createByLocal(admin, { username: 'sv.dup', password: 'Abc12', roleName: 'STUDENT', code: '26A4041675' })
    ).rejects.toThrow(p2002);
  });

  it('UT-ACC003-07: GlobalExceptionFilter ánh xạ P2002 thành HTTP 409 kèm tên trường bị trùng', () => {
    const logger = { setContext: jest.fn(), error: jest.fn(), debug: jest.fn() };
    const filter = new GlobalExceptionFilter(logger as any);

    for (const target of [['username'], ['student_code']]) {
      const json = jest.fn();
      const status = jest.fn().mockReturnValue({ json });
      const host = {
        switchToHttp: () => ({
          getResponse: () => ({ status }),
          getRequest: () => ({ method: 'POST', url: '/api/v1/accounts' }),
        }),
      } as any;
      const err = new Prisma.PrismaClientKnownRequestError('Unique', {
        code: 'P2002',
        clientVersion: '6.0.0',
        meta: { target },
      });

      filter.catch(err, host);
      expect(status).toHaveBeenCalledWith(409);
      expect(json).toHaveBeenCalledWith({
        success: false,
        message: 'Dữ liệu đã tồn tại',
        data: { field: target },
      });
    }
  });
});
