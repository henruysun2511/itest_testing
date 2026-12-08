import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ExamAttemptStatus } from 'generated/prisma/enums';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';

function attemptService() {
  const repo = { findByStudentIdAndExamSessionId: jest.fn(), updateByStudentIdAndExamSessionId: jest.fn(), findById: jest.fn(), update: jest.fn() };
  const sse = { notifyAttemptPaused: jest.fn(), notifyAttemptResumed: jest.fn(), notifyAttemptDisconnected: jest.fn() };
  const service = Object.create(ExamAttemptService.prototype) as ExamAttemptService;
  Object.assign(service, { examAttemptRepo: repo, examSessionSseService: sse });
  return { service, repo, sse };
}
describe('ROM / 002 — Kiểm thử đơn vị', () => {
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
  it('UT-ROM002-01: tạm dừng cộng dồn thời gian đã thi và lưu dữ liệu trước khi phát sự kiện', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T08:30:00Z'));
    const { service, repo, sse } = attemptService();
    repo.findByStudentIdAndExamSessionId.mockResolvedValue({ status: ExamAttemptStatus.IN_PROGRESS, startTime: new Date('2026-12-04T08:00:00Z'), lastResumedAt: new Date('2026-12-04T08:20:00Z'), consumedTime: 600 });
    repo.updateByStudentIdAndExamSessionId.mockImplementation(async () => { expect(sse.notifyAttemptPaused).not.toHaveBeenCalled(); return { status: 'PAUSE', consumedTime: 1200 }; });
    await service.setPauseState('E1', 'S1', true);
    expect(repo.updateByStudentIdAndExamSessionId).toHaveBeenCalledWith('S1', 'E1', { status: 'PAUSE', consumedTime: 1200 });
    expect(sse.notifyAttemptPaused).toHaveBeenCalledWith('E1', { status: 'PAUSE', updatedAttempts: [{ studentId: 'S1', consumedTime: 1200 }] });
  });

  it('UT-ROM002-02: từ chối lượt thi không tồn tại hoặc sai trạng thái mà không ghi dữ liệu', async () => {
    const { service, repo } = attemptService();
    repo.findByStudentIdAndExamSessionId.mockResolvedValue(null);
    await expect(service.setPauseState('E1', 'S1', true)).rejects.toThrow(NotFoundException);
    repo.findByStudentIdAndExamSessionId.mockResolvedValue({ status: ExamAttemptStatus.COMPLETED });
    await expect(service.setPauseState('E1', 'S1', true)).rejects.toThrow(BadRequestException);
    await expect(service.setPauseState('E1', 'S1', false)).rejects.toThrow(BadRequestException);
    expect(repo.updateByStudentIdAndExamSessionId).not.toHaveBeenCalled();
  });

  it('UT-ROM002-03: tiếp tục lượt thi đang tạm dừng hoặc mất kết nối, phát sự kiện sau khi lưu', async () => {
    const { service, repo, sse } = attemptService();
    repo.findByStudentIdAndExamSessionId.mockResolvedValue({ status: 'PAUSE', consumedTime: 300 });
    repo.updateByStudentIdAndExamSessionId.mockImplementation(async () => { expect(sse.notifyAttemptResumed).not.toHaveBeenCalled(); return { status: ExamAttemptStatus.IN_PROGRESS }; });
    await service.setPauseState('E1', 'S1', false);
    expect(repo.updateByStudentIdAndExamSessionId).toHaveBeenCalledWith('S1', 'E1', { status: ExamAttemptStatus.IN_PROGRESS, lastResumedAt: expect.any(Date) });
    expect(sse.notifyAttemptResumed).toHaveBeenCalledWith('E1', expect.objectContaining({ status: 'IN_PROGRESS', updatedAttempts: [expect.objectContaining({ studentId: 'S1', consumedTime: 300, lastResumedAt: expect.any(Date) })] }));
  });

  it('UT-ROM002-08: tính thời gian đã thi chính xác cho lượt thi đang chạy và đã ngắt', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T09:00:00Z'));
    const { service } = attemptService();
    expect(service.calculateNextConsumedTime({ status: ExamAttemptStatus.IN_PROGRESS, startTime: new Date('2026-12-04T08:00:00Z'), consumedTime: 0 } as any)).toBe(3600);
    expect(service.calculateNextConsumedTime({ status: ExamAttemptStatus.IN_PROGRESS, startTime: new Date('2026-12-04T08:00:00Z'), lastResumedAt: new Date('2026-12-04T08:55:00Z'), consumedTime: 120 } as any)).toBe(420);
    expect(service.calculateNextConsumedTime({ status: ExamAttemptStatus.IN_PROGRESS, lastResumedAt: new Date('2026-12-04T09:00:05Z'), consumedTime: 0 } as any)).toBe(0);
    expect(service.calculateNextConsumedTime({ status: ExamAttemptStatus.DISCONNECTED, startTime: new Date('2026-12-04T08:00:00Z'), consumedTime: 300 } as any)).toBe(300);
  });
});
