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
    // Kiểm tra mã đã đăng ký trước khi ghi cả danh sách
    findManyByExamSessionIdAndStudentCodes: jest.fn().mockResolvedValue([]),
  };
  const session = { ensureExamSessionValid: jest.fn() };
  const students = { getExistingStudentCodes: jest.fn() };
  return { service: new ExamRegistrationService(repo as any, session as any, students as any), repo, session, students };
}
describe('REG / 001 — Kiểm thử đơn vị', () => {
  it('UT-REG001-01: kiểm tra ca ở trạng thái NOT_STARTED và tạo danh sách đăng ký một lần', async () => {
    const { service, repo, session, students } = registrationService();
    const rows = [{ studentCode: 'SV001', fullName: 'Nguyen An', candidateNumber: '01', dateOfBirth: '2000-01-01' }, { studentCode: 'SV002', fullName: 'Tran Binh', candidateNumber: '02', dateOfBirth: '' }] as CreateExamRegistrationDto[];
    students.getExistingStudentCodes.mockResolvedValue([{ studentCode: 'SV001' }, { studentCode: 'SV002' }]);
    repo.createMany.mockResolvedValue({ count: 2 });
    await expect(service.createMany(sessionId, rows)).resolves.toEqual({ count: 2 });
    expect(session.ensureExamSessionValid).toHaveBeenCalledWith(sessionId, 'NOT_STARTED');
    expect(repo.createMany).toHaveBeenCalledWith(sessionId, rows);
  });

  it('UT-REG001-02: truyền lỗi khi ca thi không hợp lệ và không lưu đăng ký', async () => {
    const { service, repo, session } = registrationService();
    for (const message of ['Trạng thái ca thi không hợp lệ', 'Ca thi không tồn tại']) {
      const failure = new BadRequestException(message);
      session.ensureExamSessionValid.mockRejectedValue(failure);
      await expect(service.createMany(sessionId, [] as any)).rejects.toBe(failure);
    }
    expect(repo.createMany).not.toHaveBeenCalled();
  });

  it('UT-REG001-03: ensureExamSessionValid từ chối ca không tồn tại hoặc sai trạng thái, chấp nhận trạng thái đúng', async () => {
    const { ExamSessionService } = await import('modules/exam-session/services/exam-session.service');
    const repo = { findStatusById: jest.fn() };
    const svc = Object.create(ExamSessionService.prototype) as InstanceType<typeof ExamSessionService>;
    Object.assign(svc, { examSessionRepo: repo });
    repo.findStatusById.mockResolvedValueOnce(null);
    await expect(svc.ensureExamSessionValid(sessionId, 'NOT_STARTED' as any)).rejects.toThrow(BadRequestException);
    for (const status of ['IN_PROGRESS', 'PAUSE', 'FINISHED']) {
      repo.findStatusById.mockResolvedValueOnce(status);
      await expect(svc.ensureExamSessionValid(sessionId, 'NOT_STARTED' as any)).rejects.toThrow('Trạng thái ca thi không hợp lệ');
    }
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
    repo.findByStudentCodeAndExamSessionId.mockResolvedValueOnce(null);
    await expect(service.softDeleteStudent(sessionId, studentCode)).rejects.toThrow(NotFoundException);
    expect(repo.updateByStudentCodeAndExamSessionId).not.toHaveBeenCalled();
    repo.findByStudentCodeAndExamSessionId.mockResolvedValue({ studentCode, status: 'REGISTERED' });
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

  it('UT-REG001-07: chuyển ngày sinh trước khi lưu và giữ mặc định DB', async () => {
    const { ExamRegistrationRepository } = await import('modules/exam-registration/repositories/exam-registration.repository');
    const createMany = jest.fn().mockResolvedValue({ count: 2 });
    const repository = new ExamRegistrationRepository({ examRegistration: { createMany } } as any);
    const data = [
      { studentCode: 'SV001', fullName: 'Nguyễn Văn A', dateOfBirth: '2004-01-25', candidateNumber: '25.01' },
      { studentCode: 'SV002', fullName: 'Trần Thị B', dateOfBirth: '', candidateNumber: '25.02' },
    ];
    await expect(repository.createMany('S1', data)).resolves.toEqual({ count: 2 });
    expect(createMany).toHaveBeenCalledTimes(1);
    expect(createMany).toHaveBeenCalledWith({ data: [
      { ...data[0], examSessionId: 'S1', dateOfBirth: new Date('2004-01-25') },
      { ...data[1], examSessionId: 'S1', dateOfBirth: null },
    ] });
  });
});
