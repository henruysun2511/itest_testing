jest.mock('shared/utils', () => ({
  __esModule: true,
  ...jest.requireActual('shared/utils'),
  hashPassword: jest.fn().mockResolvedValue('$2b$10$hashed'),
}));

import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AccountService } from 'modules/account/services/account.service';
import { CreateAccountLocalBulkDto } from 'modules/account/dtos/create-account-local-bulk.dto';
import { RoleService } from 'modules/role/services/role.service';
import { hashPassword } from 'shared/utils';

function createBulkAccountService() {
  const accountRepo = { findExistingUsernames: jest.fn().mockResolvedValue([]) };
  const roleService = { getRoleIdByNameOrThrow: jest.fn().mockResolvedValue('role-st') };
  const studentService = { getExistingStudentCodes: jest.fn().mockResolvedValue([]) };
  const teacherService = { getExistingTeacherCodes: jest.fn().mockResolvedValue([]) };
  const examSessionTeacherService = { validateNotFinishedInvigilatorAssignment: jest.fn().mockResolvedValue(undefined) };

  const tx = {
    account: {
      create: jest.fn(async ({ data }: any) => ({ accountId: 'acc-1', ...data })),
      createManyAndReturn: jest.fn(async ({ data }: any) =>
        data.map((d: any, i: number) => ({ accountId: `acc-${i + 1}`, ...d }))
      ),
    },
    profile: { create: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 2 }) },
    student: { create: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 2 }) },
    teacher: { create: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 2 }) },
  };
  const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)) };

  const service = new AccountService(
    accountRepo as any,
    roleService as any,
    studentService as any,
    teacherService as any,
    examSessionTeacherService as any,
    {} as any,
    prisma as any
  );

  return {
    service,
    accountRepo,
    roleService,
    studentService,
    teacherService,
    examSessionTeacherService,
    tx,
    prisma,
  };
}

describe('ACC / 007 — Kiểm thử đơn vị tạo tài khoản hàng loạt & giám thị tạo trong ca thi', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-ACC007-01: createManyByLocalSameRole chuẩn hóa vai trò, băm mật khẩu và tạo hàng loạt sinh viên trong transaction', async () => {
    const { service, roleService, tx } = createBulkAccountService();
    (hashPassword as jest.Mock).mockResolvedValue('$2b$10$hashed');

    const res = await service.createManyByLocalSameRole({
      roleName: 'student',
      accounts: [
        { username: 'sv101', password: 'Sv@12345', code: '26A4041101' },
        { username: 'sv102', password: 'Sv@12345', code: '26A4041102' },
      ],
    });

    expect(roleService.getRoleIdByNameOrThrow).toHaveBeenCalledWith('STUDENT');
    expect(hashPassword).toHaveBeenCalledTimes(2);
    expect(tx.account.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        { username: 'sv101', password: '$2b$10$hashed', type: 'LOCAL', roleId: 'role-st' },
        { username: 'sv102', password: '$2b$10$hashed', type: 'LOCAL', roleId: 'role-st' },
      ],
    });
    expect(tx.profile.createMany).toHaveBeenCalled();
    expect(tx.student.createMany).toHaveBeenCalledWith({
      data: [
        { accountId: 'acc-1', studentCode: '26A4041101' },
        { accountId: 'acc-2', studentCode: '26A4041102' },
      ],
    });
    expect(tx.teacher.createMany).not.toHaveBeenCalled();
    expect(res).toHaveLength(2);
  });

  it('UT-ACC007-02: createManyByLocalSameRole từ chối mảng accounts rỗng mà không tra cứu vai trò hay mở transaction', async () => {
    const { service, roleService, prisma } = createBulkAccountService();

    await expect(service.createManyByLocalSameRole({ roleName: 'STUDENT', accounts: [] })).rejects.toThrow(
      new BadRequestException('Accounts array cannot be empty')
    );
    expect(roleService.getRoleIdByNameOrThrow).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-ACC007-03: phát hiện trùng username hoặc trùng code ngay trong cùng một yêu cầu tạo hàng loạt', async () => {
    const { service, accountRepo, studentService, prisma } = createBulkAccountService();

    await expect(
      service.createManyByLocalSameRole({
        roleName: 'STUDENT',
        accounts: [
          { username: 'sv101', password: 'Sv@12345', code: '26A4041101' },
          { username: 'sv101', password: 'Sv@12345', code: '26A4041102' },
        ],
      })
    ).rejects.toThrow(new BadRequestException('Duplicate usernames in request: sv101'));

    await expect(
      service.createManyByLocalSameRole({
        roleName: 'STUDENT',
        accounts: [
          { username: 'sv101', password: 'Sv@12345', code: '26A4041101' },
          { username: 'sv102', password: 'Sv@12345', code: '26A4041101' },
        ],
      })
    ).rejects.toThrow(new BadRequestException('Duplicate codes in request: 26A4041101'));

    expect(accountRepo.findExistingUsernames).not.toHaveBeenCalled();
    expect(studentService.getExistingStudentCodes).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-ACC007-04: phát hiện username hoặc mã sinh viên/giảng viên đã tồn tại trong DB', async () => {
    const { service, accountRepo, studentService, teacherService, prisma } = createBulkAccountService();

    accountRepo.findExistingUsernames.mockResolvedValueOnce([{ username: 'sv01' }]);
    await expect(
      service.createManyByLocalSameRole({
        roleName: 'STUDENT',
        accounts: [{ username: 'sv01', password: 'Sv@12345', code: '26A4041001' }],
      })
    ).rejects.toThrow(new ConflictException('Usernames already exist: sv01'));

    accountRepo.findExistingUsernames.mockResolvedValue([]);
    studentService.getExistingStudentCodes.mockResolvedValueOnce([{ studentCode: '26A4041001' }]);
    await expect(
      service.createManyByLocalSameRole({
        roleName: 'STUDENT',
        accounts: [{ username: 'sv02', password: 'Sv@12345', code: '26A4041001' }],
      })
    ).rejects.toThrow(new ConflictException('Student codes already exist: 26A4041001'));

    teacherService.getExistingTeacherCodes.mockResolvedValueOnce([{ teacherCode: 'GV001' }]);
    await expect(
      service.createManyByLocalSameRole({
        roleName: 'TEACHER',
        accounts: [{ username: 'gv01', password: 'Sv@12345', code: 'GV001' }],
      })
    ).rejects.toThrow(new ConflictException('Teacher codes already exist: GV001'));

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-ACC007-05: RoleService.getRoleIdByNameOrThrow báo lỗi vai trò MANAGER và kiểm tra CreateAccountLocalBulkDto', async () => {
    const roleService = new RoleService({ findRoleIdByName: jest.fn().mockResolvedValueOnce(null) } as any);
    await expect(roleService.getRoleIdByNameOrThrow('MANAGER')).rejects.toThrow(
      new NotFoundException('Quyền MANAGER không tồn tại')
    );

    const invalidDto = plainToInstance(CreateAccountLocalBulkDto, {
      roleName: '',
      accounts: 'not-an-array',
    });
    expect(await validate(invalidDto)).not.toHaveLength(0);

    const invalidItemDto = plainToInstance(CreateAccountLocalBulkDto, {
      roleName: 'STUDENT',
      accounts: [{ username: 'sv 101', password: 'abcd', code: '' }],
    });
    expect(await validate(invalidItemDto)).not.toHaveLength(0);
  });

  it('UT-ACC007-06: giám thị tạo tài khoản trong ca thi kiểm tra phân công và ép vai trò STUDENT', async () => {
    const { service, examSessionTeacherService, roleService, tx } = createBulkAccountService();
    const teacher = { accountId: 'acc-gv01', roleName: 'TEACHER' } as any;

    const res = await service.createByLocal(
      teacher,
      { username: 'sv201', password: 'Sv@12345', roleName: 'ADMIN', code: '26A4041201' },
      'es-01'
    );

    expect(examSessionTeacherService.validateNotFinishedInvigilatorAssignment).toHaveBeenCalledWith('es-01', 'acc-gv01');
    expect(roleService.getRoleIdByNameOrThrow).toHaveBeenCalledWith('STUDENT');
    expect(tx.student.create).toHaveBeenCalledWith({ data: { accountId: 'acc-1', studentCode: '26A4041201' } });
    expect(res).not.toHaveProperty('password');
  });

  it('UT-ACC007-07: từ chối tạo tài khoản khi giám thị thiếu ca thi, sai phân công, ca FINISHED hoặc người tạo là STUDENT', async () => {
    const { service, examSessionTeacherService, prisma } = createBulkAccountService();
    const teacher = { accountId: 'acc-gv01', roleName: 'TEACHER' } as any;
    const dto = { username: 'sv201', password: 'Sv@12345', roleName: 'STUDENT', code: '26A4041201' };

    await expect(service.createByLocal(teacher, dto)).rejects.toThrow(
      new BadRequestException('Thiếu ca thi để giám thị tạo tài khoản')
    );

    examSessionTeacherService.validateNotFinishedInvigilatorAssignment.mockRejectedValueOnce(
      new ForbiddenException('Giám thị không thuộc ca thi này')
    );
    const unassigned = service.createByLocal(teacher, dto, 'es-01');
    await expect(unassigned).rejects.toThrow(ForbiddenException);
    await expect(unassigned).rejects.toMatchObject({ status: 403, message: 'Giám thị không thuộc ca thi này' });

    examSessionTeacherService.validateNotFinishedInvigilatorAssignment.mockRejectedValueOnce(
      new BadRequestException('Yêu cầu không hợp lệ hoặc không được phép truy cập')
    );
    await expect(service.createByLocal(teacher, dto, 'es-01')).rejects.toThrow(
      'Yêu cầu không hợp lệ hoặc không được phép truy cập'
    );

    const student = { accountId: 'acc-sv01', roleName: 'STUDENT' } as any;
    const denied = service.createByLocal(student, dto, 'es-01');
    await expect(denied).rejects.toThrow(ForbiddenException);
    await expect(denied).rejects.toMatchObject({ status: 403, message: 'Không có quyền tạo tài khoản' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
