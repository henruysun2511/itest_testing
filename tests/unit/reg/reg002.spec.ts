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
describe('REG / 002 — Kiểm thử đơn vị', () => {
  it('UT-REG002-01: ánh xạ mã sinh viên đã chuẩn hóa và trả về thông tin phân trang chính xác', async () => {
    const { service, repo, students } = registrationService();
    repo.findManyWithSearch.mockResolvedValue([
      { candidateNumber: '01', studentCode: ' SV001 ', fullName: 'Nguyen An', status: 'REGISTERED', isAccessGranted: true },
      { candidateNumber: '02', studentCode: 'SV002', fullName: 'Tran Binh', status: 'REGISTERED', isAccessGranted: false },
    ]);
    repo.countWithSearch.mockResolvedValue(2);
    students.getExistingStudentCodes.mockResolvedValue([{ studentCode: 'sv001', studentId: 'student-1' }]);
    const result = await service.findAll(sessionId, { page: 1, limit: 10 } as any);
    expect(result).toEqual({
      data: [
        { candidateNumber: '01', studentCode: ' SV001 ', fullName: 'Nguyen An', status: 'REGISTERED', isAccessGranted: true, studentId: 'student-1' },
        { candidateNumber: '02', studentCode: 'SV002', fullName: 'Tran Binh', status: 'REGISTERED', isAccessGranted: false, studentId: null },
      ], meta: { total: 2, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    expect(students.getExistingStudentCodes).toHaveBeenCalledWith([' SV001 ', 'SV002']);
  });

  it('UT-REG002-02: kiểm tra trạng thái và chuẩn hóa chiều sắp xếp', async () => {
    const { ExamRegistrationSearchDto } = await import('modules/exam-registration/dtos/exam-registration-search.dto');
    const dto = plainToInstance(ExamRegistrationSearchDto, { page: '2', limit: '5', sortOrder: '1', status: 'REGISTERED' });
    expect(dto.sortOrder).toBe('asc');
    expect(await validate(dto)).toHaveLength(0);
    expect(await validate(plainToInstance(ExamRegistrationSearchDto, { page: '0', limit: '0', status: 'UNKNOWN' }))).not.toHaveLength(0);
  });

  it('UT-REG002-03: tính tổng số trang và cờ điều hướng kể cả khi không có kết quả', async () => {
    const { paginate } = await import('shared/helpers/paginate.helper');
    expect(paginate(['a'], 100, { page: 2, limit: 10 } as any).meta).toEqual({ total: 100, page: 2, limit: 10, totalPages: 10, hasNextPage: true, hasPrevPage: true });
    expect(paginate([], 0, { page: 1, limit: 10 } as any).meta).toEqual({ total: 0, page: 1, limit: 10, totalPages: 0, hasNextPage: false, hasPrevPage: false });
  });
});
