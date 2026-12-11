import { BadRequestException, HttpException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamShuffleHelper } from 'shared/helpers/exam-shuff.helper';
import { FaceVerificationService } from 'modules/face-verification/services/face-verification.service';
import { ExamSessionRepository } from 'modules/exam-session/repositories/exam-session.repository';
import {
  createExamSessionService, joinContext, logger, orderOf, questionIds, sampleParts, sessionDetail,
} from './att.helper';

const optionsOf = (parts: any[]) =>
  Object.fromEntries(parts.flatMap((p) => p.questionGroup.flatMap((g: any) => g.questions.map((q: any) => [q.questionId, q.options]))));

describe('ATT001 - Unit Tests (FR-ATT-001: Vào ca thi / sinh đề)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-ATT001-01: Sinh đúng biến thể theo mã đề, mã đầu giữ nguyên, các mã sau xác định và không đổi đề gốc', () => {
    const parts = sampleParts();
    const snapshot = JSON.parse(JSON.stringify(parts));
    const examCodes = ['101', '102', '103'];

    const first = ExamShuffleHelper.generateExamVariants(parts, examCodes);
    const second = ExamShuffleHelper.generateExamVariants(parts, examCodes);

    expect(first.map((v) => v.examCode)).toEqual(examCodes);
    expect(first[0].parts).toEqual(snapshot);
    for (const i of [1, 2]) {
      expect(second[i]).toEqual(first[i]);
      expect(orderOf(first[i].parts)).not.toEqual(orderOf(snapshot));
    }
    for (const v of first) {
      expect(optionsOf(v.parts)).toEqual(optionsOf(snapshot));
      expect(new Set(questionIds(v.parts))).toEqual(new Set(questionIds(snapshot)));
    }
    expect(parts).toEqual(snapshot);
  });

  it('UT-ATT001-02: shuffleExam xác định theo seed, an toàn với nhóm rỗng / phần không có nhóm', () => {
    const base = sampleParts();
    const clone = () => JSON.parse(JSON.stringify(base));

    const r1 = ExamShuffleHelper.shuffleExam(clone(), '102');
    const r2 = ExamShuffleHelper.shuffleExam(clone(), '102');
    expect(r1).toEqual(r2);
    expect(questionIds(r1)).toHaveLength(16);
    expect(optionsOf(r1)).toEqual(optionsOf(base));

    const withEmptyGroup = clone();
    withEmptyGroup[0].questionGroup[0].questions = [];
    expect(() => ExamShuffleHelper.shuffleExam(withEmptyGroup, '102')).not.toThrow();
    expect(questionIds(withEmptyGroup)).toHaveLength(12);

    const withoutGroup = clone();
    withoutGroup[1].questionGroup = undefined;
    expect(() => ExamShuffleHelper.shuffleExam(withoutGroup, '102')).not.toThrow();
    expect(questionIds(withoutGroup)).toHaveLength(8);
  });

  it('UT-ATT001-03: Vào lại ca thi (DISCONNECTED) giữ nguyên thứ tự đề như lần vào đầu (BR-ATT-001-05)', async () => {
    for (const [examCode, random] of [['101', 0], ['102', 0.6]] as const) {
      const { service, examSessionRepo, examAttemptService } = createExamSessionService();
      jest.spyOn(Math, 'random').mockReturnValue(random);
      examAttemptService.create.mockResolvedValue({ examAttemptId: 'att-1' });

      examSessionRepo.findDetailWithStudent.mockResolvedValueOnce(sessionDetail());
      const firstJoin = await service.joinExamSession('s1', joinContext);
      expect(firstJoin.examDetail.examCode).toBe(examCode);

      examSessionRepo.findDetailWithStudent.mockResolvedValueOnce(
        sessionDetail({
          examAttempts: [{ examAttemptId: 'att-1', studentId: 'stu-A', status: 'DISCONNECTED', examId: 'exam-A', examCode }],
        }),
      );
      const secondJoin: any = await service.joinExamSession('s1', joinContext);

      expect(orderOf(secondJoin.examDetail.parts)).toEqual(orderOf(firstJoin.examDetail.parts));
    }
  });

  it('UT-ATT001-04: Kiểm tra đăng ký dự thi — phân biệt NotFound/BadRequest, so sánh mã SV không phân biệt hoa thường', async () => {
    const cases: Array<[string, any[], any]> = [
      ['a', [], NotFoundException],
      ['b', [{ studentCode: '26A4041675', status: 'REGISTERED', isAccessGranted: false }], BadRequestException],
      ['c', [{ studentCode: '26A4041675', status: 'BLOCKED', isAccessGranted: true }], NotFoundException],
      ['d', [{ studentCode: '26A4041675', status: 'CANCELLED', isAccessGranted: true }], NotFoundException],
    ];
    for (const [, examRegistrations, ErrorType] of cases) {
      const { service, examSessionRepo, examAttemptService } = createExamSessionService();
      examSessionRepo.findDetailWithStudent.mockResolvedValue(sessionDetail({ examRegistrations }));
      const err = await service.joinExamSession('s1', joinContext).catch((e) => e);
      expect(err).toBeInstanceOf(ErrorType);
      expect(err.message).toBe(ErrorType === NotFoundException ? SAFE_MESSAGES.NOT_FOUND : SAFE_MESSAGES.ACCESS_DENIED);
      expect(examAttemptService.create).not.toHaveBeenCalled();
    }

    const { service, examSessionRepo, examAttemptService } = createExamSessionService();
    jest.spyOn(Math, 'random').mockReturnValue(0);
    examAttemptService.create.mockResolvedValue({ examAttemptId: 'att-1' });
    examSessionRepo.findDetailWithStudent.mockResolvedValue(
      sessionDetail({ examRegistrations: [{ studentCode: '26a4041675', status: 'REGISTERED', isAccessGranted: true }] }),
    );
    await expect(service.joinExamSession('s1', joinContext)).resolves.toMatchObject({ examAttemptId: 'att-1' });
    expect(examAttemptService.create).toHaveBeenCalledTimes(1);
  });

  it('UT-ATT001-05: Xác thực khuôn mặt khi ca thi yêu cầu camera', async () => {
    const file = { buffer: Buffer.from('img'), originalname: 'face.jpg', mimetype: 'image/jpeg' } as any;
    const setup = () => {
      const ctx = createExamSessionService();
      jest.spyOn(Math, 'random').mockReturnValue(0);
      ctx.examSessionRepo.findDetailWithStudent.mockResolvedValue(sessionDetail({ isCameraRequired: true }));
      ctx.profileService.getFaceEmbeddingByAccountId.mockResolvedValue([0.1, 0.2, 0.3]);
      ctx.examAttemptService.create.mockResolvedValue({ examAttemptId: 'att-1' });
      return ctx;
    };

    // a: không có ảnh
    let ctx = setup();
    await expect(ctx.service.joinExamSession('s1', joinContext)).rejects.toThrow(
      new BadRequestException('Ảnh xác thực khuôn mặt là bắt buộc'),
    );

    // b: chưa đăng ký embedding
    ctx = setup();
    ctx.profileService.getFaceEmbeddingByAccountId.mockResolvedValue([]);
    await expect(ctx.service.joinExamSession('s1', joinContext, file)).rejects.toThrow(
      new BadRequestException('Tài khoản chưa đăng kí ảnh cá nhân'),
    );

    // c: khuôn mặt không khớp
    ctx = setup();
    ctx.faceVerificationService.verifyFace.mockResolvedValue({ match: false });
    await expect(ctx.service.joinExamSession('s1', joinContext, file)).rejects.toThrow(
      new BadRequestException('Khuôn mặt không hợp lệ'),
    );
    expect(ctx.examRegistrationService.updateByStudentCodeAndExamSessionId).toHaveBeenCalledWith('s1', '26A4041675', {
      faceVerificationResult: 'FAILED',
    });
    expect(ctx.examAttemptService.create).not.toHaveBeenCalled();

    // d: khuôn mặt khớp
    ctx = setup();
    ctx.faceVerificationService.verifyFace.mockResolvedValue({ match: true });
    await expect(ctx.service.joinExamSession('s1', joinContext, file)).resolves.toMatchObject({ examAttemptId: 'att-1' });
    expect(ctx.examRegistrationService.updateByStudentCodeAndExamSessionId).toHaveBeenCalledWith('s1', '26A4041675', {
      faceVerificationResult: 'PASSED',
    });
    expect(ctx.examAttemptService.create).toHaveBeenCalledTimes(1);
  });

  it('UT-ATT001-06: FaceVerificationService.verifyFace xử lý phản hồi / lỗi từ dịch vụ AI', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const http = { post: jest.fn() };
    const service = new FaceVerificationService(http as any, logger() as any);
    const file = { buffer: Buffer.from('img'), originalname: 'face.jpg', mimetype: 'image/jpeg' } as any;
    const embedding = [0.1, 0.2];

    await expect(service.verifyFace({} as any, embedding)).rejects.toThrow(new BadRequestException('Invalid image file'));

    const failures: Array<[unknown, string]> = [
      [of({ data: { success: false, message: 'No face detected' } }), 'No face detected'],
      [throwError(() => ({ response: { status: 422, data: { detail: 'Invalid image' } } })), 'Invalid image'],
      [throwError(() => ({ response: { status: 400, data: { detail: 'Bad request' } } })), 'Bad request'],
      [throwError(() => ({ response: { status: 500, data: { message: 'Model error' } } })), 'Model error'],
      [throwError(() => ({ message: 'ECONNREFUSED' })), 'Failed to verify face with AI service'],
    ];
    for (const [response, message] of failures) {
      http.post.mockReturnValueOnce(response);
      await expect(service.verifyFace(file, embedding)).rejects.toThrow(new BadRequestException(message));
    }

    http.post.mockReturnValueOnce(of({ data: { success: true, matched: true, accuracy: 0.93 } }));
    await expect(service.verifyFace(file, embedding)).resolves.toMatchObject({ match: true, accuracy: 0.93 });
  });

  it('UT-ATT001-07: Từ chối vào thi khi đề không có mã đề hoặc bộ đề rỗng, không tạo lượt thi', async () => {
    // a: examCodes rỗng
    let ctx = createExamSessionService();
    ctx.examSessionRepo.findDetailWithStudent.mockResolvedValue(
      sessionDetail({ examDetail: { examId: 'exam-A', examCodes: [], parts: sampleParts() } }),
    );
    await expect(ctx.service.joinExamSession('s1', joinContext)).rejects.toThrow(
      new InternalServerErrorException('Đã xảy ra lỗi khi vào ca thi'),
    );
    expect(ctx.examAttemptService.create).not.toHaveBeenCalled();

    // b: bộ đề rỗng → examDetail = null; kỳ vọng ngoại lệ nghiệp vụ (không phải TypeError)
    ctx = createExamSessionService();
    ctx.examSessionRepo.findDetailWithStudent.mockResolvedValue(
      sessionDetail({ examSet: { exams: [] }, examDetail: null, randomExamId: null }),
    );
    const err = await ctx.service.joinExamSession('s1', joinContext).catch((e) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect(ctx.examAttemptService.create).not.toHaveBeenCalled();
  });

  it('UT-ATT001-08: Repository chọn đề ngẫu nhiên và truy vấn đúng include (không lấy đáp án)', async () => {
    const prisma = { examSession: { findUnique: jest.fn() } };
    const repo = new ExamSessionRepository(prisma as any);
    const exams = [{ examId: 'exam-A' }, { examId: 'exam-B' }, { examId: 'exam-C' }];

    jest.spyOn(Math, 'random').mockReturnValue(0.99);
    prisma.examSession.findUnique.mockResolvedValueOnce({ examSessionId: 'es-A', examSet: { exams } });
    const picked = await repo.findDetailWithStudent('es-A', 'stu-1', '26A4041675');
    expect(picked?.randomExamId).toBe('exam-C');

    prisma.examSession.findUnique.mockResolvedValueOnce({ examSessionId: 'es-A', examSet: { exams: [] } });
    const empty = await repo.findDetailWithStudent('es-A', 'stu-1', '26A4041675');
    expect(empty?.randomExamId).toBeNull();
    expect(empty?.examDetail).toBeNull();

    prisma.examSession.findUnique.mockResolvedValueOnce(null);
    await expect(repo.findDetailWithStudent('es-A', 'stu-1', '26A4041675')).resolves.toBeNull();

    const { include } = prisma.examSession.findUnique.mock.calls[0][0];
    expect(include.examRegistrations.where.studentCode).toEqual({ equals: '26A4041675', mode: 'insensitive' });
    expect(include.examAttempts).toMatchObject({ where: { studentId: 'stu-1' }, take: 1, orderBy: { startTime: 'desc' } });
    const questionSelect =
      include.examSet.include.exams.select.parts.select.questionGroup.select.questions.select;
    expect(questionSelect).not.toHaveProperty('answers');
  });

  it('UT-ATT001-09: Vào thi lần đầu tạo lượt thi đúng tham số rồi mới phát sự kiện STUDENT_JOINED', async () => {
    const { service, examSessionRepo, examAttemptService, sseService } = createExamSessionService();
    jest.spyOn(Math, 'random').mockReturnValue(0);
    examSessionRepo.findDetailWithStudent.mockResolvedValue(sessionDetail());
    examAttemptService.create.mockResolvedValue({ examAttemptId: 'att-1' });

    const result: any = await service.joinExamSession('s1', joinContext);

    expect(examAttemptService.create).toHaveBeenCalledWith({
      examSessionId: 's1', studentId: 'stu-A', examId: 'exam-A', examCode: '101', ip: '10.0.0.5',
    });
    expect(sseService.emitEvent).toHaveBeenCalledWith(
      expect.objectContaining({ examSessionId: 's1', type: 'STUDENT_JOINED', data: { studentId: 'stu-A', studentCode: '26A4041675' } }),
    );
    expect(sseService.emitEvent.mock.invocationCallOrder[0]).toBeGreaterThan(examAttemptService.create.mock.invocationCallOrder[0]);
    expect(result.examAttemptId).toBe('att-1');
    expect(result.examDetail.examCode).toBe('101');
  });

  it('UT-ATT001-10: Lỗi tạo lượt thi được ném ra ngoài, không phát sự kiện', async () => {
    for (const message of ['Unique constraint failed on (studentId, examSessionId)', 'DB connection lost']) {
      const { service, examSessionRepo, examAttemptService, sseService } = createExamSessionService();
      jest.spyOn(Math, 'random').mockReturnValue(0);
      examSessionRepo.findDetailWithStudent.mockResolvedValue(sessionDetail());
      examAttemptService.create.mockRejectedValue(new Error(message));

      await expect(service.joinExamSession('s1', joinContext)).rejects.toThrow(message);
      expect(sseService.emitEvent).not.toHaveBeenCalled();
    }
  });

  it('UT-ATT001-11: Từ chối vào thi khi lượt thi ở trạng thái không hợp lệ hoặc ca thi không IN_PROGRESS', async () => {
    for (const status of ['IN_PROGRESS', 'COMPLETED', 'PAUSE', 'TRANSFERRED']) {
      const { service, examSessionRepo, examAttemptService, logger: log } = createExamSessionService();
      examSessionRepo.findDetailWithStudent.mockResolvedValue(
        sessionDetail({ examAttempts: [{ examAttemptId: 'att-1', studentId: 'stu-A', status, examId: 'exam-A', examCode: '101' }] }),
      );
      const error = status === 'IN_PROGRESS' ? 'Dữ liệu đã tồn tại' : 'Bạn không thể vào ca thi này';
      await expect(service.joinExamSession('s1', joinContext)).rejects.toMatchObject({ status: status === 'IN_PROGRESS' ? 409 : 400, message: error });
      if (status !== 'IN_PROGRESS') expect(log.warn).toHaveBeenCalled();
      expect(examAttemptService.create).not.toHaveBeenCalled();
      expect(examAttemptService.update).not.toHaveBeenCalled();
    }

    for (const detail of [null, sessionDetail({ status: 'FINISHED' })]) {
      const { service, examSessionRepo, examAttemptService } = createExamSessionService();
      examSessionRepo.findDetailWithStudent.mockResolvedValue(detail);
      await expect(service.joinExamSession('s1', joinContext)).rejects.toThrow(new NotFoundException(SAFE_MESSAGES.ACCESS_DENIED));
      expect(examAttemptService.create).not.toHaveBeenCalled();
      expect(examAttemptService.update).not.toHaveBeenCalled();
    }
  });

  it('UT-ATT001-12: Vào lại khi đề cũ không còn trong bộ đề phải bị từ chối bằng ngoại lệ nghiệp vụ', async () => {
    const { service, examSessionRepo, examAttemptService } = createExamSessionService();
    examSessionRepo.findDetailWithStudent.mockResolvedValue(
      sessionDetail({
        examSet: { exams: [{ examId: 'exam-A', parts: sampleParts() }, { examId: 'exam-B', parts: sampleParts() }] },
        examAttempts: [{ examAttemptId: 'att-1', studentId: 'stu-A', status: 'DISCONNECTED', examId: 'exam-OLD', examCode: '101' }],
      }),
    );

    const err = await service.joinExamSession('s1', joinContext).catch((e) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect(examAttemptService.update).not.toHaveBeenCalled();
  });
});
