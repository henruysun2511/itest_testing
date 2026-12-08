import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import requestIp from 'request-ip';
import { SAFE_MESSAGES } from 'common/constants';
import { SetPauseStateDto } from 'modules/exam-attempt/dtos/set-pause-state.dto';
import { CreateExamSessionDto } from 'modules/exam-session/dtos/create-exam-session.dto';
import { createExamAttemptService, createExamSessionService } from './att.helper';

jest.mock('request-ip', () => ({ __esModule: true, default: { getClientIp: jest.fn() } }));

const at = (hms: string) => new Date(`2026-12-04T${hms}Z`);

describe('ATT006 - Unit Tests (FR-ATT-006: Tạm dừng / tiếp tục lượt thi)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    (requestIp.getClientIp as jest.Mock).mockReset();
    jest.useRealTimers();
  });

  it('UT-ATT006-01: pauseExamAttempt cộng dồn consumedTime đúng và thông báo PAUSE', async () => {
    jest.useFakeTimers().setSystemTime(at('09:30:00'));
    const cases: Array<[Record<string, unknown>, number]> = [
      [{ consumedTime: 600, lastResumedAt: at('09:00:00'), startTime: at('08:00:00') }, 2400],
      [{ consumedTime: 0, lastResumedAt: null, startTime: at('09:10:00') }, 1200],
      [{ consumedTime: 600, lastResumedAt: at('09:31:00'), startTime: at('08:00:00') }, 600],
      [{ consumedTime: 600, lastResumedAt: new Date(at('09:30:00').getTime() - 59_900), startTime: at('08:00:00') }, 659],
      [{ consumedTime: null, lastResumedAt: at('09:20:00'), startTime: at('08:00:00') }, 600],
    ];
    for (const [attempt, expected] of cases) {
      const { service, examAttemptRepo, sse } = createExamAttemptService();
      await service.pauseExamAttempt('s1', 'stu-A', { status: 'IN_PROGRESS', ...attempt } as any);

      expect(examAttemptRepo.updateByStudentIdAndExamSessionId).toHaveBeenCalledWith('stu-A', 's1', { status: 'PAUSE', consumedTime: expected });
      expect(sse.notifyAttemptPaused).toHaveBeenCalledWith('s1', {
        status: 'PAUSE',
        updatedAttempts: [{ studentId: 'stu-A', consumedTime: expected }],
      });
    }
  });

  it('UT-ATT006-02: setPauseState chỉ cho phép chuyển trạng thái hợp lệ', async () => {
    const matrix: Array<[boolean, string, 'pause' | 'resume' | 'reject']> = [
      [true, 'IN_PROGRESS', 'pause'], [true, 'DISCONNECTED', 'pause'], [true, 'PAUSE', 'reject'], [true, 'COMPLETED', 'reject'], [true, 'TRANSFERRED', 'reject'],
      [false, 'PAUSE', 'resume'], [false, 'DISCONNECTED', 'resume'], [false, 'IN_PROGRESS', 'reject'], [false, 'COMPLETED', 'reject'], [false, 'TRANSFERRED', 'reject'],
    ];
    for (const [isPaused, status, outcome] of matrix) {
      const { service, examAttemptRepo } = createExamAttemptService();
      const pause = jest.spyOn(service, 'pauseExamAttempt').mockResolvedValue({} as any);
      const resume = jest.spyOn(service, 'resumeExamAttempt').mockResolvedValue({} as any);
      examAttemptRepo.findByStudentIdAndExamSessionId.mockResolvedValue({ status });

      if (outcome === 'reject') {
        await expect(service.setPauseState('s1', 'stu-A', isPaused)).rejects.toThrow(new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED));
      } else {
        await service.setPauseState('s1', 'stu-A', isPaused);
      }
      expect(pause).toHaveBeenCalledTimes(outcome === 'pause' ? 1 : 0);
      expect(resume).toHaveBeenCalledTimes(outcome === 'resume' ? 1 : 0);
    }

    const { service, examAttemptRepo } = createExamAttemptService();
    examAttemptRepo.findByStudentIdAndExamSessionId.mockResolvedValue(null);
    await expect(service.setPauseState('s1', 'stu-A', true)).rejects.toThrow(NotFoundException);
  });

  it('UT-ATT006-03: resumeExamAttempt đặt IN_PROGRESS + lastResumedAt, giữ nguyên consumedTime', async () => {
    jest.useFakeTimers().setSystemTime(at('10:00:00'));
    const { service, examAttemptRepo, sse } = createExamAttemptService();

    await service.resumeExamAttempt('s1', 'stu-A', { status: 'PAUSE', consumedTime: 1800 } as any);

    expect(examAttemptRepo.updateByStudentIdAndExamSessionId).toHaveBeenCalledWith('stu-A', 's1', {
      status: 'IN_PROGRESS',
      lastResumedAt: at('10:00:00'),
    });
    expect(sse.notifyAttemptResumed).toHaveBeenCalledWith('s1', {
      status: 'IN_PROGRESS',
      updatedAttempts: [{ studentId: 'stu-A', consumedTime: 1800, lastResumedAt: at('10:00:00') }],
    });
  });

  it('UT-ATT006-04: calculateNextConsumedTime theo trạng thái lượt thi', () => {
    jest.useFakeTimers().setSystemTime(at('10:00:00'));
    const { service } = createExamAttemptService();
    const cases: Array<[Record<string, unknown>, number]> = [
      [{ status: 'IN_PROGRESS', consumedTime: 600, lastResumedAt: at('09:30:00'), startTime: at('09:00:00') }, 2400],
      [{ status: 'PAUSE', consumedTime: 1500, lastResumedAt: at('09:30:00'), startTime: at('09:00:00') }, 1500],
      [{ status: 'DISCONNECTED', consumedTime: 300, lastResumedAt: at('09:30:00'), startTime: at('09:00:00') }, 300],
      [{ status: 'IN_PROGRESS', consumedTime: null, lastResumedAt: null, startTime: at('09:50:00') }, 600],
    ];
    for (const [candidate, expected] of cases) {
      expect(service.calculateNextConsumedTime(candidate as any)).toBe(expected);
    }
  });

  it('UT-ATT006-05: SetPauseStateDto chuyển đổi chuỗi boolean và từ chối giá trị khác', async () => {
    const check = async (plain: object) => {
      const dto = plainToInstance(SetPauseStateDto, plain);
      return { dto, errors: await validate(dto) };
    };

    for (const [value, expected] of [[true, true], ['true', true], [' FALSE ', false]] as const) {
      const { dto, errors } = await check({ isPaused: value });
      expect(errors).toHaveLength(0);
      expect(dto.isPaused).toBe(expected);
    }
    for (const value of ['abc', 1]) {
      const { errors } = await check({ isPaused: value });
      expect(errors.find((e) => e.property === 'isPaused')?.constraints).toHaveProperty('isBoolean');
    }
    const { errors } = await check({});
    const constraints = errors.find((e) => e.property === 'isPaused')?.constraints;
    expect(constraints).toHaveProperty('isBoolean');
    expect(constraints).toHaveProperty('isNotEmpty');
  });

  it('UT-ATT006-06: Heartbeat khôi phục lượt DISCONNECTED phải cộng thời gian đã làm trước khi mất kết nối', async () => {
    jest.useFakeTimers().setSystemTime(at('09:50:00'));
    (requestIp.getClientIp as jest.Mock).mockReturnValue('10.0.0.5');
    const { service, redisService, examAttemptRepo, tx, sse } = createExamAttemptService();
    // Simulate persistence, not the time calculation: execute the actual disconnect handler first.
    let persisted = {
      examAttemptId: 'att-1', examSessionId: 's1', studentId: 'stu-A', status: 'IN_PROGRESS',
      consumedTime: 0, lastResumedAt: at('09:00:00'), startTime: at('09:00:00'),
      warningCount: 0, student: { studentCode: '26A4041675' },
    };
    examAttemptRepo.findById.mockImplementation(async () => ({ ...persisted }));
    examAttemptRepo.findByIdWithStudent.mockImplementation(async () => ({ ...persisted }));
    tx.fraudDetail.create.mockImplementation(async ({ data }) => ({ fraudDetailId: 'fd-1', ...data }));
    tx.examAttempt.update.mockImplementation(async ({ data }) => {
      persisted = { ...persisted, ...data };
      return { ...persisted };
    });
    examAttemptRepo.update.mockImplementation(async (_id, data) => {
      persisted = { ...persisted, ...data };
      return { ...persisted };
    });

    await (service as any).handlePresenceExpired('att-1');
    expect(tx.fraudDetail.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ examAttemptId: 'att-1', fraudType: 'NETWORK_DISRUPTION', occurredAt: at('09:50:00') }),
    }));
    expect(persisted.status).toBe('DISCONNECTED');

    // Presence has already been recreated, matching the spreadsheet's reconnect scenario.
    jest.setSystemTime(at('10:00:00'));
    redisService.get.mockResolvedValue('{"ip":"10.0.0.5"}');
    await service.heartbeat('att-1', {} as any);

    // The time may be committed at disconnect or reconnect; never include the 10 offline minutes.
    expect(persisted).toMatchObject({ status: 'IN_PROGRESS', consumedTime: 3000, lastResumedAt: at('10:00:00') });
    expect(sse.notifyAttemptResumed).toHaveBeenCalledWith('s1', expect.objectContaining({
      status: 'IN_PROGRESS',
      updatedAttempts: [expect.objectContaining({ studentId: 'stu-A', consumedTime: 3000 })],
    }));
  });

  it('UT-ATT006-07: Tạm dừng/tiếp tục ca thi từ chối khi trạng thái ca không hợp lệ', async () => {
    const cases: Array<[boolean, 'findById' | 'findStatusById', unknown, any, string]> = [
      [true, 'findById', { status: 'FINISHED' }, NotFoundException, 'Phiên thi không tồn tại'],
      [true, 'findById', null, NotFoundException, 'Phiên thi không tồn tại'],
      [false, 'findStatusById', 'IN_PROGRESS', BadRequestException, 'Trạng thái ca thi không hợp lệ'],
      [false, 'findStatusById', null, BadRequestException, 'Ca thi không tồn tại'],
    ];
    for (const [isPaused, method, value, ErrorType, message] of cases) {
      const { service, examSessionRepo, prisma } = createExamSessionService();
      examSessionRepo[method].mockResolvedValue(value);
      await expect(service.setPauseState('s1', isPaused)).rejects.toThrow(new ErrorType(message));
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
  });

  it('UT-ATT006-08: Ràng buộc duration của CreateExamSessionDto', async () => {
    const base = {
      examSessionCode: 'KTPM-2612-01', examSetId: '3f6c2a1e-8b4d-4c2a-9e1f-7a5b6c8d9e01',
      date: '2026-12-20T07:00:00Z', room: 'P.A101', isCameraRequired: false,
    };
    const durationErrors = async (duration: unknown) =>
      (await validate(plainToInstance(CreateExamSessionDto, { ...base, duration }))).find((e) => e.property === 'duration')?.constraints;

    expect(await durationErrors(0)).toHaveProperty('min');
    expect(await durationErrors(1.5)).toHaveProperty('isInt');
    expect(await durationErrors('60')).toHaveProperty('isInt');
    expect(await durationErrors(1)).toBeUndefined();
    expect(await durationErrors(180)).toBeUndefined();
  });
});
