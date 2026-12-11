jest.mock('shared/utils', () => ({
  __esModule: true,
  ...jest.requireActual('shared/utils'),
  hashPassword: jest.fn(),
  comparePassword: jest.fn(),
}));

import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AccountService } from 'modules/account/services/account.service';
import { ChangePasswordDto } from 'modules/account/dtos/change-password.dto';
import { UpdatePasswordDto } from 'modules/account/dtos/update-password.dto';
import { UpdatePasswordInExamSessionDto } from 'modules/account/dtos/update-password-in-exam-session.dto';
import { ExamSessionTeacherService } from 'modules/exam-session-teacher/services/exam-session-teacher.service';
import { comparePassword, hashPassword } from 'shared/utils';

function createPasswordAccountService() {
  const accountRepo = { findById: jest.fn(), update: jest.fn() };
  const studentService = { getIdByAccountId: jest.fn(), getStudentCodeByStudentId: jest.fn() };
  const examSessionTeacherService = { validateNotFinishedInvigilatorAssignment: jest.fn() };
  const examRegistrationService = { findRegisteredInExamSessionByStudentCode: jest.fn() };

  const service = new AccountService(
    accountRepo as any,
    {} as any,
    studentService as any,
    {} as any,
    examSessionTeacherService as any,
    examRegistrationService as any,
    {} as any
  );

  return { service, accountRepo, studentService, examSessionTeacherService, examRegistrationService };
}

describe('ACC / 006 — Kiểm thử đơn vị đổi mật khẩu & đặt mật khẩu', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-ACC006-01: changePassword đối chiếu mật khẩu cũ, băm mật khẩu mới và lưu giá trị băm mới', async () => {
    const { service, accountRepo } = createPasswordAccountService();
    (comparePassword as jest.Mock).mockResolvedValueOnce(true);
    (hashPassword as jest.Mock).mockResolvedValueOnce('$2b$10$new');
    accountRepo.findById.mockResolvedValueOnce({ accountId: 'acc-sv01', password: '$2b$10$old' });
    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-sv01' });

    await service.changePassword('acc-sv01', {
      oldPassword: 'Sv@12345',
      password: 'NewPass1',
      passwordConfirm: 'NewPass1',
    });

    expect(comparePassword).toHaveBeenCalledWith('Sv@12345', '$2b$10$old');
    expect(hashPassword).toHaveBeenCalledWith('NewPass1');
    expect(accountRepo.update).toHaveBeenCalledWith('acc-sv01', { password: '$2b$10$new' });
  });

  it('UT-ACC006-02: changePassword từ chối khi tài khoản không tồn tại, chưa có mật khẩu, sai mật khẩu cũ hoặc xác nhận không khớp', async () => {
    const { service, accountRepo } = createPasswordAccountService();

    accountRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.changePassword('acc-sv01', { oldPassword: 'x', password: 'NewPass1', passwordConfirm: 'NewPass1' })
    ).rejects.toThrow(new NotFoundException('Tài khoản không tồn tại'));

    accountRepo.findById.mockResolvedValueOnce({ accountId: 'acc-sv01', password: null });
    await expect(
      service.changePassword('acc-sv01', { oldPassword: 'x', password: 'NewPass1', passwordConfirm: 'NewPass1' })
    ).rejects.toThrow(new BadRequestException('Bạn chưa cập nhật mật khẩu'));

    (comparePassword as jest.Mock).mockResolvedValueOnce(false);
    accountRepo.findById.mockResolvedValueOnce({ accountId: 'acc-sv01', password: '$2b$10$old' });
    await expect(
      service.changePassword('acc-sv01', { oldPassword: 'wrong', password: 'NewPass1', passwordConfirm: 'NewPass1' })
    ).rejects.toThrow(new BadRequestException('Mật khẩu cũ không đúng'));

    (comparePassword as jest.Mock).mockResolvedValueOnce(true);
    accountRepo.findById.mockResolvedValueOnce({ accountId: 'acc-sv01', password: '$2b$10$old' });
    await expect(
      service.changePassword('acc-sv01', { oldPassword: 'ok', password: 'NewPass1', passwordConfirm: 'NewPass2' })
    ).rejects.toThrow(new BadRequestException('Mật khẩu xác nhận không khớp'));

    expect(accountRepo.update).not.toHaveBeenCalled();
  });

  it('UT-ACC006-03: kiểm tra ràng buộc độ dài, trim, bắt buộc và UUID trên các DTO mật khẩu', async () => {
    for (const invalidPass of ['abcd', '  abcd  ', 'a'.repeat(31), '']) {
      const dto = plainToInstance(UpdatePasswordDto, { password: invalidPass, passwordConfirm: invalidPass });
      expect(await validate(dto)).not.toHaveLength(0);
    }

    for (const validPass of ['abcde', 'a'.repeat(30)]) {
      const dto = plainToInstance(UpdatePasswordDto, { password: validPass, passwordConfirm: validPass });
      expect(await validate(dto)).toHaveLength(0);
    }

    expect(
      await validate(plainToInstance(ChangePasswordDto, { oldPassword: '', password: 'abcde', passwordConfirm: 'abcde' }))
    ).not.toHaveLength(0);
    expect(
      await validate(plainToInstance(ChangePasswordDto, { password: 'abcde', passwordConfirm: 'abcde' }))
    ).not.toHaveLength(0);

    expect(
      await validate(
        plainToInstance(UpdatePasswordInExamSessionDto, {
          studentAccountId: 'abc',
          password: 'abcde',
          passwordConfirm: 'abcde',
        })
      )
    ).not.toHaveLength(0);
    expect(
      await validate(
        plainToInstance(UpdatePasswordInExamSessionDto, {
          studentAccountId: '8f3adf6c-1c97-4f51-a909-91e1d6d7242a',
          password: 'abcde',
          passwordConfirm: 'abcde',
        })
      )
    ).toHaveLength(0);
  });

  it('UT-ACC006-04: updatePassword lưu mật khẩu đã băm khi khớp và từ chối khi không khớp', async () => {
    const { service, accountRepo } = createPasswordAccountService();
    (hashPassword as jest.Mock).mockResolvedValueOnce('$2b$10$gg');
    accountRepo.findById.mockResolvedValue({ accountId: 'acc-gg01', password: null });
    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-gg01' });

    await service.updatePassword('acc-gg01', { password: 'Gg@12345', passwordConfirm: 'Gg@12345' });
    expect(hashPassword).toHaveBeenCalledWith('Gg@12345');
    expect(accountRepo.update).toHaveBeenCalledWith('acc-gg01', { password: '$2b$10$gg' });

    accountRepo.update.mockClear();
    await expect(
      service.updatePassword('acc-gg01', { password: 'Gg@12345', passwordConfirm: 'Gg@99999' })
    ).rejects.toThrow(new BadRequestException('Mật khẩu không khớp'));
    expect(accountRepo.update).not.toHaveBeenCalled();
  });

  it('UT-ACC006-05: updatePassword từ chối nếu tài khoản đã có mật khẩu', async () => {
    const { service, accountRepo } = createPasswordAccountService();
    accountRepo.findById.mockResolvedValueOnce({ accountId: 'acc-sv01', password: '$2b$10$existing' });

    await expect(
      service.updatePassword('acc-sv01', { password: 'Hack@123', passwordConfirm: 'Hack@123' })
    ).rejects.toThrow(BadRequestException);
    expect(accountRepo.update).not.toHaveBeenCalled();
  });

  it('UT-ACC006-06: updatePasswrodInExamSession kiểm tra khớp mật khẩu, quyền giám thị và thí sinh thuộc ca thi', async () => {
    const { service, accountRepo, studentService, examSessionTeacherService, examRegistrationService } =
      createPasswordAccountService();

    await expect(
      service.updatePasswrodInExamSession('acc-gv01', 'es-01', 'acc-sv01', {
        password: 'Sv@99999',
        passwordConfirm: 'Other123',
      })
    ).rejects.toThrow(new BadRequestException('Mật khẩu không khớp'));

    examSessionTeacherService.validateNotFinishedInvigilatorAssignment.mockRejectedValueOnce(
      new ForbiddenException('Giám thị không thuộc ca thi này')
    );
    await expect(
      service.updatePasswrodInExamSession('acc-gv01', 'es-01', 'acc-sv01', {
        password: 'Sv@99999',
        passwordConfirm: 'Sv@99999',
      })
    ).rejects.toThrow('Giám thị không thuộc ca thi này');

    examSessionTeacherService.validateNotFinishedInvigilatorAssignment.mockResolvedValue(undefined);
    studentService.getIdByAccountId.mockResolvedValueOnce(null);
    await expect(
      service.updatePasswrodInExamSession('acc-gv01', 'es-01', 'acc-sv01', {
        password: 'Sv@99999',
        passwordConfirm: 'Sv@99999',
      })
    ).rejects.toThrow(new BadRequestException('Tài khoản không phải thí sinh thuộc ca thi này'));

    studentService.getIdByAccountId.mockResolvedValue('stu-01');
    studentService.getStudentCodeByStudentId.mockResolvedValueOnce(null);
    await expect(
      service.updatePasswrodInExamSession('acc-gv01', 'es-01', 'acc-sv01', {
        password: 'Sv@99999',
        passwordConfirm: 'Sv@99999',
      })
    ).rejects.toThrow(new BadRequestException('Tài khoản không phải thí sinh thuộc ca thi này'));

    studentService.getStudentCodeByStudentId.mockResolvedValue('26A4041675');
    examRegistrationService.findRegisteredInExamSessionByStudentCode.mockResolvedValueOnce(null);
    await expect(
      service.updatePasswrodInExamSession('acc-gv01', 'es-01', 'acc-sv01', {
        password: 'Sv@99999',
        passwordConfirm: 'Sv@99999',
      })
    ).rejects.toThrow(new BadRequestException('Tài khoản không phải thí sinh thuộc ca thi này'));
    expect(accountRepo.update).not.toHaveBeenCalled();

    (hashPassword as jest.Mock).mockResolvedValueOnce('$2b$10$newsv');
    examRegistrationService.findRegisteredInExamSessionByStudentCode.mockResolvedValueOnce({ studentCode: '26A4041675' });
    accountRepo.update.mockResolvedValueOnce({ accountId: 'acc-sv01' });

    await service.updatePasswrodInExamSession('acc-gv01', 'es-01', 'acc-sv01', {
      password: 'Sv@99999',
      passwordConfirm: 'Sv@99999',
    });
    expect(accountRepo.update).toHaveBeenCalledWith('acc-sv01', { password: '$2b$10$newsv' });
  });

  it('UT-ACC006-07: validateNotFinishedInvigilatorAssignment bao phủ 5 nhánh phân công và trạng thái ca thi', async () => {
    const repo = { findInvigilatorAssignment: jest.fn(), findExamSessionStatusById: jest.fn() };
    const teacherService = { findTeacherIdByAccountId: jest.fn() };
    const svc = new ExamSessionTeacherService(repo as any, teacherService as any);

    repo.findInvigilatorAssignment.mockResolvedValueOnce({ id: 'assign-1' });
    await expect(svc.validateNotFinishedInvigilatorAssignment('es-01', 'acc-x')).resolves.toBeUndefined();

    repo.findInvigilatorAssignment.mockResolvedValue(null);
    repo.findExamSessionStatusById.mockResolvedValueOnce(null);
    teacherService.findTeacherIdByAccountId.mockResolvedValueOnce(null);
    await expect(svc.validateNotFinishedInvigilatorAssignment('es-01', 'acc-x')).rejects.toThrow(
      new NotFoundException('Ca thi không tồn tại')
    );

    repo.findExamSessionStatusById.mockResolvedValueOnce({ status: 'FINISHED' });
    teacherService.findTeacherIdByAccountId.mockResolvedValueOnce('tea-1');
    await expect(svc.validateNotFinishedInvigilatorAssignment('es-01', 'acc-x')).rejects.toThrow(
      new BadRequestException('Yêu cầu không hợp lệ hoặc không được phép truy cập')
    );

    repo.findExamSessionStatusById.mockResolvedValueOnce({ status: 'IN_PROGRESS' });
    teacherService.findTeacherIdByAccountId.mockResolvedValueOnce(null);
    await expect(svc.validateNotFinishedInvigilatorAssignment('es-01', 'acc-x')).rejects.toThrow(
      new ForbiddenException('Người dùng không phải giám thị')
    );

    repo.findExamSessionStatusById.mockResolvedValueOnce({ status: 'IN_PROGRESS' });
    teacherService.findTeacherIdByAccountId.mockResolvedValueOnce('tea-1');
    await expect(svc.validateNotFinishedInvigilatorAssignment('es-01', 'acc-x')).rejects.toThrow(
      new ForbiddenException('Giám thị không thuộc ca thi này')
    );
  });
});
