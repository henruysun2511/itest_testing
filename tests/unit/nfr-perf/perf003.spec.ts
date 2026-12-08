import { NotFoundException } from '@nestjs/common';
import { createExamAttemptService } from '../att/att.helper';

describe('PERF003 - Unit Tests (NFR-PERF-003: Tối ưu lưu nháp)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-PERF003-01: Bỏ qua thay đổi không hợp lệ, lưu nháp và đặt TTL khi hợp lệ', async () => {
    const now = new Date('2026-12-04T09:00:00Z');
    jest.useFakeTimers().setSystemTime(now);
    const { service, examSessionService, examDraftService, redisService } = createExamAttemptService();
    const session = { status: 'IN_PROGRESS', date: new Date(now.getTime() - 10 * 60 * 1000), duration: 60 };
    examSessionService.findById.mockResolvedValue(session);
    const changes = [{ questionId: 'q1', answer: 'A' }, { questionId: 'q1', answer: 'B' }];

    for (const invalid of [[], [{ answer: 'A' }]]) {
      await expect(service.saveDraft('S1', 'ST1', invalid)).resolves.toBeUndefined();
      expect(examDraftService.saveDraft).not.toHaveBeenCalled();
      expect(redisService.expire).not.toHaveBeenCalled();
    }

    await service.saveDraft('S1', 'ST1', changes);
    expect(examDraftService.saveDraft).toHaveBeenCalledTimes(1);
    expect(examDraftService.saveDraft).toHaveBeenCalledWith('S1', 'ST1', changes, 10200);
    expect(redisService.expire).toHaveBeenCalledTimes(1);
    expect(redisService.expire).toHaveBeenCalledWith('exam:draft:S1:ST1', 10200);

    examDraftService.saveDraft.mockClear();
    redisService.expire.mockClear();
    examSessionService.findById.mockResolvedValue({ ...session, status: 'PAUSE' });

    await expect(service.saveDraft('S1', 'ST1', changes)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.saveDraft('S1', 'ST1', changes)).rejects.toThrow('Phiên thi không tồn tại');
    expect(examDraftService.saveDraft).not.toHaveBeenCalled();
    expect(redisService.expire).not.toHaveBeenCalled();
  });
});
