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
describe('ROM / 001 — Kiểm thử đơn vị', () => {
  it('UT-ROM001-05: chỉ gửi sự kiện đến người đăng ký đúng kênh ca thi và thí sinh', () => {
    const sse = new ExamSessionSseService();
    const sessionA: any[] = [], sessionB: any[] = [], studentA: any[] = [], studentB: any[] = [];
    const subscriptions = [
      sse.subscribeToSession('A').subscribe((e) => sessionA.push(e)),
      sse.subscribeToSession('B').subscribe((e) => sessionB.push(e)),
      sse.subscribeStudent('A', 'S1').subscribe((e) => studentA.push(e)),
      sse.subscribeStudent('A', 'S2').subscribe((e) => studentB.push(e)),
    ];
    sse.notifyStudentJoined('A', { studentId: 'S1', studentName: 'One' });
    sse.emitToStudent('A', 'S1', { examSessionId: 'A', type: 'RETAKE_GRANTED', data: {}, timestamp: new Date() });
    expect(sessionA).toHaveLength(1); expect(sessionB).toHaveLength(0);
    expect(studentA).toHaveLength(1); expect(studentB).toHaveLength(0);
    subscriptions.forEach((subscription) => subscription.unsubscribe());
  });

  it('UT-ROM001-06: đóng ca thi sẽ kết thúc luồng và giải phóng trạng thái phiên', () => {
    const sse = new ExamSessionSseService();
    let completed = false;
    sse.subscribeToSession('A').subscribe({ complete: () => (completed = true) });
    expect(sse.getStats()).toMatchObject({ activeSessions: 1 });
    sse.closeSession('A');
    expect(completed).toBe(true);
    expect(sse.getStats().activeSessions).toBe(0);
  });
});
