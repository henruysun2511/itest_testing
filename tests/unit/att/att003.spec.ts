import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExamDraftService } from 'modules/exam-draft/services/exam-draft.service';
import { SaveDraftDto } from 'modules/exam-attempt/dtos/save-draft.dto';
import { StudentAnswerNormalizer } from 'modules/student-answer/utils/student-answer-normalizer';
import { ExamAttemptController } from 'modules/exam-attempt/controllers/exam-attempt.controller';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { createExamAttemptService, logger } from './att.helper';

const examSessionId = '8f3adf6c-1c97-4f51-a909-91e1d6d7242a';
const todayAt8 = () => new Date('2026-12-04T08:00:00Z');

function draftService() {
  const redis = { hmset: jest.fn(), expire: jest.fn(), hgetall: jest.fn() };
  return { service: new ExamDraftService(redis as any, logger() as any), redis };
}

describe('ATT003 - Unit Tests (FR-ATT-003: Lưu nháp bài làm)', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T08:30:00Z'));
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-ATT003-01: saveDraft với changes rỗng không ghi Redis', async () => {
    const { service, examSessionService, examDraftService, redisService } = createExamAttemptService();
    examSessionService.findById.mockResolvedValue({ status: 'IN_PROGRESS', date: todayAt8(), duration: 60 });

    await expect(service.saveDraft(examSessionId, 'SV A', [])).resolves.toBeUndefined();
    expect(examDraftService.saveDraft).not.toHaveBeenCalled();
    expect(redisService.expire).not.toHaveBeenCalled();
  });

  it('UT-ATT003-02: ExamDraftService.saveDraft bỏ qua toàn bộ phần tử không hợp lệ', async () => {
    const { service, redis } = draftService();
    const changes: any[] = [null, 'A', { answer: 'B' }, { questionId: ' ', answer: 'C' }, { questionId: 123, answer: 'D' }];

    await expect(service.saveDraft(examSessionId, 'stu-A', changes, 9000)).resolves.toBeUndefined();
    expect(redis.hmset).not.toHaveBeenCalled();
    expect(redis.expire).not.toHaveBeenCalled();
  });

  it('UT-ATT003-03: hmset dùng khóa qid đã trim, giá trị giữ nguyên nội dung gốc', async () => {
    const { service, redis } = draftService();
    const key = `exam:draft:${examSessionId}:stu-A`;

    await service.saveDraft(
      examSessionId,
      'stu-A',
      [{ questionId: 'q1', answer: 'A' }, { questionId: 'q2', answer: ['A', 'C'] }, { questionId: ' q1 ', answer: 'B' }],
      9000,
    );

    expect(redis.hmset).toHaveBeenCalledTimes(1);
    expect(redis.hmset).toHaveBeenCalledWith(key, {
      'qid:q1': '{"questionId":" q1 ","answer":"B"}',
      'qid:q2': '{"questionId":"q2","answer":["A","C"]}',
    });
    expect(redis.expire).toHaveBeenCalledWith(key, 9000);
  });

  it('UT-ATT003-04: Từ chối lưu nháp khi ca thi không IN_PROGRESS hoặc mã ca thi rỗng', async () => {
    const changes = [{ questionId: 'q1', answer: 'A' }];
    for (const session of [null, { status: 'PAUSE' }, { status: 'FINISHED' }, { status: 'NOT_STARTED' }]) {
      const { service, examSessionService, examDraftService } = createExamAttemptService();
      examSessionService.findById.mockResolvedValue(session);
      await expect(service.saveDraft(examSessionId, 'stu-A', changes)).rejects.toThrow(new NotFoundException('Phiên thi không tồn tại'));
      expect(examDraftService.saveDraft).not.toHaveBeenCalled();
    }

    const { service, examSessionService, examDraftService } = createExamAttemptService();
    await expect(service.saveDraft('', 'stu-A', changes)).rejects.toThrow(new BadRequestException('Mã ca thi không được để trống'));
    expect(examSessionService.findById).not.toHaveBeenCalled();
    expect(examDraftService.saveDraft).not.toHaveBeenCalled();
  });

  it('UT-ATT003-05: Ràng buộc SaveDraftDto', async () => {
    const errorsOf = async (plain: object) => validate(plainToInstance(SaveDraftDto, plain));
    const constraintOf = async (plain: object, prop: string) => (await errorsOf(plain)).find((e) => e.property === prop)?.constraints;

    expect(await constraintOf({ examSessionId: 'abc', changes: [] }, 'examSessionId')).toHaveProperty('isUuid');
    expect(await constraintOf({ examSessionId, changes: 'A' }, 'changes')).toHaveProperty('isArray');
    expect(await constraintOf({ changes: [] }, 'examSessionId')).toHaveProperty('isUuid');
    expect(await errorsOf({ examSessionId, changes: [{ questionId: 'q1', answer: 'A' }] })).toHaveLength(0);
  });

  it('UT-ATT003-06: manualSaveStudentAnswers xử lý đăng ký, nháp, lượt thi và lưu DB', async () => {
    const dto = { studentId: 'b2c3d4e5-0000-4000-8000-000000000001', studentCode: '26A4041675' };
    const draft = [{ questionId: 'q1', answer: 'A' }, { questionId: 'q2', answer: 'B' }];

    // 1: không có trong danh sách thi
    let ctx = createExamAttemptService();
    ctx.examRegistrationService.findInProgressExamSessionByStudentCode.mockResolvedValue(null);
    await expect(ctx.service.manualSaveStudentAnswers('s1', dto)).rejects.toThrow(new NotFoundException('Thí sinh không có trong danh sách thi'));

    // 2: nháp rỗng
    ctx = createExamAttemptService();
    ctx.examRegistrationService.findInProgressExamSessionByStudentCode.mockResolvedValue({ id: 'reg-1' });
    ctx.examDraftService.getDraftAnswersByKey.mockResolvedValue([]);
    await expect(ctx.service.manualSaveStudentAnswers('s1', dto)).resolves.toEqual({ count: 0 });
    expect(ctx.examAttemptRepo.findByStudentIdAndExamSessionId).not.toHaveBeenCalled();

    // 3: không có lượt thi
    ctx = createExamAttemptService();
    ctx.examRegistrationService.findInProgressExamSessionByStudentCode.mockResolvedValue({ id: 'reg-1' });
    ctx.examDraftService.getDraftAnswersByKey.mockResolvedValue(draft);
    ctx.examAttemptRepo.findByStudentIdAndExamSessionId.mockResolvedValue(null);
    await expect(ctx.service.manualSaveStudentAnswers('s1', dto)).rejects.toThrow(new NotFoundException('Không tìm thấy lượt thi của thí sinh'));

    // 4: nháp không có questionId
    ctx = createExamAttemptService();
    ctx.examRegistrationService.findInProgressExamSessionByStudentCode.mockResolvedValue({ id: 'reg-1' });
    ctx.examDraftService.getDraftAnswersByKey.mockResolvedValue([{ answer: 'A' }]);
    ctx.examAttemptRepo.findByStudentIdAndExamSessionId.mockResolvedValue({ examAttemptId: 'att-1' });
    await expect(ctx.service.manualSaveStudentAnswers('s1', dto)).resolves.toEqual({ count: 0 });
    expect(ctx.studentAnswerService.createMany).not.toHaveBeenCalled();

    // 5: lưu thành công
    ctx = createExamAttemptService();
    ctx.examRegistrationService.findInProgressExamSessionByStudentCode.mockResolvedValue({ id: 'reg-1' });
    ctx.examDraftService.getDraftAnswersByKey.mockResolvedValue(draft);
    ctx.examAttemptRepo.findByStudentIdAndExamSessionId.mockResolvedValue({ examAttemptId: 'att-1' });
    ctx.studentAnswerService.createMany.mockResolvedValue({ count: 2 });
    await expect(ctx.service.manualSaveStudentAnswers('s1', dto)).resolves.toEqual({ count: 2 });
    expect(ctx.examDraftService.getDraftAnswersByKey).toHaveBeenCalledWith(`exam:draft:s1:${dto.studentId}`);
    expect(ctx.studentAnswerService.createMany).toHaveBeenCalledWith(
      [expect.objectContaining({ examAttemptId: 'att-1', questionId: 'q1' }), expect.objectContaining({ examAttemptId: 'att-1', questionId: 'q2' })],
      true,
    );
  });

  it('UT-ATT003-07: StudentAnswerNormalizer chuẩn hóa, loại trùng và loại phần tử không hợp lệ', () => {
    const normalizer = new StudentAnswerNormalizer();
    const raw: unknown[] = [
      { questionId: 'q1', answer: ['A', 'C'] },
      { questionId: 'q1', answer: 'B' },
      { answer: 'X' },
      { questionId: 'q2', answer: null, fileUrls: ' https://cdn/a.pdf ' },
      { questionId: 'q3', answer: ['D'], fileUrls: [' https://cdn/b.png '] },
      'abc',
    ];

    expect(normalizer.normalizeAnswers(raw, 'att-1')).toEqual([
      { examAttemptId: 'att-1', questionId: 'q1', answerText: 'B', fileUrls: [] },
      { examAttemptId: 'att-1', questionId: 'q2', answerText: null, fileUrls: ['https://cdn/a.pdf'] },
      { examAttemptId: 'att-1', questionId: 'q3', answerText: JSON.stringify(['D']), fileUrls: ['https://cdn/b.png'] },
    ]);
    expect(normalizer.normalizeAnswers(null as any, 'att-1')).toEqual([]);
    expect(normalizer.normalizeAnswers([], 'att-1')).toEqual([]);
  });

  it('UT-ATT003-08: Controller lấy studentId từ token, không lấy từ body', async () => {
    const { service, examSessionService, redisService } = createExamAttemptService({ realDraftService: true });
    examSessionService.findById.mockResolvedValue({ status: 'IN_PROGRESS', date: todayAt8(), duration: 60 });
    const save = jest.spyOn(service, 'saveDraft');
    const moduleRef = await Test.createTestingModule({
      controllers: [ExamAttemptController],
      providers: [{ provide: ExamAttemptService, useValue: service }],
    }).compile();
    try {
      const controller = moduleRef.get(ExamAttemptController);
      const changes = [{ questionId: 'q1', answer: 'A', studentId: 'stu-B' }];
      await controller.saveDraft({ examSessionId, changes }, { accountId: 'acc-A', roleName: 'STUDENT', numberCode: 'stu-A' } as any);
      expect(save).toHaveBeenCalledWith(examSessionId, 'stu-A', changes);
      expect(redisService.hmset).toHaveBeenCalledTimes(1);
      expect(redisService.hmset).toHaveBeenCalledWith(`exam:draft:${examSessionId}:stu-A`, {
        'qid:q1': JSON.stringify(changes[0]),
      });
      expect(redisService.hmset.mock.calls.map(([key]) => key)).not.toContain(`exam:draft:${examSessionId}:stu-B`);
    } finally {
      await moduleRef.close();
    }
  });

  it('UT-ATT003-09: Xóa đáp án (null / []) ghi đè đúng câu, giữ nguyên câu khác', async () => {
    const hash: Record<string, string> = {
      'qid:q1': '{"questionId":"q1","answer":"A"}',
      'qid:q2': '{"questionId":"q2","answer":["B"]}',
      'qid:q3': '{"questionId":"q3","answer":"C"}',
    };
    const redis = {
      hmset: jest.fn(async (_key: string, fields: Record<string, string>) => Object.assign(hash, fields)),
      hgetall: jest.fn(async () => ({ ...hash })),
    };
    const { service, examSessionService, examDraftService } = createExamAttemptService({ realDraftService: true, redis });
    examSessionService.findById.mockResolvedValue({ status: 'IN_PROGRESS', date: todayAt8(), duration: 60 });
    const key = `exam:draft:${examSessionId}:stu-A`;

    await service.saveDraft(examSessionId, 'stu-A', [{ questionId: 'q1', answer: null }, { questionId: 'q2', answer: [] }]);

    expect(redis.hmset).toHaveBeenCalledWith(key, {
      'qid:q1': '{"questionId":"q1","answer":null}',
      'qid:q2': '{"questionId":"q2","answer":[]}',
    });
    const reread = await examDraftService.getDraftAnswersByKey(key);
    expect(reread).toEqual(
      expect.arrayContaining([
        { questionId: 'q1', answer: null },
        { questionId: 'q2', answer: [] },
        { questionId: 'q3', answer: 'C' },
      ]),
    );
  });
});
