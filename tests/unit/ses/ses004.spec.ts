import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ChangeExamSessionStatusDto } from 'modules/exam-session/dtos/change-status.dto';
import { SetPauseStateDto } from 'modules/exam-session/dtos/set-pause-state.dto';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

function setup() {
  const repo: any = { updateById: jest.fn(), findById: jest.fn(), findStatusById: jest.fn() };
  const tx: any = { $queryRaw: jest.fn(), examSession: { update: jest.fn() } };
  const prisma: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
  const attempt: any = { findSubmittableByExamSessionId: jest.fn(), closeOneAttempt: jest.fn() };
  const sse: any = { notifySessionStatusChanged: jest.fn(), notifyAttemptPaused: jest.fn(), notifyAttemptResumed: jest.fn(), closeSession: jest.fn(), closeAllStudentChannels: jest.fn() };
  const logger: any = { setContext: jest.fn(), error: jest.fn() };
  const svc = new ExamSessionService(repo, {} as any, {} as any, {} as any, {} as any, {} as any, sse, attempt, prisma, {} as any, {} as any, {} as any, {} as any, logger);
  return { svc, repo, tx, prisma, attempt, sse, logger };
}

describe('SES004 - đổi trạng thái, tạm dừng và đóng ca', () => {
  it('UT-SES004-01: cập nhật trạng thái rồi phát SSE', async () => {
    const { svc, repo, sse } = setup(); const row = { examSessionId: 'ses-001', status: 'IN_PROGRESS' }; repo.findStatusById.mockResolvedValue('NOT_STARTED'); repo.updateById.mockResolvedValue(row);
    await expect(svc.changeStatus('ses-001', { status: 'IN_PROGRESS' } as any)).resolves.toEqual(row);
    expect(repo.updateById).toHaveBeenCalledWith('ses-001', { status: 'IN_PROGRESS' }); expect(sse.notifySessionStatusChanged).toHaveBeenCalledWith('ses-001', 'IN_PROGRESS');
  });
  it('UT-SES004-02: từ chối chuyển trạng thái sai quy trình', async () => {
    const { svc, repo, sse } = setup();
    for (const [current, next] of [['FINISHED','IN_PROGRESS'], ['NOT_STARTED','FINISHED'], ['IN_PROGRESS','FINISHED'], ['PAUSE','IN_PROGRESS']]) {
      repo.findStatusById.mockResolvedValue(current);
      await expect(svc.changeStatus('ses-001', { status: next } as any)).rejects.toThrow();
    }
    expect(repo.updateById).not.toHaveBeenCalled(); expect(sse.notifySessionStatusChanged).not.toHaveBeenCalled();
  });
  it('UT-SES004-03: validate status và pause DTO', async () => {
    expect(await validate(plainToInstance(ChangeExamSessionStatusDto, { status: 'IN_PROGRESS' }))).toHaveLength(0);
    expect(await validate(plainToInstance(ChangeExamSessionStatusDto, { status: 'DONE' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(SetPauseStateDto, { isPaused: 'false' }))).toHaveLength(0);
    expect(await validate(plainToInstance(SetPauseStateDto, { isPaused: 'abc' }))).not.toHaveLength(0);
  });
  it('UT-SES004-04: pause cập nhật attempt và ca trong transaction, phát sự kiện', async () => {
    const { svc, repo, tx, sse } = setup(); repo.findById.mockResolvedValue({ status: 'IN_PROGRESS' });
    tx.$queryRaw.mockResolvedValue([{ studentId: 'stu-01', consumedTime: 600 }, { studentId: 'stu-02', consumedTime: null }]); tx.examSession.update.mockResolvedValue({ status: 'PAUSE' });
    await svc.setPauseState('ses-001', true);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1); expect(tx.examSession.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'PAUSE' } }));
    expect(sse.notifyAttemptPaused).toHaveBeenCalledWith('ses-001', { status: 'PAUSE', updatedAttempts: [{ studentId: 'stu-01', consumedTime: 600 }, { studentId: 'stu-02', consumedTime: 0 }] });
  });
  it('UT-SES004-05: từ chối pause/close/resume khi ca không ở trạng thái phù hợp', async () => {
    const { svc, repo, prisma } = setup();
    repo.findById.mockResolvedValue({ status: 'NOT_STARTED' }); await expect(svc.setPauseState('ses-001', true)).rejects.toThrow();
    repo.findById.mockResolvedValue(null); await expect(svc.closeExamSession('ses-001')).rejects.toThrow();
    repo.findStatusById.mockResolvedValue('IN_PROGRESS'); await expect(svc.setPauseState('ses-001', false)).rejects.toThrow();
    repo.findStatusById.mockResolvedValue(null); await expect(svc.setPauseState('ses-001', false)).rejects.toThrow();
    await expect(svc.setPauseState('', true)).rejects.toThrow(); expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('UT-SES004-06: đóng attempts trước khi đánh dấu FINISHED và đóng SSE', async () => {
    const { svc, repo, attempt, sse } = setup(); repo.findById.mockResolvedValue({ status: 'IN_PROGRESS' });
    attempt.findSubmittableByExamSessionId.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }]); attempt.closeOneAttempt.mockResolvedValue(undefined);
    await svc.closeExamSession('ses-001'); expect(attempt.closeOneAttempt).toHaveBeenCalledTimes(3);
    expect(repo.updateById).toHaveBeenCalledWith('ses-001', { status: 'FINISHED' }); expect(sse.closeSession).toHaveBeenCalledWith('ses-001');
  });
  it('UT-SES004-07: không đóng session nếu một attempt lỗi', async () => {
    const { svc, repo, attempt, sse, logger } = setup(); repo.findById.mockResolvedValue({ status: 'IN_PROGRESS' });
    attempt.findSubmittableByExamSessionId.mockResolvedValue(Array(5).fill({})); attempt.closeOneAttempt.mockRejectedValueOnce(Error('Redis timeout')).mockRejectedValueOnce(Error('Redis timeout')).mockResolvedValue(undefined);
    await expect(svc.closeExamSession('ses-001')).rejects.toThrow('2 thí sinh chưa được xử lý');
    expect(logger.error).toHaveBeenCalled(); expect(repo.updateById).not.toHaveBeenCalled(); expect(sse.closeSession).not.toHaveBeenCalled();
  });
  it('UT-SES004-08: không phát resumed event khi transaction lỗi', async () => {
    const { svc, repo, prisma, sse } = setup(); repo.findStatusById.mockResolvedValue('PAUSE'); prisma.$transaction.mockRejectedValue(Error('connection lost'));
    await expect(svc.setPauseState('ses-001', false)).rejects.toThrow('connection lost'); expect(sse.notifyAttemptResumed).not.toHaveBeenCalled();
  });
  it('UT-SES004-09: từ chối chuyển ngược hoặc bỏ qua trạng thái', async () => {
    const { svc, repo, sse } = setup(); repo.findStatusById.mockResolvedValue('FINISHED');
    for (const status of ['IN_PROGRESS', 'PAUSE']) await expect(svc.changeStatus('ses-001', { status } as any)).rejects.toThrow();
    expect(repo.updateById).not.toHaveBeenCalled(); expect(sse.notifySessionStatusChanged).not.toHaveBeenCalled();
  });
});
