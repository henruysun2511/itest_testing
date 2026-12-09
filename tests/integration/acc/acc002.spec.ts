import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { denied, extractCookie, listItems, ok, useFixture } from './acc.helper';
import { withDatabasePaused } from './acc.fault';

describe('ACC002 - Integration: Đổi trạng thái, xóa mềm & nhật ký kiểm toán', () => {
  const fixture = useFixture();
  const dbFault = process.env.ACC_DB_FAULT === 'yes' ? it : it.skip;

  it('IT-ACC002-01: Đổi trạng thái INACTIVE/ACTIVE được ghi DB và phản ánh trong danh sách', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'st01', roleName: 'STUDENT' });

    const lockRes = await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
      status: 'INACTIVE',
    });
    ok(lockRes);
    expect(lockRes.body.message).toBe('Đổi trạng thái thành công');
    expect((await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } })).status).toBe('INACTIVE');

    const listLocked = listItems(await (await f.http('get', `/accounts?search=${username}`, SEED_ACCOUNTS.ADMIN)).req);
    expect(listLocked.find((a: any) => a.accountId === account.accountId)?.status).toBe('INACTIVE');

    ok(
      await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
        status: 'ACTIVE',
      })
    );
    expect((await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } })).status).toBe('ACTIVE');
  });

  it('IT-ACC002-02: Trạng thái khóa INACTIVE chặn đăng nhập và làm mới phiên cho đến khi mở khóa', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'st02', roleName: 'STUDENT' });
    const loginBefore = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    ok(loginBefore);
    const rt = extractCookie(loginBefore, 'refreshToken')!.value;

    ok(
      await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
        status: 'INACTIVE',
      })
    );

    denied(await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD }));
    denied(await request(environment.backendUrl).post('/auth/refresh-token').set('Cookie', `refreshToken=${rt}`));

    ok(
      await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
        status: 'ACTIVE',
      })
    );
    ok(await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD }));
  });

  it('IT-ACC002-03: Xóa mềm gán deleted_at, loại khỏi danh sách, chặn đăng nhập và giữ nguyên dữ liệu thi', async () => {
    const f = fixture();
    const { account, username, studentId, studentCode } = await f.createAccount({ suffix: 'st03', roleName: 'STUDENT' });
    const { session, exam } = await f.createInProgressSession(f.teacherId, studentCode!);
    await f.db.examAttempt.create({
      data: { examSessionId: session.examSessionId, studentId: studentId!, examId: exam.examId, examCode: '101', ip: '127.0.0.1' },
    });

    ok(await (await f.http('delete', `/accounts/${account.accountId}`, SEED_ACCOUNTS.ADMIN)).req);

    const deletedAcc = await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });
    expect(deletedAcc.deletedAt).not.toBeNull();

    const listRes = listItems(await (await f.http('get', `/accounts?search=${username}`, SEED_ACCOUNTS.ADMIN)).req);
    expect(listRes.some((a: any) => a.accountId === account.accountId)).toBe(false);

    denied(await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD }));
    expect(await f.db.examAttempt.count({ where: { studentId: studentId! } })).toBe(1);
    expect(await f.db.student.count({ where: { accountId: account.accountId } })).toBe(1);
  });

  it('IT-ACC002-04: Ghi nhật ký kiểm toán khi xóa tài khoản và ngăn admin tự xóa chính mình', async () => {
    const f = fixture();
    const { account } = await f.createAccount({ suffix: 'st04', roleName: 'STUDENT' });

    ok(await (await f.http('delete', `/accounts/${account.accountId}`, SEED_ACCOUNTS.ADMIN)).req);
    const log = await f.waitForAuditLog({ entityName: 'Account', entityId: account.accountId, action: 'Delete' });
    expect(log).not.toBeNull();
    expect(log).toMatchObject({ accountId: f.adminId, status: 'SUCCESS' });

    const selfDeleteRes = await (await f.http('delete', `/accounts/${f.adminId}`, SEED_ACCOUNTS.ADMIN)).req;
    denied(selfDeleteRes);
    const adminAfter = await f.db.account.findUniqueOrThrow({ where: { accountId: f.adminId } });
    expect(adminAfter.deletedAt).toBeNull();
  });

  dbFault('IT-ACC002-05: Xử lý lỗi DB khi đổi trạng thái giữ nguyên status cũ', async () => {
    const f = fixture();
    const { account } = await f.createAccount({ suffix: 'dbfault', roleName: 'STUDENT' });
    const token = await f.token(SEED_ACCOUNTS.ADMIN);

    await withDatabasePaused(async () => {
      const res = await request(environment.backendUrl)
        .patch(`/accounts/${account.accountId}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'INACTIVE' });
      denied(res);
      expect(res.body.message).not.toBe('Đổi trạng thái thành công');
    });

    expect((await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } })).status).toBe('ACTIVE');
  });
});
