import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ExamSessionRepository } from 'modules/exam-session/repositories/exam-session.repository';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ExamSessionSearchDto } from 'modules/exam-session/dtos/exam-session-search.dto';
import { PaginationDto } from 'shared/base';

const harness = () => {
  const repo: any = { findMany: jest.fn(), count: jest.fn(), findManyByStudentCode: jest.fn(), countByStudentCode: jest.fn(), findManyByTeacherId: jest.fn(), countByTeacherId: jest.fn(), findDetailSummaryById: jest.fn(), findManyCompact: jest.fn(), countCompact: jest.fn() };
  const student: any = { getStudentCodeByStudentId: jest.fn() };
  const teacher: any = { getIdByAccountId: jest.fn() };
  const logger: any = { setContext: jest.fn() };
  const service = new ExamSessionService(repo, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, student, teacher, logger);
  return { service, repo, student, teacher };
};

describe('SES002 - tra cứu ca thi', () => {
  const query: any = { page: 2, limit: 10, skip: 10, sortBy: 'date', sortOrder: 'desc' };
  it('UT-SES002-01: trả phân trang từ danh sách và count', async () => {
    const { service, repo } = harness(); repo.findMany.mockResolvedValue(Array(10).fill({})); repo.count.mockResolvedValue(25);
    const result = await service.findAll(query);
    expect(result.meta).toMatchObject({ total: 25, page: 2, limit: 10, totalPages: 3, hasNextPage: true, hasPrevPage: true });
    expect(repo.findMany).toHaveBeenCalledWith(query); expect(repo.count).toHaveBeenCalledWith(query);
  });
  it('UT-SES002-02: repository dựng điều kiện lọc UTC, search, status và sort', async () => {
    const db: any = { examSession: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn() } };
    const repo = new ExamSessionRepository(db);
    await repo.findMany({ ...query, search: 'ktpm', status: 'NOT_STARTED', date: '2026-12-20' } as any);
    const args = db.examSession.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ examSessionCode: { contains: 'ktpm', mode: 'insensitive' }, status: 'NOT_STARTED' });
    expect(args.where.date.gte.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(args.where.date.lte.toISOString()).toBe('2026-12-20T23:59:59.999Z');
    expect(args.orderBy).toEqual({ date: 'desc' }); expect(args.take).toBe(10); expect(args.skip).toBe(10);
  });
  it('UT-SES002-03: validate ranh giới phân trang, ngày, trạng thái, sort và whitelist', async () => {
    const valid = { page: 1, limit: 100, date: '2026-12-20', status: 'IN_PROGRESS', sortOrder: 'asc', sortBy: 'date' };
    expect(await validate(plainToInstance(ExamSessionSearchDto, valid))).toHaveLength(0);
    for (const [key, value] of [['page', 0], ['limit', 0], ['limit', 101], ['limit', 'abc'], ['date', '20/12/2026'], ['status', 'ABC'], ['sortOrder', 'up'], ['sortBy', 'room']] as const) {
      const dto = plainToInstance(ExamSessionSearchDto, { ...valid, [key]: value });
      expect(await validate(dto)).not.toHaveLength(0);
    }
    // Search by session code is supported by FR-SES-002; unknown fields must still be rejected.
    const options = { whitelist: true, forbidNonWhitelisted: true };
    expect(await validate(plainToInstance(ExamSessionSearchDto, { ...valid, examSessionCode: 'KTPM' }), options)).toHaveLength(0);
    expect(await validate(plainToInstance(ExamSessionSearchDto, { ...valid, examSessionCode: 42 }), options)).not.toHaveLength(0);
    expect(await validate(plainToInstance(ExamSessionSearchDto, { ...valid, unexpectedField: 'KTPM' }), options)).not.toHaveLength(0);
    expect(await validate(plainToInstance(PaginationDto, { page: 1, limit: 1 }))).toHaveLength(0);
  });
  it('UT-SES002-04: tra cứu theo sinh viên và từ chối khi thiếu studentCode', async () => {
    const { service, repo, student } = harness(); student.getStudentCodeByStudentId.mockResolvedValue('2151012345'); repo.findManyByStudentCode.mockResolvedValue([{}, {}]); repo.countByStudentCode.mockResolvedValue(2);
    const result = await service.findMySessions({ roleName: 'STUDENT', numberCode: 'stu-uuid-01' }, query);
    expect(repo.findManyByStudentCode).toHaveBeenCalledWith('2151012345', 'stu-uuid-01', query); expect(result?.meta.total).toBe(2);
    student.getStudentCodeByStudentId.mockResolvedValue(null);
    await expect(service.findMySessions({ roleName: 'STUDENT', numberCode: 'stu-uuid-01' }, query)).rejects.toThrow();
  });
  it('UT-SES002-05: kiểm tra định danh phiên đăng nhập và bỏ qua role không hỗ trợ', async () => {
    const { service, repo } = harness();
    await expect(service.findMySessions({ roleName: 'ADMIN', numberCode: '' }, query)).rejects.toThrow();
    expect(await service.findMySessions({ roleName: 'ADMIN', numberCode: 'x' }, query)).toBeUndefined(); expect(repo.findMany).not.toHaveBeenCalled();
  });
  it('UT-SES002-06: giảng viên được tra cứu theo mã giảng viên và học phần', async () => {
    const { service, repo } = harness(); repo.findManyByTeacherId.mockResolvedValue([]); repo.countByTeacherId.mockResolvedValue(0);
    await service.findMySessions({ roleName: 'TEACHER', numberCode: 'teacher-1' }, query);
    expect(repo.findManyByTeacherId).toHaveBeenCalledWith('teacher-1', query);
  });
  it('UT-SES002-07: trả tóm tắt ca thi, từ chối khi không tồn tại', async () => {
    const { service, repo } = harness();
    repo.findDetailSummaryById.mockResolvedValue({ examSessionCode: 'S1', date: new Date(), room: 'A1', duration: 60, status: 'IN_PROGRESS', isLocked: false, isCameraRequired: false, examSessionTeachers: [{ teacher: { account: { profile: { fullName: 'Teacher' } } } }] });
    expect((await service.findDetailSummaryById('id')).teacherNames).toEqual(['Teacher']);
    repo.findDetailSummaryById.mockResolvedValue(null); await expect(service.findDetailSummaryById('missing')).rejects.toThrow();
  });
  it('UT-SES002-08: danh sách rút gọn chỉ trả ID và mã theo thứ tự repository', async () => {
    const { service, repo } = harness(); repo.findManyCompact.mockResolvedValue([{ examSessionId: '1', examSessionCode: 'A' }]); repo.countCompact.mockResolvedValue(1);
    const result = await service.searchCompact(query); expect(result.data).toEqual([{ examSessionId: '1', examSessionCode: 'A' }]);
  });
});
