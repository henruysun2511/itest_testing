import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';

const sessionId = 'es-A', studentId = 'stu-1';

function sessionSetup() {
  const repo = { findById: jest.fn(), findStatusById: jest.fn(), updateById: jest.fn() };
  const tx = { $queryRaw: jest.fn().mockResolvedValue([{ studentId, consumedTime: 900 }]), examSession: { update: jest.fn() } };
  const prisma = { $transaction: jest.fn(async cb => cb(tx)) };
  const sse = { notifySessionStatusChanged: jest.fn(), notifyAttemptPaused: jest.fn(), notifyAttemptResumed: jest.fn(), closeSession: jest.fn(), closeAllStudentChannels: jest.fn() };
  const attempt = { findSubmittableByExamSessionId: jest.fn().mockResolvedValue([]) };
  const service = new ExamSessionService(repo as any, {} as any, {} as any, {} as any, {} as any, {} as any, sse as any, attempt as any, prisma as any, {} as any, {} as any, {} as any, {} as any, { setContext: jest.fn() } as any);
  return { service, repo, tx, prisma, sse };
}

function attemptSetup() {
  const repo = { findById: jest.fn(), update: jest.fn(), findByStudentIdAndExamSessionId: jest.fn(), updateByStudentIdAndExamSessionId: jest.fn() };
  const redis = { get: jest.fn(), set: jest.fn(), expire: jest.fn() };
  const sse = { notifyAttemptResumed: jest.fn(), notifyAttemptPaused: jest.fn(), notifyAttemptDisconnected: jest.fn() };
  const service = Object.create(ExamAttemptService.prototype) as ExamAttemptService;
  Object.assign(service, { examAttemptRepo: repo, redisService: redis, examSessionSseService: sse, logger: { warn: jest.fn() } });
  return { service, repo, redis, sse };
}

describe('ROM / 003 — Kiểm thử đơn vị', () => {
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  it('UT-ROM003-01: chỉ phát sự kiện sau khi cập nhật trạng thái thành công', async () => {
    const { service, repo, sse } = sessionSetup();
    repo.findStatusById.mockResolvedValue('NOT_STARTED');
    repo.updateById.mockImplementation(async () => {
      expect(sse.notifySessionStatusChanged).not.toHaveBeenCalled();
      return { status: 'IN_PROGRESS' };
    });
    await service.changeStatus(sessionId, { status: 'IN_PROGRESS' } as any);
    expect(repo.updateById).toHaveBeenCalledWith(sessionId, { status: 'IN_PROGRESS' });
    expect(sse.notifySessionStatusChanged).toHaveBeenCalledTimes(1);
    expect(sse.notifySessionStatusChanged).toHaveBeenCalledWith(sessionId, 'IN_PROGRESS');
    sse.notifySessionStatusChanged.mockClear();
    // SES004-02 requires FINISHED to go through closeExamSession, not direct changeStatus.
    repo.findById.mockResolvedValue({ status: 'IN_PROGRESS' });
    repo.updateById.mockImplementation(async () => {
      expect(sse.notifySessionStatusChanged).not.toHaveBeenCalled();
      return { status: 'FINISHED' };
    });
    await service.closeExamSession(sessionId);
    expect(repo.updateById).toHaveBeenLastCalledWith(sessionId, { status: 'FINISHED' });
    expect(sse.notifySessionStatusChanged).toHaveBeenCalledTimes(1);
    expect(sse.notifySessionStatusChanged).toHaveBeenCalledWith(sessionId, 'FINISHED');
    sse.notifySessionStatusChanged.mockClear();
    repo.updateById.mockRejectedValue(new Error('DB timeout'));
    await expect(service.changeStatus(sessionId, { status: 'IN_PROGRESS' } as any)).rejects.toThrow('DB timeout');
    expect(sse.notifySessionStatusChanged).not.toHaveBeenCalled();
  });

  it('UT-ROM003-02: tạm dừng ca thi hợp lệ trong giao dịch', async () => {
    const { service, repo, tx, prisma, sse } = sessionSetup();
    for (const value of [null, { status: 'PAUSE' }]) {
      repo.findById.mockResolvedValue(value);
      await expect(service.pauseExamSession(sessionId)).rejects.toThrow(new NotFoundException('Phiên thi không tồn tại'));
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(sse.notifyAttemptPaused).not.toHaveBeenCalled();
    repo.findById.mockResolvedValue({ status: 'IN_PROGRESS' });
    tx.examSession.update.mockResolvedValue({ status: 'PAUSE' });
    await service.pauseExamSession(sessionId);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.examSession.update).toHaveBeenCalledWith({ where: { examSessionId: sessionId }, data: { status: 'PAUSE' } });
    expect(sse.notifyAttemptPaused).toHaveBeenCalledWith(sessionId, { status: 'PAUSE', updatedAttempts: [{ studentId, consumedTime: 900 }] });
  });

  it('UT-ROM003-03: tiếp tục ca thi PAUSE và dùng cùng thời điểm resumedAt', async () => {
    const { service, repo, tx, prisma, sse } = sessionSetup();
    repo.findStatusById.mockResolvedValueOnce(null).mockResolvedValueOnce('IN_PROGRESS').mockResolvedValue('PAUSE');
    await expect(service.resumeExamSession(sessionId)).rejects.toThrow(new BadRequestException('Ca thi không tồn tại'));
    await expect(service.resumeExamSession(sessionId)).rejects.toThrow(new BadRequestException('Trạng thái ca thi không hợp lệ'));
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(sse.notifyAttemptResumed).not.toHaveBeenCalled();
    const now = new Date('2026-12-04T08:40:00Z');
    jest.useFakeTimers().setSystemTime(now);
    tx.examSession.update.mockResolvedValue({ status: 'IN_PROGRESS' });
    const result = await service.resumeExamSession(sessionId);
    expect(tx.examSession.update).toHaveBeenCalledWith({ where: { examSessionId: sessionId }, data: { status: 'IN_PROGRESS' } });
    expect(result.resumedAt).toEqual(now);
    expect(tx.$queryRaw.mock.calls[0][0].values).toContainEqual(now);
    expect(sse.notifyAttemptResumed).toHaveBeenCalledWith(sessionId, { status: 'IN_PROGRESS', updatedAttempts: [{ studentId, consumedTime: 900, lastResumedAt: now }] });
  });

  it('UT-ROM003-04: heartbeat tạo presence, khôi phục kết nối và phát hiện đổi IP', async () => {
    const { service, repo, redis, sse } = attemptSetup();
    const fraud = jest.spyOn(service, 'reportFraud').mockResolvedValue(undefined as any);
    const now = new Date('2026-12-04T08:40:00Z');
    jest.useFakeTimers().setSystemTime(now);
    const request = (ip: string) => ({ headers: { 'x-forwarded-for': ip }, connection: { remoteAddress: ip } } as any);
    const key = 'exam:presence:att-1';
    redis.get.mockResolvedValueOnce(null);
    await service.heartbeat('att-1', request('10.0.0.15'));
    expect(redis.set).toHaveBeenCalledWith(key, JSON.stringify({ ip: '10.0.0.15' }), 10);
    redis.get.mockResolvedValue(JSON.stringify({ ip: '10.0.0.15' }));
    repo.findById.mockResolvedValue({ status: 'DISCONNECTED', studentId, examSessionId: sessionId, consumedTime: 900 });
    await service.heartbeat('att-1', request('10.0.0.15'));
    expect(redis.expire).toHaveBeenCalledWith(key, 10);
    expect(repo.update).toHaveBeenCalledWith('att-1', { status: 'IN_PROGRESS', lastResumedAt: now });
    expect(sse.notifyAttemptResumed).toHaveBeenCalledWith(sessionId, { status: 'IN_PROGRESS', updatedAttempts: [{ studentId, consumedTime: 900, lastResumedAt: now }] });
    expect(fraud).not.toHaveBeenCalled();
    await service.heartbeat('att-1', request('10.0.0.99'));
    expect(fraud).toHaveBeenCalledWith('att-1', 'IP_CHANGED');
  });

  it('UT-ROM003-05: chỉ xử lý hết presence khi lượt thi đang diễn ra', async () => {
    const { service, repo, sse } = attemptSetup();
    const fraud = jest.spyOn(service, 'reportFraud').mockResolvedValue(undefined as any);
    const expire = () => (service as any).handlePresenceExpired('att-1');
    repo.findById.mockResolvedValueOnce(null).mockResolvedValueOnce({ status: 'PAUSE' });
    await expire(); await expire();
    expect(fraud).not.toHaveBeenCalled();
    expect(sse.notifyAttemptDisconnected).not.toHaveBeenCalled();
    repo.findById.mockResolvedValue({ status: 'IN_PROGRESS', studentId, examSessionId: sessionId });
    await expire();
    expect(fraud).toHaveBeenCalledWith('att-1', 'NETWORK_DISRUPTION', expect.any(Date));
    expect(sse.notifyAttemptDisconnected).toHaveBeenCalledWith(sessionId, { studentId, previousStatus: 'IN_PROGRESS', disconnectedAt: expect.any(Date) });
  });

  it('UT-ROM003-06: phát cảnh báo 15 và 5 phút có timestamp', () => {
    const sse = new ExamSessionSseService();
    const events: any[] = [];
    const sub = sse.subscribeToSession(sessionId).subscribe(e => events.push(e));
    try {
      sse.notifyTimeWarning(sessionId, 15); sse.notifyTimeWarning(sessionId, 5);
      expect(events).toHaveLength(2);
      for (const [i, remainingMinutes] of [15,5].entries()) {
        expect(events[i]).toMatchObject({ examSessionId: sessionId, type: 'TIME_WARNING', data: { remainingMinutes }, timestamp: expect.any(Date) });
      }
    } finally { sub.unsubscribe(); sse.closeSession(sessionId); }
  });

  it('UT-ROM003-07: 100 người theo dõi nhận sự kiện và được giải phóng', () => {
    const sse = new ExamSessionSseService();
    const observers = Array.from({ length: 100 }, () => ({ next: jest.fn(), complete: jest.fn() }));
    const subs = observers.map(o => sse.subscribeToSession(sessionId).subscribe(o));
    try {
      sse.notifyTimeWarning(sessionId, 5);
      observers.forEach(o => expect(o.next).toHaveBeenCalledTimes(1));
      subs.slice(0, 50).forEach(s => s.unsubscribe());
      expect(sse.getStats().totalSubscribers).toBe(50);
      sse.closeSession(sessionId);
      observers.slice(50).forEach(o => expect(o.complete).toHaveBeenCalledTimes(1));
      expect(sse.getStats()).toEqual({ activeSessions: 0, activeStudentChannels: 0, totalSubscribers: 0 });
    } finally { subs.forEach(s => s.unsubscribe()); }
  });

  it('UT-ROM003-08: gửi sự kiện tới kênh vắng không tạo kênh mới hoặc làm nhiễu ca khác', () => {
    const sse = new ExamSessionSseService();
    const next = jest.fn();
    const sub = sse.subscribeToSession('es-B').subscribe(next);
    try {
      expect(() => sse.notifyTimeWarning(sessionId, 5)).not.toThrow();
      expect(() => sse.emitToStudent('es-B', 'stu-9', { examSessionId: 'es-B', type: 'RETAKE_GRANTED', data: {}, timestamp: new Date() })).not.toThrow();
      expect(next).not.toHaveBeenCalled();
      expect(sse.getStats()).toEqual({ activeSessions: 1, activeStudentChannels: 0, totalSubscribers: 1 });
    } finally { sub.unsubscribe(); sse.closeSession('es-B'); }
  });

  it('UT-ROM003-09: thời gian tạm dừng không được cộng vào thời gian làm bài', async () => {
    const { service, repo } = attemptSetup();
    const startTime = new Date('2026-12-04T10:00:00Z');
    let attempt = { status: 'IN_PROGRESS', startTime, lastResumedAt: startTime, consumedTime: 0 };
    repo.findByStudentIdAndExamSessionId.mockImplementation(async () => attempt);
    repo.updateByStudentIdAndExamSessionId.mockImplementation(async (_student, _session, data) => { attempt = { ...attempt, ...data }; return attempt; });
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T10:10:00Z'));
    await service.setPauseState(sessionId, studentId, true);
    expect(attempt.consumedTime).toBe(600);
    jest.setSystemTime(new Date('2026-12-04T10:15:00Z'));
    await service.setPauseState(sessionId, studentId, false);
    expect(attempt.consumedTime).toBe(600);
    jest.setSystemTime(new Date('2026-12-04T10:30:00Z'));
    await service.setPauseState(sessionId, studentId, true);
    expect(attempt.consumedTime).toBe(1500);
    expect(3600 - attempt.consumedTime).toBe(2100);
  });
});
