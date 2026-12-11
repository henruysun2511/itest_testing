import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AccountStatusType, ExamSessionStatus, ProctoringHandleType } from 'generated/prisma/enums';
import { SAFE_MESSAGES } from 'common/constants';
import { AccountService } from 'modules/account/services/account.service';
import { ExamSessionHandlingService } from 'modules/exam-session-handling/services/exam-session-handling.service';
import { ExamSessionTeacherService } from 'modules/exam-session-teacher/services/exam-session-teacher.service';
import { ResultService } from 'modules/result/services/result.service';

describe('NFR-SEC / 009 — Kiểm thử đơn vị kiểm soát đặc quyền, giám thị & chống IDOR', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC009-01: chặn tự khóa tài khoản (INACTIVE) và từ chối trạng thái ngoài ACTIVE/INACTIVE', async () => {
    const accountRepo = { update: jest.fn().mockResolvedValue({ status: 'ACTIVE' }) };
    const service = new AccountService(accountRepo as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);

    await expect(service.changeStatus('adm1', AccountStatusType.INACTIVE, 'adm1')).rejects.toThrow(
      new BadRequestException('Không thể khóa tài khoản của chính mình')
    );
    await expect(service.changeStatus('sv1', 'DELETED' as any, 'adm1')).rejects.toThrow(
      new BadRequestException('Trạng thái không hợp lệ')
    );
    expect(accountRepo.update).not.toHaveBeenCalled();

    await service.changeStatus('sv1', AccountStatusType.INACTIVE, 'adm1');
    await service.changeStatus('adm1', AccountStatusType.ACTIVE, 'adm1');
    expect(accountRepo.update).toHaveBeenCalledTimes(2);
  });

  it('UT-SEC009-02: từ chối tự xóa chính mình hoặc xóa ADMIN hoạt động duy nhất', async () => {
    const accountRepo = {
      findById: jest.fn().mockResolvedValue({ accountId: 'adm1', role: { roleName: 'ADMIN' } }),
      update: jest.fn(),
    };
    const prisma = { account: { count: jest.fn().mockResolvedValue(1) } };
    const service = new AccountService(
      accountRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      prisma as any
    );

    await expect((service as any).softDelete('adm1', 'adm1')).rejects.toThrow();
    await expect((service as any).softDelete('adm1', 'adm2')).rejects.toThrow();
    expect(accountRepo.update).not.toHaveBeenCalled();
  });

  it('UT-SEC009-03: giám thị tạo tài khoản chỉ được tạo STUDENT, bắt buộc ca thi và chặn STUDENT tạo', async () => {
    const tx = {
      account: { create: jest.fn().mockResolvedValue({ accountId: 'acc-1', password: 'h' }) },
      profile: { create: jest.fn().mockResolvedValue({}) },
      student: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)) };
    const roleService = { getRoleIdByNameOrThrow: jest.fn().mockResolvedValue('role-st') };
    const examSessionTeacherService = { validateNotFinishedInvigilatorAssignment: jest.fn().mockResolvedValue(undefined) };
    const service = new AccountService(
      {} as any,
      roleService as any,
      {} as any,
      {} as any,
      examSessionTeacherService as any,
      {} as any,
      prisma as any
    );

    const dto = { username: 'x1', password: 'Abc12345', roleName: 'ADMIN', code: 'C1' };
    await service.createByLocal({ accountId: 'gv1', roleName: 'TEACHER' } as any, dto, 'CS01');
    expect(roleService.getRoleIdByNameOrThrow).toHaveBeenCalledWith('STUDENT');

    await expect(service.createByLocal({ accountId: 'gv1', roleName: 'TEACHER' } as any, dto)).rejects.toThrow(
      new BadRequestException('Thiếu ca thi để giám thị tạo tài khoản')
    );

    prisma.$transaction.mockClear();
    const denied = service.createByLocal({ accountId: 'sv1', roleName: 'STUDENT' } as any, dto, 'CS01');
    await expect(denied).rejects.toThrow(ForbiddenException);
    await expect(denied).rejects.toMatchObject({ status: 403, message: 'Không có quyền tạo tài khoản' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-SEC009-04: ExamSessionHandlingService.create kiểm tra trạng thái ca, phân công giám thị, thí sinh và khớp examAttemptId', async () => {
    const tx = {
      examSessionHandling: { create: jest.fn().mockResolvedValue({ examSessionId: 'CS01', studentId: 'ST1', type: ProctoringHandleType.SUSPENSION }) },
      examAttempt: { update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = { $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)) };
    const sse = { notifySessionHandlingEvent: jest.fn() };
    const sessionSvc = { findStatusById: jest.fn() };
    const teacherSvc = { isTeacherAssignedToSession: jest.fn() };
    const attemptSvc = { findByStudentIdAndExamSessionId: jest.fn(), finalizeSuspendedAttempt: jest.fn().mockResolvedValue(undefined) };

    const service = new ExamSessionHandlingService(
      {} as any,
      prisma as any,
      sse as any,
      sessionSvc as any,
      teacherSvc as any,
      attemptSvc as any
    );
    const dto = { examSessionId: 'CS01', studentId: 'ST1', type: ProctoringHandleType.SUSPENSION, reason: 'Sử dụng tài liệu' };

    sessionSvc.findStatusById.mockResolvedValueOnce(ExamSessionStatus.FINISHED);
    await expect(service.create('550e8400-e29b-41d4-a716-446655440010', dto, 'gv1')).rejects.toThrow(new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED));

    sessionSvc.findStatusById.mockResolvedValue(ExamSessionStatus.IN_PROGRESS);
    teacherSvc.isTeacherAssignedToSession.mockResolvedValueOnce(false);
    await expect(service.create('550e8400-e29b-41d4-a716-446655440010', dto, 'gv1')).rejects.toThrow(new ForbiddenException(SAFE_MESSAGES.ACCESS_DENIED));

    teacherSvc.isTeacherAssignedToSession.mockResolvedValue(true);
    attemptSvc.findByStudentIdAndExamSessionId.mockResolvedValueOnce(null);
    await expect(service.create('550e8400-e29b-41d4-a716-446655440010', dto, 'gv1')).rejects.toThrow(
      new NotFoundException('Thí sinh không thuộc ca thi này')
    );

    attemptSvc.findByStudentIdAndExamSessionId.mockResolvedValue({ examAttemptId: '550e8400-e29b-41d4-a716-446655440010' });
    await service.create('550e8400-e29b-41d4-a716-446655440010', dto, 'gv1');
    expect(tx.examAttempt.update).not.toHaveBeenCalled();
    expect(attemptSvc.finalizeSuspendedAttempt).toHaveBeenCalledWith('CS01', {
      examAttemptId: '550e8400-e29b-41d4-a716-446655440010',
    });

    tx.examAttempt.update.mockClear();
    await expect(service.create('550e8400-e29b-41d4-a716-446655440099', dto, 'gv1')).rejects.toThrow();
    expect(tx.examAttempt.update).not.toHaveBeenCalled();
  });

  it('UT-SEC009-05: ExamSessionTeacherService.validateInvigilatorAssignment bao phủ 5 nhánh xác minh phân công', async () => {
    const repo = { findInvigilatorAssignment: jest.fn(), findExamSessionStatusById: jest.fn() };
    const teacherSvc = { findTeacherIdByAccountId: jest.fn() };
    const service = new ExamSessionTeacherService(repo as any, teacherSvc as any);

    repo.findInvigilatorAssignment.mockResolvedValueOnce({ id: 'a1' });
    await expect(service.validateInvigilatorAssignment('CS01', 'gv1')).resolves.toBeUndefined();

    repo.findInvigilatorAssignment.mockResolvedValue(null);
    repo.findExamSessionStatusById.mockResolvedValueOnce(null);
    teacherSvc.findTeacherIdByAccountId.mockResolvedValueOnce(null);
    await expect(service.validateInvigilatorAssignment('CS01', 'gv1')).rejects.toThrow(
      new NotFoundException('Ca thi không tồn tại')
    );

    repo.findExamSessionStatusById.mockResolvedValueOnce({ status: ExamSessionStatus.FINISHED });
    teacherSvc.findTeacherIdByAccountId.mockResolvedValueOnce('t1');
    await expect(
      service.validateInvigilatorAssignment('CS01', 'gv1', {
        statusFilter: { type: 'exclude', statuses: [ExamSessionStatus.FINISHED] },
      })
    ).rejects.toThrow(new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED));

    repo.findExamSessionStatusById.mockResolvedValueOnce({ status: ExamSessionStatus.IN_PROGRESS });
    teacherSvc.findTeacherIdByAccountId.mockResolvedValueOnce(null);
    await expect(service.validateInvigilatorAssignment('CS01', 'gv1')).rejects.toThrow(
      new ForbiddenException('Người dùng không phải giám thị')
    );

    repo.findExamSessionStatusById.mockResolvedValueOnce({ status: ExamSessionStatus.IN_PROGRESS });
    teacherSvc.findTeacherIdByAccountId.mockResolvedValueOnce('t1');
    await expect(service.validateInvigilatorAssignment('CS01', 'gv1')).rejects.toThrow(
      new ForbiddenException('Giám thị không thuộc ca thi này')
    );
  });

  it('UT-SEC009-06: ResultService.getResultById chống IDOR khi sinh viên truy vấn kết quả của sinh viên khác', async () => {
    const resultRepo = {
      findOneById: jest.fn().mockResolvedValue({
        resultId: 'res-cua-stu-02',
        examAttempt: { studentId: 'stu-02', examSession: null, student: null },
      }),
    };
    const service = new ResultService({} as any, resultRepo as any);
    const account = { accountId: 'acc-1', numberCode: 'stu-01', roleName: 'STUDENT' } as any;

    await expect((service as any).getResultById('res-cua-stu-02', account)).rejects.toThrow(
      new NotFoundException(SAFE_MESSAGES.NOT_FOUND)
    );
    expect(resultRepo.findOneById).toHaveBeenCalledWith('res-cua-stu-02');
  });
});
