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
describe('REG / 001 — Kiểm thử đơn vị', () => {
  it('UT-REG001-01: kiểm tra ca ở trạng thái NOT_STARTED và tạo danh sách đăng ký một lần', async () => {
    const { service, repo, session } = registrationService();
    const rows = [{ studentCode: 'SV001', fullName: 'Nguyen An', candidateNumber: '01', dateOfBirth: '2000-01-01' }, { studentCode: 'SV002', fullName: 'Tran Binh', candidateNumber: '02', dateOfBirth: '' }] as CreateExamRegistrationDto[];
    repo.createMany.mockResolvedValue({ count: 2 });
    await expect(service.createMany(sessionId, rows)).resolves.toEqual({ count: 2 });
    expect(session.ensureExamSessionValid).toHaveBeenCalledWith(sessionId, 'NOT_STARTED');
    expect(repo.createMany).toHaveBeenCalledWith(sessionId, rows);
  });

  it('UT-REG001-02: truyền lỗi khi ca thi không hợp lệ và không lưu đăng ký', async () => {
    const { service, repo, session } = registrationService();
    const failure = new BadRequestException('invalid session');
    session.ensureExamSessionValid.mockRejectedValue(failure);
    await expect(service.createMany(sessionId, [] as any)).rejects.toBe(failure);
    expect(repo.createMany).not.toHaveBeenCalled();
  });

  it('UT-REG001-03: ensureExamSessionValid từ chối ca không tồn tại hoặc sai trạng thái, chấp nhận trạng thái đúng', async () => {
    const { ExamSessionService } = await import('modules/exam-session/services/exam-session.service');
    const repo = { findStatusById: jest.fn() };
    const svc = Object.create(ExamSessionService.prototype) as InstanceType<typeof ExamSessionService>;
    Object.assign(svc, { examSessionRepo: repo });
    repo.findStatusById.mockResolvedValueOnce(null);
    await expect(svc.ensureExamSessionValid(sessionId, 'NOT_STARTED' as any)).rejects.toThrow(BadRequestException);
    repo.findStatusById.mockResolvedValueOnce('IN_PROGRESS');
    await expect(svc.ensureExamSessionValid(sessionId, 'NOT_STARTED' as any)).rejects.toThrow(BadRequestException);
    repo.findStatusById.mockResolvedValueOnce('NOT_STARTED');
    await expect(svc.ensureExamSessionValid(sessionId, 'NOT_STARTED' as any)).resolves.toBeUndefined();
  });

  it('UT-REG001-04: kiểm tra các trường bắt buộc và ngày theo định dạng ISO', async () => {
    const valid = { studentCode: 'SV001', fullName: 'Nguyen An', candidateNumber: '01', dateOfBirth: '2000-01-01' };
    expect(await validate(plainToInstance(CreateExamRegistrationDto, valid))).toHaveLength(0);
    expect(await validate(plainToInstance(CreateExamRegistrationDto, { ...valid, dateOfBirth: '01/01/2000' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(CreateExamRegistrationDto, { ...valid, studentCode: '' }))).not.toHaveLength(0);
  });

  it('UT-REG001-05: chuyển đăng ký hiện có sang trạng thái CANCELLED', async () => {
    const { service, repo } = registrationService();
    repo.findByStudentCodeAndExamSessionId.mockResolvedValue({ studentCode });
    repo.updateByStudentCodeAndExamSessionId.mockResolvedValue({ status: 'CANCELLED' });
    await expect(service.softDeleteStudent(sessionId, studentCode)).resolves.toEqual({ status: 'CANCELLED' });
    expect(repo.updateByStudentCodeAndExamSessionId).toHaveBeenCalledWith(sessionId, studentCode, { status: 'CANCELLED' });
  });

  it('UT-REG001-06: từ chối hủy đăng ký sau khi thí sinh đã bắt đầu làm bài', async () => {
    const { service, repo } = registrationService();
    repo.findByStudentCodeAndExamSessionId.mockResolvedValue({ studentCode, status: 'REGISTERED', examAttempt: { status: 'IN_PROGRESS' } });
    await expect(service.softDeleteStudent(sessionId, studentCode)).rejects.toThrow(BadRequestException);
    expect(repo.updateByStudentCodeAndExamSessionId).not.toHaveBeenCalled();
  });

  it('UT-REG001-07: kiểm tra dữ liệu DTO đăng ký trước khi tạo hàng loạt', async () => {
    const good = { studentCode: 'SV001', fullName: 'Nguyen An', candidateNumber: '01', dateOfBirth: '2000-01-01' };
    expect(await validate(plainToInstance(CreateExamRegistrationDto, good))).toHaveLength(0);
    expect(await validate(plainToInstance(CreateExamRegistrationDto, { ...good, dateOfBirth: '' }))).not.toHaveLength(0);
  });
});
