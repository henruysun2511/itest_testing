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

  it('UT-REG004-04: cấp và thu hồi quyền hàng loạt cho toàn bộ ca thi', async () => {
    const { service, repo } = registrationService();
    await service.setExamAccessState(sessionId, true);
    await service.setExamAccessState(sessionId, false);
    expect(repo.updateByExamSessionId).toHaveBeenNthCalledWith(1, sessionId, { isAccessGranted: true });
    expect(repo.updateByExamSessionId).toHaveBeenNthCalledWith(2, sessionId, { isAccessGranted: false });
  });
});
