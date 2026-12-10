import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { ForceSubmitSelectedDto } from 'modules/exam-attempt/dtos/force-submit-selected.dto';
import { ExamAttemptBySessionSearchDto } from 'modules/exam-attempt/dtos/exam-attempt-by-session-search.dto';
import { getCacheExamDraftKey } from 'shared/utils';

const sessionId = 'es-A', studentId = 'stu-1', studentCode = '26A4041675';

function setup() {
  const repo = { findByStudentIdAndExamSessionId: jest.fn(), updateByStudentIdAndExamSessionId: jest.fn(), findByExamSessionIdAndStudentIds: jest.fn() };
  const sse = { notifyAttemptPaused: jest.fn(), notifyAttemptResumed: jest.fn(), notifyTeacherCollected: jest.fn(), notifyRetakePermissionGranted: jest.fn() };
  const registrations = { findManyByExamSessionIdAndStudentCodes: jest.fn() };
  const redis = { hgetall: jest.fn(), delete: jest.fn() };
  const answers = { getAnswersByExamIds: jest.fn().mockResolvedValue([]) };
  const session = { findDetailWithStudent: jest.fn() };
  const tx = { result: { deleteMany: jest.fn() }, studentAnswer: { deleteMany: jest.fn() }, examAttempt: { update: jest.fn() } };
  const prisma = { $transaction: jest.fn(async cb => cb(tx)) };
  const service = Object.create(ExamAttemptService.prototype) as ExamAttemptService;
  Object.assign(service, { examAttemptRepo: repo, examSessionSseService: sse, examRegistrationservice: registrations, redisService: redis, questionAnswerService: answers, examSessionService: session, prisma, logger: { warn: jest.fn() } });
  return { service, repo, sse, registrations, redis, answers, session, tx, prisma };
}

describe('ROM / 002 — Kiểm thử đơn vị', () => {
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  it('UT-ROM002-01: tạm dừng cộng dồn thời gian trước khi phát sự kiện', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T08:30:00Z'));
    const { service, repo, sse } = setup();
    repo.findByStudentIdAndExamSessionId.mockResolvedValue({ status: 'IN_PROGRESS', startTime: new Date('2026-12-04T08:00:00Z'), lastResumedAt: new Date('2026-12-04T08:20:00Z'), consumedTime: 600 });
    repo.updateByStudentIdAndExamSessionId.mockImplementation(async () => { expect(sse.notifyAttemptPaused).not.toHaveBeenCalled(); return { status: 'PAUSE', consumedTime: 1200 }; });
    await service.setPauseState(sessionId, studentId, true);
    expect(repo.updateByStudentIdAndExamSessionId).toHaveBeenCalledWith(studentId, sessionId, { status: 'PAUSE', consumedTime: 1200 });
    expect(sse.notifyAttemptPaused).toHaveBeenCalledWith(sessionId, { status: 'PAUSE', updatedAttempts: [{ studentId, consumedTime: 1200 }] });
  });

  it('UT-ROM002-02: từ chối lượt thi không tồn tại hoặc sai trạng thái', async () => {
    const { service, repo, sse } = setup();
    repo.findByStudentIdAndExamSessionId.mockResolvedValue(null);
    await expect(service.setPauseState(sessionId, studentId, true)).rejects.toThrow(new NotFoundException(SAFE_MESSAGES.NOT_FOUND));
    for (const [pause, statuses] of [[true, ['COMPLETED','TRANSFERRED','PAUSE']], [false, ['IN_PROGRESS','COMPLETED','TRANSFERRED']]] as const) {
      for (const status of statuses) {
        repo.findByStudentIdAndExamSessionId.mockResolvedValue({ status });
        await expect(service.setPauseState(sessionId, studentId, pause)).rejects.toThrow(new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED));
      }
    }
    expect(repo.updateByStudentIdAndExamSessionId).not.toHaveBeenCalled();
    expect(sse.notifyAttemptPaused).not.toHaveBeenCalled();
    expect(sse.notifyAttemptResumed).not.toHaveBeenCalled();
  });

  it('UT-ROM002-03: tiếp tục lượt thi PAUSE hoặc DISCONNECTED', async () => {
    const now = new Date('2026-12-04T08:40:00Z');
    jest.useFakeTimers().setSystemTime(now);
    const { service, repo, sse } = setup();
    for (const [status, consumedTime] of [['PAUSE',1200],['DISCONNECTED',900]] as const) {
      sse.notifyAttemptResumed.mockClear();
      repo.findByStudentIdAndExamSessionId.mockResolvedValue({ status, consumedTime });
      repo.updateByStudentIdAndExamSessionId.mockImplementation(async () => { expect(sse.notifyAttemptResumed).not.toHaveBeenCalled(); return { status: 'IN_PROGRESS' }; });
      await service.setPauseState(sessionId, studentId, false);
      expect(repo.updateByStudentIdAndExamSessionId).toHaveBeenLastCalledWith(studentId, sessionId, { status: 'IN_PROGRESS', lastResumedAt: now });
      expect(sse.notifyAttemptResumed).toHaveBeenCalledWith(sessionId, { status: 'IN_PROGRESS', updatedAttempts: [{ studentId, consumedTime, lastResumedAt: now }] });
    }
  });

  it('UT-ROM002-04: từ chối thu bài khi đăng ký hoặc lượt thi không hợp lệ', async () => {
    const { service, repo, registrations } = setup();
    const finalize = jest.spyOn(service, 'finalizeExamAttemptSubmission');
    const students = { studentCodes: [studentCode,'99X0000000'], studentIds: [studentId,'stu-2'] };
    registrations.findManyByExamSessionIdAndStudentCodes.mockResolvedValue([{ studentCode }]);
    await expect(service.forceSubmitExamAttempts(sessionId, students)).rejects.toThrow('Có thí sinh không thuộc ca thi');
    expect(repo.findByExamSessionIdAndStudentIds).not.toHaveBeenCalled();
    registrations.findManyByExamSessionIdAndStudentCodes.mockResolvedValue(students.studentCodes.map(studentCode => ({ studentCode })));
    repo.findByExamSessionIdAndStudentIds.mockResolvedValue([{ status: 'IN_PROGRESS' }, { status: 'COMPLETED' }]);
    await expect(service.forceSubmitExamAttempts(sessionId, students)).rejects.toThrow('Có thí sinh không ở trạng thái có thể thu bài');
    expect(finalize).not.toHaveBeenCalled();
  });

  it('UT-ROM002-05: thu bài đang tạm dừng, phát kết quả và xóa bài nháp', async () => {
    const { service, repo, registrations, redis, sse, answers } = setup();
    const score = { totalScore: 1 };
    const finalize = jest.spyOn(service, 'finalizeExamAttemptSubmission').mockResolvedValue(score as any);
    registrations.findManyByExamSessionIdAndStudentCodes.mockResolvedValue([{ studentCode }]);
    repo.findByExamSessionIdAndStudentIds.mockResolvedValue([{ examAttemptId: 'att-1', studentId, examId: 'exam-A', status: 'PAUSE', consumedTime: 1500 }]);
    redis.hgetall.mockResolvedValue({ 'qid:q1': JSON.stringify({ questionId: 'q1', answer: 'A' }) });
    const result = await service.forceSubmitExamAttempts(sessionId, { studentIds: [studentId], studentCodes: [studentCode] });
    const draftKey = getCacheExamDraftKey(sessionId, studentId);
    expect(redis.hgetall).toHaveBeenCalledWith(draftKey);
    expect(answers.getAnswersByExamIds).toHaveBeenCalledWith(['exam-A']);
    // Thu nhiều bài chạy trong một transaction chung (tham số thứ hai là transaction client)
    expect(finalize).toHaveBeenCalledWith({ examSessionId: sessionId, studentId, examId: 'exam-A', examAttemptId: 'att-1', answers: [{ questionId: 'q1', answer: 'A' }], questionAnswers: [], consumedTime: 1500 }, expect.anything());
    expect(sse.notifyTeacherCollected).toHaveBeenCalledWith(sessionId, { studentId, status: 'COMPLETED', score, submitTime: expect.any(Date) });
    expect(redis.delete).toHaveBeenCalledWith(draftKey);
    expect(result).toEqual([{ studentId, examId: 'exam-A', score }]);
  });

  it('UT-ROM002-06: kiểm tra DTO thu bài', async () => {
    const uuid = 'f7d0b8ab-7403-4f8f-b2c4-e2e02ac4bd0a';
    const errors = async (value: object) => validate(plainToInstance(ForceSubmitSelectedDto, value));
    const empty = await errors({ studentIds: [], studentCodes: [] });
    for (const property of ['studentIds','studentCodes']) {
      expect(empty.find(e => e.property === property)?.constraints).toHaveProperty('arrayMinSize');
    }
    expect((await errors({ studentIds: ['123'], studentCodes: [studentCode] })).find(e => e.property === 'studentIds')?.constraints).toHaveProperty('isUuid');
    expect((await errors({ studentIds: [uuid], studentCodes: [''] })).find(e => e.property === 'studentCodes')?.constraints).toHaveProperty('isNotEmpty');
    expect(await errors({ studentIds: [uuid], studentCodes: [studentCode] })).toHaveLength(0);
    // The SRS-specific empty-list message is tracked separately from the default DTO validation message.
  });

  it('UT-ROM002-07: cấp thi lại, kiểm tra điều kiện và dọn dữ liệu cũ', async () => {
    const { service, session, tx, prisma, redis, sse } = setup();
    const dto = { examSessionId: sessionId, studentId, studentCode };
    const data = { status: 'IN_PROGRESS', examRegistrations: [{ studentCode, status: 'REGISTERED' }], examAttempts: [{ examAttemptId: 'att-1', examId: 'exam-A' }], examSet: { exams: [{ examId: 'exam-A' }, { examId: 'exam-B' }] } };
    session.findDetailWithStudent.mockResolvedValueOnce(null);
    await expect(service.enableRetakePermission(dto)).rejects.toThrow(NotFoundException);
    session.findDetailWithStudent.mockResolvedValueOnce({ ...data, status: 'PAUSE' });
    await expect(service.enableRetakePermission(dto)).rejects.toThrow(new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED));
    session.findDetailWithStudent.mockResolvedValueOnce({ ...data, examRegistrations: [] });
    await expect(service.enableRetakePermission(dto)).rejects.toThrow(NotFoundException);
    session.findDetailWithStudent.mockResolvedValueOnce({ ...data, examSet: { exams: [] } });
    await expect(service.enableRetakePermission(dto)).rejects.toThrow('Ca thi không có đề để cấp thi lại');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(redis.delete).not.toHaveBeenCalled();
    expect(sse.notifyRetakePermissionGranted).not.toHaveBeenCalled();
    session.findDetailWithStudent.mockResolvedValue(data);
    const updated = { examAttemptId: 'att-1', examId: 'exam-B', status: 'IN_PROGRESS' };
    tx.examAttempt.update.mockResolvedValue(updated);
    await expect(service.enableRetakePermission(dto)).resolves.toEqual(updated);
    expect(tx.result.deleteMany).toHaveBeenCalledWith({ where: { examAttemptId: 'att-1' } });
    expect(tx.studentAnswer.deleteMany).toHaveBeenCalledWith({ where: { examAttemptId: 'att-1' } });
    expect(tx.examAttempt.update).toHaveBeenCalledWith({ where: { studentId_examSessionId: { studentId, examSessionId: sessionId } }, data: { examId: 'exam-B', status: 'IN_PROGRESS', warningCount: 0, startTime: expect.any(Date), endTime: null, fraudLevel: null } });
    expect(redis.delete).toHaveBeenCalledWith(getCacheExamDraftKey(sessionId, studentId));
    expect(sse.notifyRetakePermissionGranted).toHaveBeenCalledWith(sessionId, { studentId, studentCode, ...updated });
  });

  it('UT-ROM002-08: tính thời gian đúng tại các giá trị biên', () => {
    const now = new Date('2026-12-04T09:00:00Z');
    jest.useFakeTimers().setSystemTime(now);
    const { service } = setup();
    const startTime = new Date('2026-12-04T08:00:00Z');
    for (const [attempt, expected] of [
      [{ status: 'IN_PROGRESS', startTime, lastResumedAt: now, consumedTime: 0 }, 0],
      [{ status: 'IN_PROGRESS', startTime, lastResumedAt: null, consumedTime: 0 }, 3600],
      [{ status: 'DISCONNECTED', startTime, consumedTime: 300 }, 300],
      [{ status: 'IN_PROGRESS', startTime, lastResumedAt: new Date('2026-12-04T09:00:05Z'), consumedTime: 0 }, 0],
      [{ status: 'IN_PROGRESS', startTime, lastResumedAt: new Date('2026-12-04T08:55:00Z'), consumedTime: 120 }, 420],
    ] as const) expect(service.calculateNextConsumedTime(attempt as any)).toBe(expected);
  });

  it('UT-ROM002-09: kiểm tra DTO tìm kiếm lượt thi và phân trang', async () => {
    for (const [data, property, constraint] of [
      [{ status: 'ABC' }, 'status', 'isEnum'], [{ fraudLevel: 'CRITICAL' }, 'fraudLevel', 'isEnum'],
      [{ page: 0 }, 'page', 'min'], [{ limit: 0 }, 'limit', 'min'], [{ limit: 101 }, 'limit', 'max'],
      [{ page: 'abc' }, 'page', 'isInt'],
    ] as const) {
      const errors = await validate(plainToInstance(ExamAttemptBySessionSearchDto, data));
      expect(errors.find(e => e.property === property)?.constraints).toHaveProperty(constraint);
    }
    for (const data of [{ limit: 100 }, { status: 'PAUSE', fraudLevel: 'HIGH', page: 1, limit: 1 }]) {
      expect(await validate(plainToInstance(ExamAttemptBySessionSearchDto, data))).toHaveLength(0);
    }
  });
});
