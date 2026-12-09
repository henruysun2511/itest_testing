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

function teacherService() {
  const repo = {
    findExamSessionById: jest.fn(),
    findByExamSessionIdAndTeacherIds: jest.fn(),
    findActiveAssignmentsWithSchedule: jest.fn().mockResolvedValue([]),
    findAssignmentWithSessionStatus: jest.fn(),
    createMany: jest.fn(),
    findInvigilatorAssignment: jest.fn(),
    findExamSessionStatusById: jest.fn(),
    findByExamSessionId: jest.fn(),
    deleteById: jest.fn(),
  };
  const teacher = { findTeacherIdByAccountId: jest.fn() };
  return { service: new ExamSessionTeacherService(repo as any, teacher as any), repo, teacher };
}

describe('REG / 003 — Kiểm thử đơn vị', () => {
  it('UT-REG003-01: từ chối DTO phân công rỗng hoặc chứa mã không phải UUID', async () => {
    const { CreateExamSessionTeacherDto } = await import('modules/exam-session-teacher/dtos/create-exam-session-teacher.dto');
    const invalid = await validate(plainToInstance(CreateExamSessionTeacherDto, { examSessionId: 'bad', teacherIds: [] }));
    expect(invalid.map((e) => e.property)).toEqual(expect.arrayContaining(['examSessionId', 'teacherIds']));
    const valid = await validate(plainToInstance(CreateExamSessionTeacherDto, { examSessionId: '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e01', teacherIds: ['9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d'] }));
    expect(valid).toHaveLength(0);
  });

  it('UT-REG003-02: loại mã giám thị trùng và trả về số phân công đã tạo', async () => {
    const { service, repo } = teacherService();
    repo.findExamSessionById.mockResolvedValue({ date: new Date('2026-12-20'), duration: 60 });
    repo.findByExamSessionIdAndTeacherIds.mockResolvedValue([]);
    repo.createMany.mockResolvedValue({ count: 2 });
    const ids = ['t1', 't1', 't2'];
    await expect(service.create({ examSessionId: sessionId, teacherIds: ids } as any)).resolves.toEqual({ count: 2, examSessionId: sessionId, teacherIds: ['t1', 't2'] });
    expect(repo.createMany).toHaveBeenCalledWith([{ examSessionId: sessionId, teacherId: 't1' }, { examSessionId: sessionId, teacherId: 't2' }]);
  });

  it('UT-REG003-03: từ chối phân công đã tồn tại và không tạo bản ghi mới', async () => {
    const { service, repo } = teacherService(); repo.findExamSessionById.mockResolvedValue({ date: new Date() }); repo.findByExamSessionIdAndTeacherIds.mockResolvedValue([{ teacherId: 't1' }]);
    await expect(service.create({ examSessionId: sessionId, teacherIds: ['t1'] } as any)).rejects.toThrow(BadRequestException);
    expect(repo.createMany).not.toHaveBeenCalled();
  });

  it('UT-REG003-04: từ chối giám thị bị trùng lịch và không tạo phân công', async () => {
    const { service, repo } = teacherService(); const start = new Date('2026-12-20T07:00:00Z');
    repo.findExamSessionById.mockResolvedValue({ date: start, duration: 90 }); repo.findByExamSessionIdAndTeacherIds.mockResolvedValue([]);
    // Ca khác của giám thị bắt đầu 60 phút sau, khoảng thời gian giao nhau → trùng lịch
    repo.findActiveAssignmentsWithSchedule.mockResolvedValue([{ examSession: { examSessionCode: 'CT-2', date: new Date(start.getTime() + 3600000), duration: 90 } }]);
    await expect(service.create({ examSessionId: sessionId, teacherIds: ['t1'] } as any)).rejects.toThrow(BadRequestException);
    expect(repo.createMany).not.toHaveBeenCalled();
  });

  it('UT-REG003-05: từ chối ca thi hoặc giám thị không hợp lệ trước khi tạo phân công', async () => {
    const { service, repo } = teacherService();
    repo.findExamSessionById.mockResolvedValue(null);
    repo.findByExamSessionIdAndTeacherIds.mockResolvedValue([]);
    repo.createMany.mockRejectedValue(Object.assign(new Error('foreign key'), { code: 'P2003' }));
    await expect(service.create({ examSessionId: sessionId, teacherIds: ['missing-teacher'] } as any)).rejects.toThrow();
    expect(repo.createMany).not.toHaveBeenCalled();
  });

  it('UT-REG003-06: phân biệt ca không tồn tại, sai trạng thái, người dùng không phải giám thị và giám thị chưa được phân công', async () => {
    const { service, repo, teacher } = teacherService(); repo.findInvigilatorAssignment.mockResolvedValue({});
    await expect(service.validateInvigilatorAssignment(sessionId, 'acc')).resolves.toBeUndefined();
    repo.findInvigilatorAssignment.mockResolvedValue(null); repo.findExamSessionStatusById.mockResolvedValue(null); teacher.findTeacherIdByAccountId.mockResolvedValue(null);
    await expect(service.validateInvigilatorAssignment(sessionId, 'acc')).rejects.toThrow(NotFoundException);
    repo.findExamSessionStatusById.mockResolvedValue({ status: 'FINISHED' });
    await expect(service.validateNotFinishedInvigilatorAssignment(sessionId, 'acc')).rejects.toThrow(BadRequestException);
    repo.findExamSessionStatusById.mockResolvedValue({ status: 'IN_PROGRESS' });
    await expect(service.validateInvigilatorAssignment(sessionId, 'acc')).rejects.toThrow(BadRequestException);
    teacher.findTeacherIdByAccountId.mockResolvedValue('teacher-id');
    await expect(service.validateInvigilatorAssignment(sessionId, 'acc')).rejects.toThrow(BadRequestException);
  });

  it('UT-REG003-07: yêu cầu ca thi tồn tại trước khi lấy danh sách phân công', async () => {
    const { service, repo } = teacherService(); repo.findExamSessionById.mockResolvedValue(null);
    await expect(service.findByExamSessionId(sessionId)).rejects.toThrow(NotFoundException);
    repo.findExamSessionById.mockResolvedValue({}); repo.findByExamSessionId.mockResolvedValue([{ teacherId: 't1', fullName: 'Teacher' }]);
    await expect(service.findByExamSessionId(sessionId)).resolves.toHaveLength(1);
  });

  it('UT-REG003-08: xóa phân công theo quy tắc nghiệp vụ', async () => {
    const { service, repo } = teacherService();
    repo.deleteById.mockResolvedValue({ examSessionTeacherId: 'a1' });
    // Chỉ gỡ được khi ca chưa bắt đầu; ca đã bắt đầu/kết thúc bị từ chối; phân công không tồn tại → 404
    repo.findAssignmentWithSessionStatus.mockResolvedValue({ examSessionTeacherId: 'a1', examSession: { status: 'NOT_STARTED' } });
    await expect(service.deleteById('a1')).resolves.toEqual({ examSessionTeacherId: 'a1' });
    expect(repo.deleteById).toHaveBeenCalledWith('a1');
    for (const status of ['IN_PROGRESS', 'PAUSE', 'FINISHED']) {
      repo.findAssignmentWithSessionStatus.mockResolvedValue({ examSessionTeacherId: 'a1', examSession: { status } });
      await expect(service.deleteById('a1')).rejects.toThrow(BadRequestException);
    }
    repo.findAssignmentWithSessionStatus.mockResolvedValue(null);
    await expect(service.deleteById('a1')).rejects.toThrow(NotFoundException);
    expect(repo.deleteById).toHaveBeenCalledTimes(1);
  });
});
