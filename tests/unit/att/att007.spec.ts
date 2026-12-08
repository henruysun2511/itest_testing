import { BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import requestIp from 'request-ip';
import { createExamAttemptService } from './att.helper';

jest.mock('request-ip', () => ({ __esModule: true, default: { getClientIp: jest.fn() } }));

const KEY = 'exam:presence:att-1';
const clientIp = (ip: string) => (requestIp.getClientIp as jest.Mock).mockReturnValue(ip);
const attempt = (overrides: Record<string, unknown> = {}) => ({
  examAttemptId: 'att-1', examSessionId: 's1', studentId: 'stu-A', status: 'IN_PROGRESS', consumedTime: 600, ...overrides,
});

describe('ATT007 - Unit Tests (FR-ATT-007: Heartbeat / mất kết nối / gian lận)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    (requestIp.getClientIp as jest.Mock).mockReset();
    jest.useRealTimers();
  });

  it('UT-ATT007-01: Heartbeat đầu tiên tạo khóa hiện diện với IP hiện tại', async () => {
    clientIp('10.0.0.5');
    const { service, redisService, examAttemptRepo } = createExamAttemptService();
    redisService.get.mockResolvedValue(null);
    examAttemptRepo.findById.mockResolvedValue(attempt());

    await service.heartbeat('att-1', {} as any);

    expect(redisService.set).toHaveBeenCalledWith(KEY, '{"ip":"10.0.0.5"}', 10);
    expect(redisService.set).toHaveBeenCalledTimes(1);
    expect(examAttemptRepo.update).not.toHaveBeenCalled();
    // Excel's no-findById implementation constraint conflicts with UT-ATT007-08.
    // Permit validation of the existing attempt; keep the observable IP/TTL requirement.
  });

  it('UT-ATT007-02: Cùng IP, lượt IN_PROGRESS chỉ gia hạn TTL', async () => {
    clientIp('10.0.0.5');
    const { service, redisService, examAttemptRepo } = createExamAttemptService();
    const reportFraud = jest.spyOn(service, 'reportFraud');
    redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    examAttemptRepo.findById.mockResolvedValue(attempt());

    await service.heartbeat('att-1', {} as any);

    expect(redisService.expire).toHaveBeenCalledWith(KEY, 10);
    expect(examAttemptRepo.update).not.toHaveBeenCalled();
    expect(reportFraud).not.toHaveBeenCalled();
  });

  it('UT-ATT007-03: Lượt DISCONNECTED được khôi phục IN_PROGRESS và thông báo', async () => {
    clientIp('10.0.0.5');
    const { service, redisService, examAttemptRepo, sse } = createExamAttemptService();
    redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    examAttemptRepo.findById.mockResolvedValue(attempt({ status: 'DISCONNECTED' }));

    await service.heartbeat('att-1', {} as any);

    expect(examAttemptRepo.update).toHaveBeenCalledWith('att-1', expect.objectContaining({ status: 'IN_PROGRESS', lastResumedAt: expect.any(Date) }));
    expect(sse.notifyAttemptResumed).toHaveBeenCalledWith('s1', {
      status: 'IN_PROGRESS',
      updatedAttempts: [expect.objectContaining({ studentId: 'stu-A', consumedTime: 600 })],
    });
  });

  it('UT-ATT007-04: Đổi IP ghi nhận IP_CHANGED; nếu reportFraud lỗi thì warn và vẫn khôi phục lượt', async () => {
    clientIp('10.0.0.9');

    // a
    let ctx = createExamAttemptService();
    let reportFraud = jest.spyOn(ctx.service, 'reportFraud').mockResolvedValue({} as any);
    ctx.redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    await ctx.service.heartbeat('att-1', {} as any);
    expect(reportFraud).toHaveBeenCalledWith('att-1', 'IP_CHANGED');
    expect(ctx.examAttemptRepo.findById).not.toHaveBeenCalled();

    // b
    ctx = createExamAttemptService();
    reportFraud = jest.spyOn(ctx.service, 'reportFraud').mockRejectedValue(new BadRequestException('denied'));
    ctx.redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    ctx.examAttemptRepo.findById.mockResolvedValue(attempt({ status: 'DISCONNECTED' }));
    await expect(ctx.service.heartbeat('att-1', {} as any)).resolves.toBeUndefined();
    expect(ctx.logger.warn).toHaveBeenCalled();
    expect(ctx.examAttemptRepo.update).toHaveBeenCalledWith('att-1', expect.objectContaining({ status: 'IN_PROGRESS' }));
  });

  it('UT-ATT007-05: Hết hạn khóa hiện diện chỉ xử lý lượt IN_PROGRESS', async () => {
    for (const value of [attempt(), attempt({ status: 'PAUSE' }), attempt({ status: 'COMPLETED' }), attempt({ status: 'DISCONNECTED' }), null]) {
      const { service, examAttemptRepo, sse } = createExamAttemptService();
      const reportFraud = jest.spyOn(service, 'reportFraud').mockResolvedValue({} as any);
      examAttemptRepo.findById.mockResolvedValue(value);

      await (service as any).handlePresenceExpired('att-1');

      if (value?.status === 'IN_PROGRESS') {
        expect(reportFraud).toHaveBeenCalledWith('att-1', 'NETWORK_DISRUPTION', expect.any(Date));
        expect(sse.notifyAttemptDisconnected).toHaveBeenCalledWith('s1', {
          studentId: 'stu-A', disconnectedAt: expect.any(Date), previousStatus: 'IN_PROGRESS',
        });
      } else {
        expect(reportFraud).not.toHaveBeenCalled();
        expect(sse.notifyAttemptDisconnected).not.toHaveBeenCalled();
      }
    }
  });

  it('UT-ATT007-06: reportFraud tăng warningCount và tính fraudLevel theo ngưỡng', async () => {
    const expectedLevels = [null, 'LOW', 'MEDIUM', 'MEDIUM', 'HIGH'];
    for (const [warningCount, fraudLevel] of expectedLevels.entries()) {
      const { service, examAttemptRepo, tx, sse } = createExamAttemptService();
      const now = new Date();
      examAttemptRepo.findByIdWithStudent.mockResolvedValue(attempt({ warningCount, student: { studentCode: '26A4041675' } }));
      tx.fraudDetail.create.mockResolvedValue({ fraudDetailId: 'fd-1', occurredAt: now });
      tx.examAttempt.update.mockImplementation(async ({ data }: any) => ({ ...data }));

      await service.reportFraud('att-1', 'NETWORK_DISRUPTION' as any, now);

      expect(tx.fraudDetail.create).toHaveBeenCalledTimes(1);
      expect(tx.fraudDetail.create).toHaveBeenCalledWith({ data: { examAttemptId: 'att-1', fraudType: 'NETWORK_DISRUPTION', occurredAt: now } });
      expect(tx.examAttempt.update).toHaveBeenCalledWith({
        where: { examAttemptId: 'att-1' },
        data: { warningCount: warningCount + 1, fraudLevel, status: 'DISCONNECTED' },
      });
      expect(sse.notifyViolation).toHaveBeenCalledWith('s1', expect.objectContaining({ violationType: 'NETWORK_DISRUPTION' }));
    }
  });

  it('UT-ATT007-07: onModuleInit chịu lỗi khởi tạo và bỏ qua thông điệp không liên quan', async () => {
    // a
    let ctx = createExamAttemptService();
    ctx.redisService.enableExpiredEvents.mockRejectedValue(new Error('ERR unknown command CONFIG'));
    await expect(ctx.service.onModuleInit()).resolves.toBeUndefined();
    expect(ctx.logger.warn).toHaveBeenCalled();

    // b, c, d
    ctx = createExamAttemptService();
    const subscriber = { subscribe: jest.fn(), on: jest.fn() };
    ctx.redisService.createSubscriber.mockReturnValue(subscriber);
    const handle = jest.spyOn(ctx.service as any, 'handlePresenceExpired').mockRejectedValue(new Error('boom'));
    await ctx.service.onModuleInit();
    const onMessage = subscriber.on.mock.calls.find(([event]) => event === 'message')![1];

    await onMessage('some-other-channel', 'exam:presence:att-1');
    await onMessage('__keyevent@0__:expired', 'exam:draft:s1:stu-A');
    expect(handle).not.toHaveBeenCalled();

    await expect(onMessage('__keyevent@0__:expired', 'exam:presence:att-1')).resolves.toBeUndefined();
    expect(handle).toHaveBeenCalledWith('att-1');
    expect(ctx.logger.warn).toHaveBeenCalledWith(expect.stringContaining('Handle expired presence failed for attempt att-1'), expect.anything());
  });

  it('UT-ATT007-08: Heartbeat cho lượt không tồn tại / đã hoàn thành phải bị từ chối, không tạo khóa', async () => {
    clientIp('10.0.0.5');
    const outcomes = [];
    for (const [attemptId, value] of [['att-x', null], ['att-done', attempt({ status: 'COMPLETED' })]] as const) {
      const { service, redisService, examAttemptRepo } = createExamAttemptService();
      redisService.get.mockResolvedValue(null);
      examAttemptRepo.findById.mockResolvedValue(value);

      const rejected = await service.heartbeat(attemptId, {} as any).then(
        () => false,
        (error: unknown) => error instanceof NotFoundException || error instanceof BadRequestException || error instanceof ForbiddenException,
      );
      outcomes.push({ attemptId, rejected, writes: redisService.set.mock.calls.length });
    }
    expect(outcomes).toEqual([
      { attemptId: 'att-x', rejected: true, writes: 0 },
      { attemptId: 'att-done', rejected: true, writes: 0 },
    ]);
  });

  it('UT-ATT007-09: Nhịp heartbeat đầu tiên sau khi mất kết nối phải khôi phục lượt DISCONNECTED', async () => {
    clientIp('10.0.0.5');
    const store: Record<string, string> = {};
    const { service, examAttemptRepo, sse } = createExamAttemptService({
      redis: {
        get: jest.fn(async (k: string) => store[k] ?? null),
        set: jest.fn(async (k: string, v: string) => { store[k] = v; }),
      },
    });
    examAttemptRepo.findById.mockResolvedValue(attempt({ status: 'DISCONNECTED' }));

    // Nhịp đầu: khóa đã hết hạn
    await service.heartbeat('att-1', {} as any);
    expect(store[KEY]).toBe('{"ip":"10.0.0.5"}');
    expect(examAttemptRepo.update).toHaveBeenCalledWith('att-1', expect.objectContaining({ status: 'IN_PROGRESS', lastResumedAt: expect.any(Date) }));
    expect(sse.notifyAttemptResumed).toHaveBeenCalledTimes(1);

    // Nhịp kế tiếp: đã IN_PROGRESS thì không cập nhật thêm
    examAttemptRepo.findById.mockResolvedValue(attempt({ status: 'IN_PROGRESS' }));
    await service.heartbeat('att-1', {} as any);
    expect(examAttemptRepo.update).toHaveBeenCalledTimes(1);
  });

  it('UT-ATT007-10: Đổi IP chỉ ghi 1 vi phạm và cập nhật IP mới vào khóa hiện diện', async () => {
    clientIp('10.0.0.9');
    const store: Record<string, string> = { [KEY]: '{"ip":"10.0.0.5"}' };
    const { service, examAttemptRepo } = createExamAttemptService({
      redis: {
        get: jest.fn(async (k: string) => store[k] ?? null),
        set: jest.fn(async (k: string, v: string) => { store[k] = v; }),
      },
    });
    const reportFraud = jest.spyOn(service, 'reportFraud').mockResolvedValue({} as any);
    examAttemptRepo.findById.mockResolvedValue(attempt());

    for (let i = 0; i < 3; i++) await service.heartbeat('att-1', {} as any);

    expect(reportFraud).toHaveBeenCalledTimes(1);
    expect(reportFraud).toHaveBeenCalledWith('att-1', 'IP_CHANGED');
    expect(store[KEY]).toBe('{"ip":"10.0.0.9"}');
  });
});
