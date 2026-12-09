import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { openSse } from '../ses/ses.sse';
import { denied, ok, useFixture } from './sec.helper';

describe('NFR-SEC009 - Integration: Nhật ký kiểm toán @AuditLog & giám thị lập biên bản vi phạm', () => {
  const fixture = useFixture();

  it('IT-SEC009-01: Ghi audit_logs cho thao tác tạo, xóa thành công (SUCCESS) và xóa không tồn tại (FAILED)', async () => {
    const f = fixture();
    const dto = { username: `${f.prefix}-sv970`, password: 'Abc12345', roleName: 'STUDENT', code: `${f.prefix}-970` };

    const createRes = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send(dto);
    const created = ok(createRes);
    f.trackAccount(created.accountId);

    const logCreate = await f.waitForAuditLog({ entityName: 'Account', action: 'CREATE', accountId: f.adminId });
    expect(logCreate).toMatchObject({
      accountId: f.adminId,
      status: 'SUCCESS',
      endpoint: expect.any(String),
    });
    expect(logCreate!.retentionDate.getTime()).toBeGreaterThan(logCreate!.createdAt.getTime());

    ok(await (await f.http('delete', `/accounts/${created.accountId}`, SEED_ACCOUNTS.ADMIN)).req);
    const logDel = await f.waitForAuditLog({ entityName: 'Account', entityId: created.accountId, action: 'Delete' });
    expect(logDel).toMatchObject({ accountId: f.adminId, status: 'SUCCESS' });

    const missingId = '00000000-0000-0000-0000-000000000000';
    denied(await (await f.http('delete', `/accounts/${missingId}`, SEED_ACCOUNTS.ADMIN)).req);
    const logFail = await f.waitForAuditLog({ entityName: 'Account', entityId: missingId, action: 'Delete' });
    expect(logFail).toMatchObject({ accountId: f.adminId, status: 'FAILED' });
  });

  it('IT-SEC009-02: Giám thị lập biên bản SUSPENSION cập nhật DB và phát SSE tới thí sinh', async () => {
    const f = fixture();
    const { username, studentId, studentCode } = await f.createAccount({ suffix: 'hand', roleName: 'STUDENT' });
    const { session, exam } = await f.createInProgressSessionWithExam(f.teacherId, studentCode!);
    const attempt = await f.db.examAttempt.create({
      data: { examSessionId: session.examSessionId, studentId: studentId!, examId: exam.examId, examCode: '101', ip: '127.0.0.1' },
    });

    const studentToken = await f.token(username);
    const sse = await openSse(`/exam-sessions/${session.examSessionId}/student-events/${studentId}`, studentToken);
    try {
      const res = await (await f.http('post', `/exam-session-handlings/${attempt.examAttemptId}`, SEED_ACCOUNTS.TEACHER_1)).req.send({
        examSessionId: session.examSessionId,
        studentId: studentId!,
        type: 'SUSPENSION',
        reason: 'Sử dụng điện thoại',
      });
      ok(res);
      expect(res.body.message).toBe('Tạo xử lý ca thi thành công');

      const handling = await f.db.examSessionHandling.findFirst({
        where: { examSessionId: session.examSessionId, studentId: studentId! },
      });
      expect(handling).toMatchObject({
        createdBy: f.teacherAccountId,
        reason: 'Sử dụng điện thoại',
        type: 'SUSPENSION',
      });

      const attemptAfter = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } });
      expect(attemptAfter.status).toBe('COMPLETED');

      const event = await sse.wait('SUSPENSION');
      expect(event).toBeDefined();
    } finally {
      await sse.close();
    }
  });
});
