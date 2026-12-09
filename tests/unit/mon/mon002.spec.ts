import { BadRequestException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SAFE_MESSAGES } from 'common/constants';
import { VerifyFacePeriodicallyDto } from 'modules/exam-attempt/dtos/verify-face-periodically.dto';
import { FaceVerificationService } from 'modules/face-verification/services/face-verification.service';
import { FaceVerificationProducer } from 'modules/queue/producers/face-verification.producer';
import { FaceVerificationProcessor } from 'modules/workers/face-verification.processor';
import { createExamAttemptService, logger } from '../att/att.helper';

const user = { accountId: 'acc-sv01', numberCode: 'stu-1' };
const dto = { examAttemptId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', occurredAt: '2026-03-14T01:30:00Z' } as any;
const fileOf = (size: number, content = 'x') => ({ buffer: Buffer.from(content), size }) as any;

function processor() {
  const profileService = { getFaceEmbeddingByAccountId: jest.fn().mockResolvedValue(Array.from({ length: 128 }, (_, i) => i / 128)) };
  const faceVerificationService = { verifyFace: jest.fn() };
  const examAttemptService = { reportFraud: jest.fn().mockResolvedValue({}) };
  const log = logger();
  const proc = new FaceVerificationProcessor(profileService as any, faceVerificationService as any, {} as any, {} as any, examAttemptService as any, log as any);
  const job = { data: { examAttemptId: 'att-1', accountId: 'acc-sv01', imageBuffer: Buffer.from('img').toString('base64'), occurredAt: '2026-03-14T01:30:00.000Z' } } as any;
  return { proc, job, profileService, faceVerificationService, examAttemptService, logger: log };
}

describe('MON002 - Unit Tests (FR-MON-002: Xác thực khuôn mặt định kỳ)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('UT-MON002-01: Thiếu ảnh hoặc ảnh vượt 50 KB thì bỏ qua, không đưa vào hàng đợi', async () => {
    let ctx = createExamAttemptService();
    await expect(ctx.service.verifyFacePeriodically(undefined as any, user, dto)).resolves.toBeUndefined();
    expect(ctx.logger.warn.mock.calls[0][0]).toMatch(/^Thiếu ảnh - accountId:/);
    expect(ctx.faceVerificationQueue.faceVerification).not.toHaveBeenCalled();
    expect(ctx.examAttemptRepo.findById).not.toHaveBeenCalled();

    for (const size of [51199, 51200]) {
      ctx = createExamAttemptService();
      ctx.examAttemptRepo.findById.mockResolvedValue({ status: 'IN_PROGRESS', studentId: user.numberCode, examSessionId: 'session-1' });
      await expect(ctx.service.verifyFacePeriodically(fileOf(size), user, dto)).resolves.toBeUndefined();
      expect(ctx.faceVerificationQueue.faceVerification).toHaveBeenCalledTimes(1);
    }

    ctx = createExamAttemptService();
    await expect(ctx.service.verifyFacePeriodically(fileOf(51201), user, dto)).resolves.toBeUndefined();
    expect(ctx.logger.warn.mock.calls[0][0]).toMatch(/^File too large: 51201 bytes/);
    expect(ctx.faceVerificationQueue.faceVerification).not.toHaveBeenCalled();
    expect(ctx.examAttemptRepo.findById).not.toHaveBeenCalled();
  });

  it('UT-MON002-02: Lượt thi không tồn tại / không IN_PROGRESS thì bỏ qua êm, ghi warn', async () => {
    for (const attempt of [null, { status: 'COMPLETED' }, { status: 'PAUSE' }, { status: 'DISCONNECTED' }]) {
      const { service, examAttemptRepo, faceVerificationQueue, logger: log } = createExamAttemptService();
      examAttemptRepo.findById.mockResolvedValue(attempt);

      await expect(service.verifyFacePeriodically(fileOf(30 * 1024), user, dto)).resolves.toBeUndefined();

      expect(faceVerificationQueue.faceVerification).not.toHaveBeenCalled();
      expect(log.warn).toHaveBeenCalledWith(`Skip verification — accountId: acc-sv01: ${SAFE_MESSAGES.ACCESS_DENIED}`);
    }
  });

  it('UT-MON002-03: Ảnh hợp lệ được đưa vào hàng đợi đúng payload và trả về ngay', async () => {
    const { service, examAttemptRepo, faceVerificationQueue, logger: log } = createExamAttemptService();
    examAttemptRepo.findById.mockResolvedValue({ status: 'IN_PROGRESS', studentId: user.numberCode, examSessionId: 'session-1' });
    const file = fileOf(20480, 'fake-jpeg');

    await expect(service.verifyFacePeriodically(file, user, dto)).resolves.toBeUndefined();

    expect(faceVerificationQueue.faceVerification).toHaveBeenCalledTimes(1);
    expect(faceVerificationQueue.faceVerification).toHaveBeenCalledWith({
      examAttemptId: dto.examAttemptId,
      accountId: 'acc-sv01',
      imageBuffer: file.buffer.toString('base64'),
      occurredAt: dto.occurredAt,
    });
    expect(log.log).toHaveBeenCalledWith(expect.stringContaining('Face check queued'));
  });

  it('UT-MON002-04: Lỗi hàng đợi không làm gián đoạn bài thi và không tạo vi phạm', async () => {
    const { service, examAttemptRepo, faceVerificationQueue, fraudDetailService, prisma, sse, logger: log } = createExamAttemptService();
    examAttemptRepo.findById.mockResolvedValue({ status: 'IN_PROGRESS', studentId: user.numberCode, examSessionId: 'session-1' });
    const error = new Error('Redis connection refused');
    faceVerificationQueue.faceVerification.mockRejectedValue(error);

    await expect(service.verifyFacePeriodically(fileOf(20480), user, dto)).resolves.toBeUndefined();

    expect(log.error).toHaveBeenCalledWith('Failed to queue face verification — accountId: acc-sv01', error);
    expect(fraudDetailService.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(sse.notifyFaceVerificationUnavailable).toHaveBeenCalledWith('session-1', { studentId: user.numberCode, examAttemptId: dto.examAttemptId });
  });

  it('UT-MON002-05: Kết quả CONFIRMED / NEEDS_REVIEW không ghi vi phạm', async () => {
    const { proc, job, faceVerificationService, examAttemptService, logger: log } = processor();

    faceVerificationService.verifyFace.mockResolvedValueOnce({ status: 'CONFIRMED', distance: 0.31 });
    await proc.process(job);
    expect(log.log).toHaveBeenCalledWith(expect.stringContaining('Face matched'));

    faceVerificationService.verifyFace.mockResolvedValueOnce({ status: 'NEEDS_REVIEW', distance: 0.52 });
    await proc.process(job);
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining('Face needs review'));

    expect(examAttemptService.reportFraud).not.toHaveBeenCalled();
  });

  it('UT-MON002-06: Kết quả REJECTED ghi vi phạm FACE_MISMATCH với occurredAt từ job', async () => {
    const { proc, job, faceVerificationService, examAttemptService, logger: log } = processor();
    faceVerificationService.verifyFace.mockResolvedValue({ status: 'REJECTED', distance: 0.78 });

    await proc.process(job);

    expect(examAttemptService.reportFraud).toHaveBeenCalledTimes(1);
    expect(examAttemptService.reportFraud).toHaveBeenCalledWith('att-1', 'FACE_MISMATCH', '2026-03-14T01:30:00.000Z');
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining('Face mismatch'));
  });

  it('UT-MON002-07: Không có ảnh đăng ký thì bỏ qua; lỗi dịch vụ AI được ném lại để BullMQ thử lại', async () => {
    for (const embedding of [null, []]) {
      const { proc, job, profileService, faceVerificationService, examAttemptService, logger: log } = processor();
      profileService.getFaceEmbeddingByAccountId.mockResolvedValue(embedding);
      await expect(proc.process(job)).resolves.toBeUndefined();
      expect(log.warn).toHaveBeenCalledWith(expect.stringContaining('No face embedding found'));
      expect(faceVerificationService.verifyFace).not.toHaveBeenCalled();
      expect(examAttemptService.reportFraud).not.toHaveBeenCalled();
    }

    const { proc, job, faceVerificationService, examAttemptService } = processor();
    const error = new BadRequestException('Failed to verify face with AI service');
    faceVerificationService.verifyFace.mockRejectedValue(error);
    await expect(proc.process(job)).rejects.toBe(error);
    expect(examAttemptService.reportFraud).not.toHaveBeenCalled();
  });

  it('UT-MON002-08: FaceVerificationService.verifyFace ánh xạ phản hồi / lỗi dịch vụ AI', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const http = { post: jest.fn() };
    const log = logger();
    const service = new FaceVerificationService(http as any, log as any);
    const file = { buffer: Buffer.from('img') } as any;
    const embedding = [0.1, 0.2];
    const run = () => service.verifyFace(file, embedding);

    await expect(service.verifyFace({} as any, embedding)).rejects.toThrow(new BadRequestException('Invalid image file'));
    expect(http.post).not.toHaveBeenCalled();

    http.post.mockReturnValueOnce(of({ data: { success: false, message: 'No face detected' } }));
    await expect(run()).rejects.toThrow(new BadRequestException('No face detected'));
    expect(log.error).not.toHaveBeenCalled();

    http.post.mockReturnValueOnce(of({ data: { success: false } }));
    await expect(run()).rejects.toThrow(new BadRequestException('Face verification failed'));

    http.post.mockReturnValueOnce(throwError(() => ({ response: { status: 422, data: { detail: 'invalid image' } } })));
    await expect(run()).rejects.toThrow(new BadRequestException('invalid image'));
    expect(log.error).not.toHaveBeenCalled();

    http.post.mockReturnValueOnce(throwError(() => ({ response: { status: 500, data: { message: 'Model error' } } })));
    await expect(run()).rejects.toThrow(new BadRequestException('Model error'));
    expect(log.error).toHaveBeenCalledTimes(1);

    const netErr = { message: 'ECONNREFUSED' };
    http.post.mockReturnValueOnce(throwError(() => netErr));
    await expect(run()).rejects.toThrow(new BadRequestException('Failed to verify face with AI service'));
    expect(log.error).toHaveBeenLastCalledWith('Face verification failed: ECONNREFUSED', netErr);

    http.post.mockReturnValueOnce(of({ data: { success: true, matched: true, accuracy: 0.9, distance: 0.31, tolerance: 0.45, status: 'CONFIRMED' } }));
    await expect(run()).resolves.toEqual({
      match: true, accuracy: 0.9, distance: 0.31, tolerance: 0.45, status: 'CONFIRMED', message: 'Face verification success',
    });
  });

  it('UT-MON002-09: Ràng buộc VerifyFacePeriodicallyDto', async () => {
    const valid = { examAttemptId: '550e8400-e29b-41d4-a716-446655440000', occurredAt: '2026-03-14T01:30:00.000Z' };
    const constraintsOf = async (plain: object, prop: string) =>
      (await validate(plainToInstance(VerifyFacePeriodicallyDto, plain))).find((e) => e.property === prop)?.constraints;

    expect(await constraintsOf({ ...valid, examAttemptId: 'abc' }, 'examAttemptId')).toHaveProperty('isUuid');
    const empty = await constraintsOf({ ...valid, examAttemptId: '' }, 'examAttemptId');
    expect(empty).toHaveProperty('isNotEmpty');
    expect(empty).toHaveProperty('isUuid');

    for (const occurredAt of ['not-a-date', '']) {
      expect(Object.keys((await constraintsOf({ ...valid, occurredAt }, 'occurredAt')) ?? {})).toEqual(['isDate']);
    }
    const missing = await constraintsOf({ examAttemptId: valid.examAttemptId }, 'occurredAt');
    expect(missing).toHaveProperty('isNotEmpty');
    expect(missing).toHaveProperty('isDate');

    expect(await validate(plainToInstance(VerifyFacePeriodicallyDto, valid))).toHaveLength(0);
  });

  it('UT-MON002-10: Producer đẩy job face-verification với cấu hình thử lại', async () => {
    const queue = { client: Promise.resolve({status:'ready'}), add: jest.fn().mockResolvedValue(undefined) };
    const payload = { examAttemptId: 'att-1', accountId: 'acc-sv01', occurredAt: '2026-03-14T01:30:00Z', imageBuffer: 'aW1n' } as any;

    await new FaceVerificationProducer(queue as any).faceVerification(payload);

    expect(queue.add).toHaveBeenCalledTimes(1);
    expect(queue.add).toHaveBeenCalledWith('face-verification', payload, {
      attempts: 2, backoff: { type: 'fixed', delay: 3000 }, removeOnComplete: true, removeOnFail: true,
    });
  });

  it('UT-MON002-12: Không ghi ảnh khi Redis chưa sẵn sàng', async () => {
    const queue = { client: Promise.resolve({status:'reconnecting'}), add: jest.fn() };
    await expect(new FaceVerificationProducer(queue as any).faceVerification({} as any)).rejects.toThrow('Face verification queue unavailable');
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('UT-MON002-13: Không gửi ảnh vào lượt thi của tài khoản khác', async () => {
    const {service, examAttemptRepo, faceVerificationQueue, sse} = createExamAttemptService();
    examAttemptRepo.findById.mockResolvedValue({status:'IN_PROGRESS',studentId:'other-student',examSessionId:'session-1'});
    await service.verifyFacePeriodically(fileOf(20480),user,dto);
    expect(faceVerificationQueue.faceVerification).not.toHaveBeenCalled();
    expect(sse.notifyFaceVerificationUnavailable).not.toHaveBeenCalled();
  });

  it('UT-MON002-11: Lượt thi đã kết thúc khi ghi vi phạm thì job kết thúc êm, không thử lại', async () => {
    const { proc, job, faceVerificationService, examAttemptService } = processor();
    faceVerificationService.verifyFace.mockResolvedValue({ status: 'REJECTED', distance: 0.8 });
    examAttemptService.reportFraud.mockRejectedValue(new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED));

    await expect(proc.process(job)).resolves.toBeUndefined();
    expect(faceVerificationService.verifyFace).toHaveBeenCalledTimes(1);
  });
});
