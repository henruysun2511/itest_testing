import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExamAttemptBySessionSearchDto } from 'modules/exam-attempt/dtos/exam-attempt-by-session-search.dto';
import { ExamAttemptRepository } from 'modules/exam-attempt/repositories/exam-attempt.repository';
import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';
import { createExamAttemptService } from '../att/att.helper';

const examSessionId = '8bf5c802-738d-4af5-91a8-9395678ef791';
const errorsOf = async (plain: object) => validate(plainToInstance(ExamAttemptBySessionSearchDto, plain));
const constraintsOf = async (plain: object, prop: string) => (await errorsOf(plain)).find((e) => e.property === prop)?.constraints;

describe('MON001 - Unit Tests (FR-MON-001: Theo dõi danh sách lượt làm bài)', () => {
  beforeEach(() => jest.spyOn(console, 'log').mockImplementation(() => undefined));
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-MON001-01: Bộ lọc status / fraudLevel chỉ nhận đúng giá trị enum', async () => {
    for (const status of ['IN_PROGRESS', 'PAUSE', 'COMPLETED', 'DISCONNECTED', 'TRANSFERRED']) {
      expect(await errorsOf({ status })).toHaveLength(0);
    }
    for (const fraudLevel of ['LOW', 'MEDIUM', 'HIGH']) {
      expect(await errorsOf({ fraudLevel })).toHaveLength(0);
    }
    for (const status of ['ABC', 'in_progress', '']) {
      expect(await constraintsOf({ status }, 'status')).toHaveProperty('isEnum');
    }
    for (const fraudLevel of ['CRITICAL', '']) {
      expect(await constraintsOf({ fraudLevel }, 'fraudLevel')).toHaveProperty('isEnum');
    }
    expect(await errorsOf({})).toHaveLength(0);
    expect(await errorsOf({ status: undefined, fraudLevel: undefined })).toHaveLength(0);
  });

  it('UT-MON001-02: Ràng buộc phân trang page / limit và thuộc tính skip', async () => {
    for (const page of [0, -1]) expect(await constraintsOf({ page }, 'page')).toHaveProperty('min');
    const pageA = await constraintsOf({ page: 'a' }, 'page');
    expect(pageA).toHaveProperty('isInt');
    expect(pageA).toHaveProperty('min');
    expect(await constraintsOf({ limit: 0 }, 'limit')).toHaveProperty('min');
    expect(await constraintsOf({ limit: 101 }, 'limit')).toHaveProperty('max');
    expect(await constraintsOf({ limit: 1.5 }, 'limit')).toHaveProperty('isInt');
    for (const plain of [{ page: 1 }, { limit: 1 }, { limit: 100 }]) expect(await errorsOf(plain)).toHaveLength(0);

    expect(plainToInstance(ExamAttemptBySessionSearchDto, { page: 2, limit: 10 }).skip).toBe(10);
    const defaults = plainToInstance(ExamAttemptBySessionSearchDto, {});
    expect({ page: defaults.page, limit: defaults.limit, skip: defaults.skip }).toEqual({ page: 1, limit: 20, skip: 0 }); // mặc định 20 theo NFR-PERF-001
  });

  it('UT-MON001-03: findManyByExamSessionId trả dữ liệu và meta phân trang đúng', async () => {
    const { service, examAttemptRepo } = createExamAttemptService();
    const rows = [
      { examAttemptId: 'a1', status: 'IN_PROGRESS', warningCount: 0, fraudLevel: null },
      { examAttemptId: 'a2', status: 'DISCONNECTED', warningCount: 2, fraudLevel: 'LOW' },
      { examAttemptId: 'a3', status: 'COMPLETED', warningCount: 5, fraudLevel: 'HIGH' },
    ];
    examAttemptRepo.findManyByExamSessionId.mockResolvedValue(rows);
    examAttemptRepo.countByExamSessionIdWithFilters.mockResolvedValue(23);
    const query = plainToInstance(ExamAttemptBySessionSearchDto, { page: 1, limit: 3 });

    const result = await service.findManyByExamSessionId(examSessionId, query);

    expect(examAttemptRepo.findManyByExamSessionId).toHaveBeenCalledTimes(1);
    expect(examAttemptRepo.findManyByExamSessionId).toHaveBeenCalledWith(examSessionId, query);
    expect(examAttemptRepo.countByExamSessionIdWithFilters).toHaveBeenCalledTimes(1);
    expect(examAttemptRepo.countByExamSessionIdWithFilters).toHaveBeenCalledWith(examSessionId, query);
    expect(result.data).toEqual(rows);
    expect(result.meta).toEqual({ total: 23, page: 1, limit: 3, totalPages: 8, hasNextPage: true, hasPrevPage: false });
  });

  it('UT-MON001-04: countByExamSessionIdWithFilters dựng điều kiện where theo bộ lọc', async () => {
    const prisma = { examAttempt: { count: jest.fn().mockResolvedValue(0) } };
    const repo = new ExamAttemptRepository(prisma as any);
    const cases: Array<[object, object]> = [
      [{}, { examSessionId }],
      [{ status: 'DISCONNECTED' }, { examSessionId, status: 'DISCONNECTED' }],
      [{ fraudLevel: 'HIGH' }, { examSessionId, fraudLevel: 'HIGH' }],
      [{ status: 'IN_PROGRESS', fraudLevel: 'LOW' }, { examSessionId, status: 'IN_PROGRESS', fraudLevel: 'LOW' }],
    ];
    for (const [query, where] of cases) {
      prisma.examAttempt.count.mockClear();
      await repo.countByExamSessionIdWithFilters(examSessionId, query as any);
      expect(prisma.examAttempt.count).toHaveBeenCalledWith({ where });
    }
  });

  it('UT-MON001-05: SSE chỉ gửi sự kiện vi phạm đến đúng ca thi; hủy đăng ký giảm subscriber', () => {
    const sse = new ExamSessionSseService();
    const received: any[] = [];
    const subscription = sse.subscribeToSession('A').subscribe((e) => received.push(e));

    try {
      sse.notifyViolation('A', { studentId: 'stu-1', studentCode: 'SV20260001', violationType: 'TAB_SWITCHING' });
      sse.notifyAttemptPaused('B', { status: 'PAUSE', updatedAttempts: [] });
      expect(() => sse.emitEvent({ examSessionId: 'C', type: 'STUDENT_JOINED', data: {}, timestamp: new Date() } as any)).not.toThrow();

      expect(received).toHaveLength(1);
      expect(received[0]).toMatchObject({ examSessionId: 'A', type: 'STUDENT_VIOLATION', timestamp: expect.any(Date) });

      const before = sse.getStats().totalSubscribers;
      subscription.unsubscribe();
      const after = sse.getStats();
      expect(after.totalSubscribers).toBe(before - 1);
      expect(after.activeSessions).toBe(1); // ghi nhận: ca A không bị xóa khỏi Map (rò rỉ bộ nhớ nhẹ)
    } finally {
      subscription.unsubscribe();
      sse.closeSession('A');
    }
  });
  it('UT-MON001-SSE: private stream receives only own attempt and handling details', () => {
    const sse = new ExamSessionSseService();
    const a: any[] = [], b: any[] = [], teacher: any[] = [];
    const subs = [
      sse.subscribeStudent('A', 'student-a').subscribe(e => a.push(e)),
      sse.subscribeStudent('A', 'student-b').subscribe(e => b.push(e)),
      sse.subscribeToSession('A').subscribe(e => teacher.push(e)),
    ];
    try {
      sse.notifyAttemptPaused('A', { status: 'PAUSE', updatedAttempts: [
        { studentId: 'student-a', consumedTime: 1200 },
        { studentId: 'student-b', consumedTime: 900 },
      ] });
      sse.notifySessionHandlingEvent('A', 'student-a', 'WARNING', { reason: 'Vi phạm quy chế', examAttemptId: 'attempt-a' });
      sse.notifySessionStatusChanged('A', 'IN_PROGRESS');
      expect(a.map(e => e.type)).toEqual(['ATTEMPT_PAUSED', 'WARNING', 'SESSION_STATUS_CHANGED']);
      expect(a[0].data.updatedAttempts).toEqual([{ studentId: 'student-a', consumedTime: 1200 }]);
      expect(a[1].data).toEqual({ studentId: 'student-a', reason: 'Vi phạm quy chế', examAttemptId: 'attempt-a' });
      expect(b.map(e => e.type)).toEqual(['ATTEMPT_PAUSED', 'SESSION_STATUS_CHANGED']);
      expect(b[0].data.updatedAttempts).toEqual([{ studentId: 'student-b', consumedTime: 900 }]);
      expect(teacher.map(e => e.type)).toEqual(['ATTEMPT_PAUSED', 'SESSION_STATUS_CHANGED']);
    } finally { subs.forEach(sub => sub.unsubscribe()); }
  });
});
