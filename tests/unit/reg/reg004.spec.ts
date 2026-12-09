import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExamRegistrationService } from 'modules/exam-registration/services/exam-registration.service';
import { ExamSessionTeacherService } from 'modules/exam-session-teacher/services/exam-session-teacher.service';
import { CreateExamRegistrationDto } from 'modules/exam-registration/dtos/create-exam-registration.dto';
import { AccessStateDto, StudentAccessStateDto } from 'modules/exam-registration/dtos/access-state.dto';

const sessionId = 'session-1';
const studentCode = 'SV001';

function registrationService() {
  const repo = {
    createMany: jest.fn(), findByStudentCodeAndExamSessionId: jest.fn(),
    updateByStudentCodeAndExamSessionId: jest.fn(), updateByExamSessionId: jest.fn(),
    findManyWithSearch: jest.fn(), countWithSearch: jest.fn(),
  };
  const session = { ensureExamSessionValid: jest.fn() };
  const students = { getExistingStudentCodes: jest.fn() };
  return { service: new ExamRegistrationService(repo as any, session as any, students as any), repo, session, students };
}
describe('REG / 004 — Kiểm thử đơn vị', () => {
  it('UT-REG004-01: chuyển chuỗi true/false đã cắt khoảng trắng thành boolean và từ chối giá trị sai', async () => {
    for (const value of [' true ', 'FALSE']) expect(await validate(plainToInstance(AccessStateDto, { isAccessGranted: value }))).toHaveLength(0);
    for (const value of ['yes', 1, null, undefined]) expect(await validate(plainToInstance(AccessStateDto, { isAccessGranted: value }))).not.toHaveLength(0);
  });

  it('UT-REG004-02: cắt khoảng trắng và kiểm tra mã sinh viên', async () => {
    const dto = plainToInstance(StudentAccessStateDto, { studentCode: ' SV001 ', isAccessGranted: true });
    expect(dto.studentCode).toBe('SV001');
    expect(await validate(dto)).toHaveLength(0);
    expect(await validate(plainToInstance(StudentAccessStateDto, { studentCode: '' }))).not.toHaveLength(0);
  });

  it('UT-REG004-03: cấp và thu hồi quyền truy cập cá nhân với đúng giá trị boolean', async () => {
    const { service, repo } = registrationService();
    repo.updateByStudentCodeAndExamSessionId.mockResolvedValue({});
    await service.setStudentExamAccessState(sessionId, studentCode, true);
    await service.setStudentExamAccessState(sessionId, studentCode, false);
    expect(repo.updateByStudentCodeAndExamSessionId).toHaveBeenNthCalledWith(1, sessionId, studentCode, { isAccessGranted: true });
    expect(repo.updateByStudentCodeAndExamSessionId).toHaveBeenNthCalledWith(2, sessionId, studentCode, { isAccessGranted: false });
  });

  it('UT-REG004-04: cấp và thu hồi quyền hàng loạt cho thí sinh REGISTERED', async () => {
    const { service, repo } = registrationService();
    await service.setExamAccessState(sessionId, true);
    await service.setExamAccessState(sessionId, false);
    expect(repo.updateByExamSessionId).toHaveBeenNthCalledWith(1, sessionId, { isAccessGranted: true }, 'REGISTERED');
    expect(repo.updateByExamSessionId).toHaveBeenNthCalledWith(2, sessionId, { isAccessGranted: false }, 'REGISTERED');
  });

  it('UT-REG004-05: từ chối đăng ký bị khóa, hủy hoặc ca PAUSE', async () => {
    const { ExamSessionService } = await import('modules/exam-session/services/exam-session.service');
    const { SAFE_MESSAGES } = await import('common/constants');
    const create = jest.fn();
    const findDetailWithStudent = jest.fn();
    const svc = Object.assign(Object.create(ExamSessionService.prototype), {
      studentService: { getStudentCodeByStudentId: jest.fn().mockResolvedValue('SV001') },
      examSessionRepo: { findDetailWithStudent }, examAttemptService: { create },
      redisService: { setIfAbsent: jest.fn().mockResolvedValue(true), delete: jest.fn() },
    });
    const context = { accountId: 'a1', numberCode: 'u1', ip: '10.0.0.15' };
    for (const status of ['REGISTERED', 'BLOCKED', 'BANNED', 'CANCELLED']) {
      findDetailWithStudent.mockResolvedValue({ status: 'IN_PROGRESS', examRegistrations: [{ studentCode: 'SV001', status, isAccessGranted: status !== 'REGISTERED' }] });
      const err = status === 'REGISTERED' ? new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED) : new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
      await expect(svc.joinExamSession('S1', context)).rejects.toThrow(err);
    }
    findDetailWithStudent.mockResolvedValue({ status: 'PAUSE' });
    await expect(svc.joinExamSession('S1', context)).rejects.toThrow(new NotFoundException(SAFE_MESSAGES.ACCESS_DENIED));
    expect(create).not.toHaveBeenCalled();
  });

  it('UT-REG004-06: kiểm tra ca đang diễn ra và đăng ký hợp lệ', async () => {
    const { ExamSessionService } = await import('modules/exam-session/services/exam-session.service');
    const findStatusById = jest.fn(), findByStudentCodeAndExamSessionId = jest.fn();
    const svc = Object.assign(Object.create(ExamSessionService.prototype), {
      examSessionRepo: { findStatusById }, examRegistrationservice: { findByStudentCodeAndExamSessionId },
    });
    await expect(svc.checkInProgressSessionAndStudentRegistration('', 'SV001')).rejects.toThrow('Mã ca thi không được để trống');
    await expect(svc.checkInProgressSessionAndStudentRegistration('S1', '')).rejects.toThrow('Mã sinh viên không được để trống');
    for (const [session, registration, expected] of [['IN_PROGRESS','REGISTERED',true],['IN_PROGRESS','CANCELLED',false],['NOT_STARTED','REGISTERED',false]]) {
      findStatusById.mockResolvedValue(session);
      findByStudentCodeAndExamSessionId.mockResolvedValue({ status: registration });
      await expect(svc.checkInProgressSessionAndStudentRegistration('S1','SV001')).resolves.toEqual({
        isExamSessionInProgress: session === 'IN_PROGRESS', isStudentInRegistrationList: registration === 'REGISTERED', isValid: expected,
      });
    }
  });

  it('UT-REG004-07: quyền truy cập không vượt qua trạng thái ca hoặc đăng ký', async () => {
    const { ExamSessionService } = await import('modules/exam-session/services/exam-session.service');
    const create = jest.fn(), emitEvent = jest.fn(), findDetailWithStudent = jest.fn();
    const svc = Object.assign(Object.create(ExamSessionService.prototype), {
      studentService: { getStudentCodeByStudentId: jest.fn().mockResolvedValue('SV001') },
      examSessionRepo: { findDetailWithStudent }, examAttemptService: { create },
      redisService: { setIfAbsent: jest.fn().mockResolvedValue(true), delete: jest.fn() }, sseService: { emitEvent },
    });
    for (const [session, registration] of [['FINISHED','REGISTERED'],['IN_PROGRESS','CANCELLED']]) {
      findDetailWithStudent.mockResolvedValue({ status: session, examRegistrations: [{ studentCode: 'SV001', status: registration, isAccessGranted: true }] });
      await expect(svc.joinExamSession('S1',{accountId:'a1',numberCode:'u1',ip:'10.0.0.15'})).rejects.toThrow(NotFoundException);
    }
    expect(create).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });
});
