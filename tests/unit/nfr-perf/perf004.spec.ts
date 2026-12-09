import { InternalServerErrorException } from '@nestjs/common';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { createExamAttemptService, logger } from '../att/att.helper';

const sessionId = 'S1';
const candidates = (count: number) => Array.from({ length: count }, (_, i) => ({
  examAttemptId: `A${i + 1}`,
  studentId: `ST${i + 1}`,
  examId: 'E1',
}));

function createCloseSessionService() {
  const repo = {
    findById: jest.fn().mockResolvedValue({ examSessionId: sessionId, status: 'IN_PROGRESS' }),
    findStatusById: jest.fn().mockResolvedValue('IN_PROGRESS'),
    updateById: jest.fn().mockResolvedValue({ examSessionId: sessionId, status: 'FINISHED' }),
  };
  const attempt = { findSubmittableByExamSessionId: jest.fn(), closeOneAttempt: jest.fn() };
  const sse = { notifySessionStatusChanged: jest.fn(), closeSession: jest.fn(), closeAllStudentChannels: jest.fn() };
  const log = logger();
  const service = new ExamSessionService(
    repo as any, {} as any, {} as any, {} as any, {} as any, {} as any,
    sse as any, attempt as any, {} as any, {} as any, {} as any, {} as any, {} as any, log as any,
  );
  return { service, repo, attempt, sse, logger: log };
}

describe('PERF004 - Unit Tests (NFR-PERF-004: Thu bài và xử lý đồng thời)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-PERF004-01: Lỗi lưu câu trả lời phải được chuyển tiếp, không ghi kết quả thành công', async () => {
    const { service, studentAnswerService, examService, tx } = createExamAttemptService();
    studentAnswerService.createMany.mockRejectedValue(new Error('DB timeout'));
    examService.hasEssayByExamId.mockResolvedValue(false);

    const result = service.finalizeExamAttemptSubmission({
      examSessionId: sessionId,
      studentId: 'ST1',
      examId: 'E1',
      examAttemptId: 'A1',
      answers: [{ questionId: 'q1', answer: 'A' }],
      questionAnswers: [{
        examId: 'E1',
        questionId: 'q1',
        correctAnswer: ['A'],
        points: 1,
        question: { questionId: 'q1', group: { part: { partIndex: 1 } } },
      }] as any,
    });

    // Observe all outcomes, including side effects, even when the service swallows the error.
    const outcome = await result.then(
      () => ({ rejected: false, message: '' }),
      (error: unknown) => ({ rejected: error instanceof Error, message: error instanceof Error ? error.message : '' }),
    );
    expect({
      ...outcome,
      answerWrites: studentAnswerService.createMany.mock.calls.length,
      attemptWrites: tx.examAttempt.update.mock.calls.length,
      resultWrites: tx.result.upsert.mock.calls.length,
    }).toEqual({
      rejected: true,
      message: 'DB timeout',
      answerWrites: 1,
      attemptWrites: 0,
      resultWrites: 0,
    });
  });

  it('UT-PERF004-02: Không đóng ca khi A3 thất bại, đóng ca khi cả 5 lượt thành công', async () => {
    const rows = candidates(5);
    for (const shouldFail of [true, false]) {
      const { service, repo, attempt, sse } = createCloseSessionService();
      attempt.findSubmittableByExamSessionId.mockResolvedValue(rows);
      attempt.closeOneAttempt.mockImplementation(async (_sessionId, row) => {
        if (shouldFail && row.examAttemptId === 'A3') throw new Error('DB timeout');
      });

      const closing = service.closeExamSession(sessionId);
      if (shouldFail) {
        await expect(closing).rejects.toBeInstanceOf(InternalServerErrorException);
        await expect(closing).rejects.toThrow('Không thể đóng ca thi: 1 thí sinh chưa được xử lý');
        expect(repo.updateById).not.toHaveBeenCalled();
        expect(sse.notifySessionStatusChanged).not.toHaveBeenCalled();
        expect(sse.closeSession).not.toHaveBeenCalled();
      } else {
        await expect(closing).resolves.toBeUndefined();
        expect(repo.updateById).toHaveBeenCalledTimes(1);
        expect(repo.updateById).toHaveBeenCalledWith(sessionId, { status: 'FINISHED' });
        expect(sse.notifySessionStatusChanged).toHaveBeenCalledWith(sessionId, 'FINISHED');
        expect(sse.closeSession).toHaveBeenCalledWith(sessionId);
      }
      expect(attempt.findSubmittableByExamSessionId).toHaveBeenCalledTimes(1);
      expect(attempt.findSubmittableByExamSessionId).toHaveBeenCalledWith(sessionId);
      expect(attempt.closeOneAttempt).toHaveBeenCalledTimes(5);
      for (const row of rows) expect(attempt.closeOneAttempt).toHaveBeenCalledWith(sessionId, row);
    }
  });

  it('UT-PERF004-03: Giới hạn tối đa 10 tác vụ đồng thời khi thu bài 250 lượt', async () => {
    const { service, repo, attempt, sse } = createCloseSessionService();
    const rows = candidates(250);
    attempt.findSubmittableByExamSessionId.mockResolvedValue(rows);
    let active = 0;
    let maxConcurrent = 0;
    let completed = 0;
    let draining = false;
    let settled = false;
    let failure: unknown;
    const processedIds: string[] = [];
    const pending = new Map<string, () => void>();
    const snapshots: Array<{ active: number; completed: number; finishCalls: number }> = [];

    attempt.closeOneAttempt.mockImplementation(async (_sessionId, row) => {
      active += 1;
      maxConcurrent = Math.max(maxConcurrent, active);
      processedIds.push(row.examAttemptId);
      try {
        if (!draining) {
          await new Promise<void>((resolve) => { pending.set(row.examAttemptId, resolve); });
        }
        completed += 1;
      } finally {
        pending.delete(row.examAttemptId);
        active -= 1;
      }
    });

    // Keep the production p-limit implementation; only the downstream work is mocked.
    const closing = service.closeExamSession(sessionId).then(
      () => { settled = true; },
      (error: unknown) => { failure = error; settled = true; },
    );
    const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
    try {
      // Yield to the microtask queue without sleeping or measuring wall-clock latency.
      for (let wave = 0; wave < rows.length && !settled; wave += 1) {
        await flush();
        if (settled) break;
        snapshots.push({ active, completed, finishCalls: repo.updateById.mock.calls.length });
        if (pending.size === 0) break;
        for (const release of [...pending.values()]) release();
      }
      await flush();
      expect(settled).toBe(true);
      expect(failure).toBeUndefined();
      expect(snapshots.length).toBeGreaterThan(0);
      expect(maxConcurrent).toBeGreaterThan(0);
      expect(maxConcurrent).toBeLessThanOrEqual(10);
      expect(snapshots.filter((s) => s.completed < rows.length).every((s) => s.finishCalls === 0)).toBe(true);
      expect(completed).toBe(250);
      expect(active).toBe(0);
      expect(pending.size).toBe(0);
      expect(processedIds.slice().sort()).toEqual(rows.map((row) => row.examAttemptId).sort());
      expect(attempt.findSubmittableByExamSessionId).toHaveBeenCalledTimes(1);
      expect(attempt.closeOneAttempt).toHaveBeenCalledTimes(250);
      expect(repo.updateById).toHaveBeenCalledTimes(1);
      expect(repo.updateById).toHaveBeenCalledWith(sessionId, { status: 'FINISHED' });
      expect(sse.notifySessionStatusChanged).toHaveBeenCalledWith(sessionId, 'FINISHED');
      expect(sse.closeSession).toHaveBeenCalledWith(sessionId);
    } finally {
      // Release outstanding work even if an assertion fails.
      draining = true;
      for (const release of [...pending.values()]) release();
      await closing;
    }
  });
});
