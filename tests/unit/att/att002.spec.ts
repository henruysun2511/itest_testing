import { NotFoundException } from '@nestjs/common';
import { ExamShuffleHelper } from 'shared/helpers/exam-shuff.helper';
import { ExamSessionRepository } from 'modules/exam-session/repositories/exam-session.repository';
import { ExamService } from 'modules/exam/services/exam.service';
import { ExamDraftService } from 'modules/exam-draft/services/exam-draft.service';
import { createExamSessionService, logger, orderOf, sampleParts } from './att.helper';

function examServiceWith(examData: () => unknown) {
  const examRepo = { findDetailById: jest.fn().mockImplementation(async () => examData()) };
  const service = new ExamService(examRepo as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  return { service, examRepo };
}

function draftService() {
  const redis = { hmset: jest.fn(), expire: jest.fn(), hgetall: jest.fn() };
  const log = logger();
  return { service: new ExamDraftService(redis as any, log as any), redis, logger: log };
}

describe('ATT002 - Unit Tests (FR-ATT-002: Hiển thị đề / lưu nháp)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-ATT002-01: toJoinExamSessionDetail chỉ trả về các trường được phép', () => {
    const { service } = createExamSessionService();
    const examDetail = { examId: 'exam-A', examCode: '101', parts: sampleParts(1, 1, 2) };
    const examSession = {
      examAttemptId: 'att-1', examSessionId: 's1', startTime: new Date(), endTime: null, duration: 60,
      isCameraRequired: false, randomExamId: 'exam-A', examDetail,
      examRegistrations: [{ studentCode: '26A4041675' }], examAttempts: [{ examAttemptId: 'att-1' }],
      examSet: { exams: [{ examId: 'exam-A', examCodes: ['101'] }] }, createdBy: 'acc-admin',
    };

    const result = service.toJoinExamSessionDetail(examSession);

    expect(Object.keys(result).sort()).toEqual(
      ['duration', 'endTime', 'examAttemptId', 'examDetail', 'examSessionId', 'isCameraRequired', 'randomExamId', 'startTime'].sort(),
    );
    expect(result.examDetail).toBe(examDetail);
    expect(service.toJoinExamSessionDetail({ ...examSession, examDetail: undefined }).examDetail).toBeNull();
  });

  it('UT-ATT002-02: Truy vấn đề lấy mediaUrls ở phần và nhóm, không lấy đáp án, sắp xếp tăng dần', async () => {
    const prisma = { examSession: { findUnique: jest.fn().mockResolvedValue(null) } };
    await new ExamSessionRepository(prisma as any).findDetailWithStudent('es-A', 'stu-1', '26A4041675');

    const partsArg = prisma.examSession.findUnique.mock.calls[0][0].include.examSet.include.exams.select.parts;
    const groupArg = partsArg.select.questionGroup;
    const questionArg = groupArg.select.questions;

    // Compare independent requirements together so a missing media field does not hide the other checks.
    expect({
      partMedia: partsArg.select.mediaUrls,
      groupMedia: groupArg.select.mediaUrls,
      exposesAnswers: Object.prototype.hasOwnProperty.call(questionArg.select, 'answers'),
      partOrder: partsArg.orderBy,
      groupOrder: groupArg.orderBy,
      questionOrder: questionArg.orderBy,
    }).toEqual({
      partMedia: true,
      groupMedia: true,
      exposesAnswers: false,
      partOrder: { partIndex: 'asc' },
      groupOrder: { groupIndex: 'asc' },
      questionOrder: { questionNumber: 'asc' },
    });
  });

  it('UT-ATT002-03: Đảo đề giữ nguyên phân cấp phần → nhóm → câu và thứ tự lựa chọn', () => {
    const base = sampleParts(2, 2, 3);
    const shuffled = ExamShuffleHelper.shuffleExam(JSON.parse(JSON.stringify(base)), '102');

    const locate = (parts: any[]) =>
      Object.fromEntries(
        parts.flatMap((p) => p.questionGroup.flatMap((g: any) => g.questions.map((q: any) => [q.questionId, { part: p.partId, group: g.groupId, options: q.options }]))),
      );
    expect(locate(shuffled)).toEqual(locate(base));
  });

  it('UT-ATT002-04: getExamContent báo lỗi khi không có đề và trả cùng thứ tự cho cùng lượt thi', async () => {
    const missing = examServiceWith(() => null);
    await expect(missing.service.getExamContent('att-01', 'exam-X')).rejects.toThrow(new NotFoundException('Đề thi không tồn tại'));

    const { service } = examServiceWith(() => ({ examId: 'exam-X', parts: sampleParts() }));
    const first = await service.getExamContent('att-01', 'exam-X');
    const second = await service.getExamContent('att-01', 'exam-X');
    expect(orderOf(second.parts)).toEqual(orderOf(first.parts));
  });

  it('UT-ATT002-05: getCachedSubmission trả null khi rỗng / lỗi Redis, trả answers khi có nháp', async () => {
    const { service, redis, logger: log } = draftService();

    redis.hgetall.mockResolvedValueOnce({});
    await expect(service.getCachedSubmission('es-A', 'stu-1')).resolves.toBeNull();

    redis.hgetall.mockResolvedValueOnce({
      'qid:q1': '{"questionId":"q1","answer":"A"}',
      'qid:q2': '{"questionId":"q2","answer":["A","C"]}',
    });
    await expect(service.getCachedSubmission('es-A', 'stu-1')).resolves.toEqual({
      answers: [{ questionId: 'q1', answer: 'A' }, { questionId: 'q2', answer: ['A', 'C'] }],
    });

    redis.hgetall.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    await expect(service.getCachedSubmission('es-A', 'stu-1')).resolves.toBeNull();
    expect(log.warn).toHaveBeenCalled();
  });

  it('UT-ATT002-06: saveDraft ghi hmset theo qid (phần tử sau ghi đè), đặt TTL khi > 0', async () => {
    const key = 'exam:draft:es-A:stu-1';
    const changes = [{ questionId: 'q1', answer: 'B' }, { answer: 'C' }, { questionId: 'q1', answer: 'D' }];

    let ctx = draftService();
    await ctx.service.saveDraft('es-A', 'stu-1', changes, 3600);
    expect(ctx.redis.hmset).toHaveBeenCalledWith(key, { 'qid:q1': '{"questionId":"q1","answer":"D"}' });
    expect(ctx.redis.expire).toHaveBeenCalledWith(key, 3600);

    ctx = draftService();
    await ctx.service.saveDraft('es-A', 'stu-1', [], 3600);
    expect(ctx.redis.hmset).not.toHaveBeenCalled();
    expect(ctx.redis.expire).not.toHaveBeenCalled();

    ctx = draftService();
    await ctx.service.saveDraft('es-A', 'stu-1', changes, 0);
    expect(ctx.redis.hmset).toHaveBeenCalledTimes(1);
    expect(ctx.redis.expire).not.toHaveBeenCalled();
  });

  it('UT-ATT002-07: Thứ tự đề sau F5 (getExamContent) giống thứ tự lúc vào thi (BR-ATT-002-01)', async () => {
    const atJoin = ExamShuffleHelper.generateExamVariants(sampleParts(), ['101', '102'])[1];
    const { service } = examServiceWith(() => ({ examId: 'exam-A', parts: sampleParts() }));

    const afterReload = await service.getExamContent('att-1', 'exam-A');

    expect(orderOf(afterReload.parts)).toEqual(orderOf(atJoin.parts));
  });
});
