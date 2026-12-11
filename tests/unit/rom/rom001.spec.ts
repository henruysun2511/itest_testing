import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SAFE_MESSAGES } from 'common/constants';
import { ImageUploadInterceptor } from 'common/interceptors/upload.interceptor';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';

// Mock the barrel export before the upload decorator imports it; its getter is not configurable.
jest.mock('@nestjs/platform-express', () => {
  const actual = jest.requireActual('@nestjs/platform-express');
  return { ...actual, FileInterceptor: jest.fn(actual.FileInterceptor) };
});

const sessionId = '3a3b2c1d-4e5f-4789-aaaa-bbbbccccdddd';
const studentId = 'f7d0b8ab-7403-4f8f-b2c4-e2e02ac4bd0a';
const studentCode = '26A4041675';
const context = { accountId: 'acc-sv01', numberCode: studentId, ip: '10.0.0.15' };

function setup() {
  const repo = { findDetailWithStudent: jest.fn(), findById: jest.fn(), updateById: jest.fn() };
  const attempt = { create: jest.fn().mockResolvedValue({ examAttemptId: 'att-01' }), update: jest.fn(), findSubmittableByExamSessionId: jest.fn().mockResolvedValue([]) };
  const draft = { getCachedSubmission: jest.fn().mockResolvedValue({ answers: [{ questionId: 'q1', answer: 'A' }] }) };
  const face = { verifyFace: jest.fn() };
  const sse = { emitEvent: jest.fn() };
  const service = new ExamSessionService(repo as any, {} as any, {} as any, {} as any, draft as any, {} as any, sse as any, attempt as any, {} as any, {} as any, face as any, { getStudentCodeByStudentId: jest.fn().mockResolvedValue(studentCode) } as any, {} as any, { setContext: jest.fn(), warn: jest.fn(), error: jest.fn() } as any);
  const session = { examSessionId: sessionId, status: 'IN_PROGRESS', isCameraRequired: false, isLocked: false, randomExamId: 'exam-A', examDetail: { parts: [], examCodes: ['101', '102'] }, examRegistrations: [{ studentCode, status: 'REGISTERED', isAccessGranted: true }], examAttempts: [], examSet: { exams: [{ examId: 'exam-A', parts: [] }] } };
  repo.findDetailWithStudent.mockResolvedValue(session);
  return { service, repo, attempt, draft, face, sse, session };
}

describe('ROM / 001 — Kiểm thử đơn vị', () => {
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

  it('UT-ROM001-01: tham gia lần đầu tạo lượt thi và phát sự kiện', async () => {
    const { service, attempt, sse } = setup();
    const result = await service.joinExamSession(sessionId, context);
    expect(attempt.create).toHaveBeenCalledTimes(1);
    expect(attempt.create).toHaveBeenCalledWith({ examSessionId: sessionId, studentId, examId: 'exam-A', ip: context.ip, examCode: expect.any(String) });
    expect(['101', '102']).toContain(attempt.create.mock.calls[0][0].examCode);
    expect(sse.emitEvent).toHaveBeenCalledWith(expect.objectContaining({ examSessionId: sessionId, type: 'STUDENT_JOINED', data: { studentId, studentCode } }));
    expect(result.examAttemptId).toBe('att-01');
    expect(result.examDetail).not.toBeNull();
  });

  it('UT-ROM001-02: kết nối lại giữ lượt thi, đề cũ và bài nháp', async () => {
    const { service, repo, session, attempt, draft, sse } = setup();
    repo.findDetailWithStudent.mockResolvedValue({ ...session, examAttempts: [{ studentId, examAttemptId: 'att-01', status: 'DISCONNECTED', examId: 'exam-A', examCode: '102' }] });
    const result = await service.joinExamSession(sessionId, context);
    expect(attempt.create).not.toHaveBeenCalled();
    expect(attempt.update).toHaveBeenCalledWith('att-01', { status: 'IN_PROGRESS', ip: context.ip });
    expect(draft.getCachedSubmission).toHaveBeenCalledWith(sessionId, studentId);
    expect(sse.emitEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'STUDENT_JOINED', data: { studentId, studentCode } }));
    expect(result).toMatchObject({ examAttemptId: 'att-01', randomExamId: 'exam-A', cachedSubmission: { answers: [{ questionId: 'q1', answer: 'A' }] } });
  });

  it('UT-ROM001-03: từ chối lượt thi sai trạng thái', async () => {
    const { service, repo, session, attempt, sse } = setup();
    for (const status of ['COMPLETED', 'IN_PROGRESS', 'PAUSE', 'TRANSFERRED']) {
      repo.findDetailWithStudent.mockResolvedValue({ ...session, examAttempts: [{ studentId, status }] });
      await expect(service.joinExamSession(sessionId, context)).rejects.toMatchObject({
        status: status === 'IN_PROGRESS' ? 409 : 400,
        message: status === 'IN_PROGRESS' ? 'Dữ liệu đã tồn tại' : 'Bạn không thể vào ca thi này',
      });
    }
    expect(attempt.create).not.toHaveBeenCalled();
    expect(attempt.update).not.toHaveBeenCalled();
    expect(sse.emitEvent).not.toHaveBeenCalled();
  });

  it('UT-ROM001-04: từ chối ca không tồn tại hoặc không diễn ra', async () => {
    const { service, repo, attempt, face, sse } = setup();
    for (const value of [null, ...['NOT_STARTED', 'PAUSE', 'FINISHED'].map(status => ({ status }))]) {
      repo.findDetailWithStudent.mockResolvedValue(value);
      await expect(service.joinExamSession(sessionId, context)).rejects.toThrow(new NotFoundException(SAFE_MESSAGES.ACCESS_DENIED));
    }
    expect(face.verifyFace).not.toHaveBeenCalled();
    expect(attempt.create).not.toHaveBeenCalled();
    expect(sse.emitEvent).not.toHaveBeenCalled();
  });

  it('UT-ROM001-05: cô lập sự kiện giữa ca thi và thí sinh', () => {
    const sse = new ExamSessionSseService();
    const a: any[] = [], b: any[] = [], s1: any[] = [], s2: any[] = [];
    const subscriptions = [
      sse.subscribeToSession('es-A').subscribe(e => a.push(e)),
      sse.subscribeToSession('es-B').subscribe(e => b.push(e)),
      sse.subscribeStudent('es-A', 'stu-1').subscribe(e => s1.push(e)),
      sse.subscribeStudent('es-A', 'stu-2').subscribe(e => s2.push(e)),
    ];
    try {
      sse.notifyStudentJoined('es-A', { studentId: 'stu-1', studentName: 'One' });
      sse.notifyRetakePermissionGranted('es-A', { studentId: 'stu-1', studentCode, examAttemptId: 'att-01', examId: 'exam-A', status: 'IN_PROGRESS' });
      expect(a).toHaveLength(1); expect(b).toHaveLength(0);
      expect(s1).toHaveLength(1); expect(s2).toHaveLength(0);
      expect(a[0]).toMatchObject({ timestamp: expect.any(Date) });
      expect(s1[0]).toMatchObject({ type: 'RETAKE_GRANTED', timestamp: expect.any(Date) });
    } finally { subscriptions.forEach(s => s.unsubscribe()); }
  });

  it('UT-ROM001-06: hủy theo dõi và đóng kênh ca thi', () => {
    const sse = new ExamSessionSseService();
    const next = jest.fn(), complete = jest.fn();
    const first = sse.subscribeToSession('es-A').subscribe();
    const second = sse.subscribeToSession('es-A').subscribe({ next, complete });
    try {
      first.unsubscribe();
      expect(sse.getStats().totalSubscribers).toBe(1);
      sse.closeSession('es-A');
      expect(complete).toHaveBeenCalledTimes(1);
      expect(sse.getStats().activeSessions).toBe(0);
      expect(() => sse.notifyTimeWarning('es-A', 5)).not.toThrow();
      expect(next).not.toHaveBeenCalled();
    } finally { first.unsubscribe(); second.unsubscribe(); }
  });

  it('UT-ROM001-07: đóng ca thi giải phóng cả kênh giám thị và thí sinh', async () => {
    const { service, repo } = setup();
    const sse = new ExamSessionSseService();
    Object.assign(service, { sseService: sse });
    repo.findById.mockResolvedValue({ status: 'IN_PROGRESS' });
    const teacherComplete = jest.fn(), studentComplete = jest.fn();
    const teacher = sse.subscribeToSession('es-A').subscribe({ complete: teacherComplete });
    const student = sse.subscribeStudent('es-A', 'stu-1').subscribe({ complete: studentComplete });
    const notify = jest.spyOn(sse, 'notifySessionStatusChanged');
    try {
      await service.closeExamSession('es-A');
      expect(repo.updateById).toHaveBeenCalledWith('es-A', { status: 'FINISHED' });
      expect(notify).toHaveBeenCalledWith('es-A', 'FINISHED');
      expect(repo.updateById.mock.invocationCallOrder[0]).toBeLessThan(notify.mock.invocationCallOrder[0]);
      expect(teacherComplete).toHaveBeenCalledTimes(1);
      // Product requirement: do not weaken this assertion if student channels leak.
      expect(studentComplete).toHaveBeenCalledTimes(1);
      expect(sse.getStats().activeStudentChannels).toBe(0);
    } finally { teacher.unsubscribe(); student.unsubscribe(); sse.closeAllStudentChannels('es-A'); }
  });

  it('UT-ROM001-08: không phát sự kiện khi tạo lượt thi thất bại', async () => {
    const { service, attempt, sse } = setup();
    const error = new Error('DB timeout');
    attempt.create.mockRejectedValue(error);
    await expect(service.joinExamSession(sessionId, context)).rejects.toBe(error);
    expect(attempt.create).toHaveBeenCalledTimes(1);
    expect(sse.emitEvent).not.toHaveBeenCalled();
  });

  it('UT-ROM001-09: kiểm tra MIME và dung lượng ảnh', () => {
    const interceptor = jest.mocked(FileInterceptor);
    interceptor.mockClear();
    ImageUploadInterceptor();
    expect(interceptor).toHaveBeenCalledTimes(1);
    expect(interceptor).toHaveBeenCalledWith('file', expect.any(Object));
    const options = interceptor.mock.calls[0][1]!;
    expect(options.limits?.fileSize).toBe(5242881);
    for (const mimetype of ['image/jpeg', 'image/png', 'image/webp']) {
      const cb = jest.fn();
      options.fileFilter!({} as any, { mimetype } as any, cb);
      expect(cb).toHaveBeenCalledWith(null, true);
    }
    for (const mimetype of ['image/gif', 'application/pdf']) {
      const cb = jest.fn();
      options.fileFilter!({} as any, { mimetype } as any, cb);
      expect(cb).toHaveBeenCalledWith(expect.any(BadRequestException), false);
      expect(cb.mock.calls[0][0].message).toBe('Chỉ được upload ảnh JPG, PNG, WEBP!');
    }
  });
});
