import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import requestIp from 'request-ip';
import { SAFE_MESSAGES } from 'common/constants';
import { ReportFraudDto } from 'modules/exam-attempt/dtos/report-fraud.dto';
import { createExamAttemptService } from '../att/att.helper';

jest.mock('request-ip', () => ({ __esModule: true, default: { getClientIp: jest.fn() } }));

const ID = 'att-1';
const attempt = (overrides: Record<string, unknown> = {}) => ({
  examAttemptId: ID, studentId: 'stu-1', examSessionId: 'ses-1', status: 'IN_PROGRESS', warningCount: 0,
  student: { studentCode: 'SV001' }, ...overrides,
});

/** ExamAttemptService với findByIdWithStudent + tx giả lập theo mô tả Mock/Stub của sheet. */
function fraudService(warningCount = 0) {
  const ctx = createExamAttemptService();
  ctx.examAttemptRepo.findByIdWithStudent.mockResolvedValue(attempt({ warningCount }));
  ctx.tx.fraudDetail.create.mockResolvedValue({ fraudDetailId: 'fd-1', occurredAt: new Date('2026-03-14T01:30:00Z') });
  // Mô phỏng dòng exam_attempts và khóa dòng (SELECT ... FOR UPDATE): các transaction chạy lần lượt
  const row = { warning_count: warningCount };
  let chain: Promise<unknown> = Promise.resolve();
  ctx.prisma.$transaction.mockImplementation((cb: any) => {
    const run = chain.then(() => cb(ctx.tx));
    chain = run.catch(() => undefined);
    return run;
  });
  ctx.tx.$queryRaw.mockImplementation(async () => [{ ...row }]);
  ctx.tx.examAttempt.update.mockImplementation(async ({ data }: any) => {
    row.warning_count = data.warningCount;
    return { warningCount: data.warningCount, fraudLevel: data.fraudLevel };
  });
  return ctx;
}

describe('MON003 - Unit Tests (FR-MON-003: Ghi nhận hành vi vi phạm)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    (requestIp.getClientIp as jest.Mock).mockReset();
    jest.useRealTimers();
  });

  it('UT-MON003-01: Tăng warningCount và ánh xạ fraudLevel theo ngưỡng', async () => {
    const levels = [null, 'LOW', 'MEDIUM', 'MEDIUM', 'HIGH', 'HIGH'];
    for (const [n, fraudLevel] of levels.entries()) {
      const { service, tx } = fraudService(n);
      await service.reportFraud(ID, 'TAB_SWITCHING' as any);

      expect(tx.examAttempt.update).toHaveBeenCalledWith({ where: { examAttemptId: ID }, data: { warningCount: n + 1, fraudLevel } });
      const { data } = tx.examAttempt.update.mock.calls[0][0];
      expect(data).toHaveProperty('fraudLevel');
      expect(data).not.toHaveProperty('status');
    }
  });

  it('UT-MON003-02: Chỉ NETWORK_DISRUPTION chuyển lượt sang DISCONNECTED', async () => {
    for (const fraudType of ['NETWORK_DISRUPTION', 'IP_CHANGED', 'FACE_MISMATCH', 'WINDOW_BLUR']) {
      const { service, tx } = fraudService(0);
      await service.reportFraud(ID, fraudType as any);

      const expected = fraudType === 'NETWORK_DISRUPTION'
        ? { warningCount: 1, fraudLevel: null, status: 'DISCONNECTED' }
        : { warningCount: 1, fraudLevel: null };
      expect(tx.examAttempt.update.mock.calls[0][0].data).toEqual(expected);
    }
  });

  it('UT-MON003-03: Từ chối ghi vi phạm khi lượt không tồn tại hoặc không IN_PROGRESS', async () => {
    const cases: Array<[unknown, any]> = [
      [null, NotFoundException],
      [attempt({ status: 'COMPLETED' }), BadRequestException],
      [attempt({ status: 'PAUSE' }), BadRequestException],
      [attempt({ status: 'TRANSFERRED' }), BadRequestException],
      [attempt({ status: 'DISCONNECTED' }), BadRequestException],
    ];
    for (const [value, ErrorType] of cases) {
      const { service, examAttemptRepo, prisma, tx, sse } = createExamAttemptService();
      examAttemptRepo.findByIdWithStudent.mockResolvedValue(value);

      const err = await service.reportFraud(ID, 'TAB_SWITCHING' as any).catch((e) => e);
      expect(err).toBeInstanceOf(ErrorType);
      expect(err.message).toBe(SAFE_MESSAGES.ACCESS_DENIED);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(tx.fraudDetail.create).not.toHaveBeenCalled();
      expect(sse.notifyViolation).not.toHaveBeenCalled();
    }
  });

  it('UT-MON003-04: Lỗi SSE sau khi commit không làm hỏng kết quả ghi vi phạm', async () => {
    const { service, prisma, tx, sse, logger: log } = fraudService(0);
    const sseError = new Error('SSE subject closed');
    sse.notifyViolation.mockImplementation(() => { throw sseError; });

    const result = await service.reportFraud(ID, 'WINDOW_BLUR' as any);

    expect(result).toEqual({ fraudDetail: expect.objectContaining({ fraudDetailId: 'fd-1' }), examAttempt: expect.any(Object) });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.fraudDetail.create).toHaveBeenCalledTimes(1);
    expect(tx.examAttempt.update).toHaveBeenCalledTimes(1);
    expect(log.warn).toHaveBeenCalledWith('SSE notify failed for fraud event of student stu-1', sseError);
    expect(log.warn.mock.calls[0][1].message).toBe('SSE subject closed');
  });

  it('UT-MON003-05: Lỗi giao dịch được ném ra, không gửi thông báo vi phạm', async () => {
    const { service, tx, sse, logger: log } = fraudService(0);
    tx.examAttempt.update.mockRejectedValue(new Error('deadlock detected'));

    await expect(service.reportFraud(ID, 'TAB_SWITCHING' as any)).rejects.toThrow('deadlock detected');
    expect(tx.fraudDetail.create).toHaveBeenCalledTimes(1);
    expect(sse.notifyViolation).not.toHaveBeenCalled();
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('UT-MON003-06: Ràng buộc ReportFraudDto (whitelist + forbidNonWhitelisted)', async () => {
    const opts = { whitelist: true, forbidNonWhitelisted: true };
    const errorsOf = (plain: object) => validate(plainToInstance(ReportFraudDto, plain), opts);
    const fraudTypeErrors = async (plain: object) => (await errorsOf(plain)).find((e) => e.property === 'fraudType')?.constraints;

    for (const fraudType of ['FACE_MISMATCH', 'MULTIPLE_FACES_DETECTED', 'NO_FACE_DETECTED', 'TAB_SWITCHING', 'WINDOW_BLUR', 'IP_CHANGED', 'NETWORK_DISRUPTION']) {
      expect(await errorsOf({ fraudType })).toHaveLength(0);
    }
    for (const fraudType of ['COPY_PASTE', 'tab_switching']) {
      expect(await fraudTypeErrors({ fraudType })).toHaveProperty('isEnum');
    }
    for (const plain of [{ fraudType: '' }, { fraudType: null }, {}]) {
      const c = await fraudTypeErrors(plain);
      expect(c).toHaveProperty('isNotEmpty');
      expect(c).toHaveProperty('isEnum');
    }
    const extra = (await errorsOf({ fraudType: 'TAB_SWITCHING', occurredAt: '2026-03-14T01:30:00.000Z' })).find((e) => e.property === 'occurredAt');
    expect(extra).toBeUndefined(); // occurredAt is supported as an optional client timestamp
  });

  it('UT-MON003-07: Heartbeat xử lý IP thay đổi, cùng IP, khóa mới; đổi IP chỉ ghi 1 vi phạm', async () => {
    const KEY = `exam:presence:${ID}`;
    const ip = (v: string) => (requestIp.getClientIp as jest.Mock).mockReturnValue(v);

    // A: IP khác
    ip('10.0.0.9');
    let ctx = createExamAttemptService();
    let reportFraud = jest.spyOn(ctx.service, 'reportFraud').mockResolvedValue({} as any);
    ctx.redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    await ctx.service.heartbeat(ID, {} as any);
    expect(ctx.redisService.expire).toHaveBeenCalledWith(KEY, 10);
    expect(reportFraud).toHaveBeenCalledTimes(1);
    expect(reportFraud).toHaveBeenCalledWith(ID, 'IP_CHANGED');

    // B: cùng IP
    ip('10.0.0.5');
    ctx = createExamAttemptService();
    reportFraud = jest.spyOn(ctx.service, 'reportFraud').mockResolvedValue({} as any);
    ctx.redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    ctx.examAttemptRepo.findById.mockResolvedValue({ status: 'IN_PROGRESS' });
    await ctx.service.heartbeat(ID, {} as any);
    expect(ctx.redisService.expire).toHaveBeenCalledWith(KEY, 10);
    expect(ctx.examAttemptRepo.findById).toHaveBeenCalledWith(ID);
    expect(reportFraud).not.toHaveBeenCalled();
    expect(ctx.examAttemptRepo.update).not.toHaveBeenCalled();

    // C: chưa có khóa
    ctx = createExamAttemptService();
    ctx.redisService.get.mockResolvedValue(null);
    await ctx.service.heartbeat(ID, {} as any);
    expect(ctx.redisService.set).toHaveBeenCalledWith(KEY, '{"ip":"10.0.0.5"}', 10);

    // D: 2 nhịp liên tiếp từ IP mới, presence giữ IP cũ
    ip('10.0.0.9');
    ctx = createExamAttemptService();
    reportFraud = jest.spyOn(ctx.service, 'reportFraud').mockResolvedValue({} as any);
    ctx.redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    await ctx.service.heartbeat(ID, {} as any);
    await ctx.service.heartbeat(ID, {} as any);
    expect(reportFraud).toHaveBeenCalledTimes(1);
  });

  it('UT-MON003-08: Hai vi phạm đồng thời phải tăng warningCount nguyên tử (không mất cập nhật)', async () => {
    const { service, tx } = fraudService(1);

    await Promise.all([service.reportFraud(ID, 'TAB_SWITCHING' as any), service.reportFraud(ID, 'WINDOW_BLUR' as any)]);

    const values = tx.examAttempt.update.mock.calls.map(([arg]: any) => arg.data.warningCount);
    const atomic = values.every((v: any) => v && typeof v === 'object' && v.increment === 1);
    if (!atomic) {
      // không dùng increment → hai lần cập nhật phải ra hai giá trị khác nhau (2 và 3)
      expect(values.sort()).toEqual([2, 3]);
    }
  });

  it('UT-MON003-09: warningCount vượt ngưỡng chỉ giữ mức HIGH, không tự nộp bài / đình chỉ', async () => {
    for (const n of [5, 99]) {
      for (const fraudType of ['TAB_SWITCHING', 'FACE_MISMATCH', 'MULTIPLE_FACES_DETECTED']) {
        const { service, tx, sse } = fraudService(n);
        const finalize = jest.spyOn(service, 'finalizeExamAttemptSubmission');

        await service.reportFraud(ID, fraudType as any);

        expect(tx.examAttempt.update.mock.calls[0][0].data).toEqual({ warningCount: n + 1, fraudLevel: 'HIGH' });
        expect(finalize).not.toHaveBeenCalled();
        expect(sse.notifyViolation).toHaveBeenCalledWith('ses-1', {
          studentId: 'stu-1',
          studentCode: 'SV001',
          violationType: fraudType,
          details: { warningCount: n + 1, fraudLevel: 'HIGH', fraudDetailId: 'fd-1', occurredAt: expect.any(Date) },
        });
      }
    }
  });
});
