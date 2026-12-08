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
describe('ROM / 003 — Kiểm thử đơn vị', () => {
  it('UT-ROM003-06: gửi cảnh báo thời gian với số phút còn lại và dấu thời gian', () => {
    const sse = new ExamSessionSseService();
    let event: any;
    sse.subscribeToSession('A').subscribe((e) => (event = e));
    sse.notifyTimeWarning('A', 5);
    expect(event).toMatchObject({ examSessionId: 'A', type: 'TIME_WARNING', data: { remainingMinutes: 5 }, timestamp: expect.any(Date) });
  });

  it('UT-ROM003-07: theo dõi số người đăng ký và đóng luồng khi dọn dẹp ca thi', () => {
    const sse = new ExamSessionSseService();
    const a = sse.subscribeToSession('A').subscribe();
    const b = sse.subscribeStudent('A', 'S1').subscribe();
    expect(sse.getStats()).toEqual({ activeSessions: 1, activeStudentChannels: 1, totalSubscribers: 2 });
    sse.closeSession('A'); sse.closeAllStudentChannels('A');
    expect(sse.getStats()).toEqual({ activeSessions: 0, activeStudentChannels: 0, totalSubscribers: 0 });
    a.unsubscribe(); b.unsubscribe();
  });

  it('UT-ROM003-08: gửi sự kiện đến kênh chưa đăng ký không tạo trạng thái kênh mới', () => {
    const sse = new ExamSessionSseService();
    sse.notifyTimeWarning('unknown', 1);
    sse.emitToStudent('unknown', 'student', { examSessionId: 'unknown', type: 'RETAKE_GRANTED', data: {}, timestamp: new Date() });
    expect(sse.getStats()).toEqual({ activeSessions: 0, activeStudentChannels: 0, totalSubscribers: 0 });
  });
});
