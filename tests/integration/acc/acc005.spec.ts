import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { denied, extractCookie, listItems, ok, useFixture } from './acc.helper';
import { withDatabasePaused } from './acc.fault';

describe('ACC005 - Integration: Khóa/mở khóa, xóa mềm & xử lý lỗi tài khoản', () => {
  const fixture = useFixture();
  const dbFault = process.env.ACC_DB_FAULT === 'yes' ? it : it.skip;

  it('IT-ACC005-01: Luồng đổi trạng thái từ API đến DB và định dạng phản hồi', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'sv02', roleName: 'STUDENT' });

    const resLock = await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
      status: 'INACTIVE',
    });
    ok(resLock);
    expect(resLock.body.message).toBe('Đổi trạng thái thành công');
    expect((await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } })).status).toBe('INACTIVE');

    const list1 = listItems(await (await f.http('get', `/accounts?search=${username}`, SEED_ACCOUNTS.ADMIN)).req);
    expect(list1.find((a: any) => a.accountId === account.accountId)?.status).toBe('INACTIVE');

    const resUnlock = await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
      status: 'ACTIVE',
    });
    ok(resUnlock);
    expect((await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } })).status).toBe('ACTIVE');
  });

  it('IT-ACC005-02: Xử lý accountId không tồn tại qua Prisma P2025 và GlobalExceptionFilter', async () => {
    const f = fixture();
    const missingId = '00000000-0000-0000-0000-000000000000';
    const countBefore = await f.db.account.count();

    const patchRes = await (await f.http('patch', `/accounts/${missingId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
      status: 'INACTIVE',
    });
    denied(patchRes);
    expect(patchRes.body.message).toBe('Không tìm thấy dữ liệu');

    const delRes = await (await f.http('delete', `/accounts/${missingId}`, SEED_ACCOUNTS.ADMIN)).req;
    denied(delRes);
    expect(delRes.body.message).toBe('Không tìm thấy dữ liệu');

    expect(await f.db.account.count()).toBe(countBefore);
  });

  it('IT-ACC005-03: Trạng thái khóa INACTIVE chặn đăng nhập, refresh-token và API bảo vệ', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'lock', roleName: 'STUDENT' });
    const loginRes = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    const accessToken = ok(loginRes).accessToken;
    const rt = extractCookie(loginRes, 'refreshToken')!.value;

    ok(
      await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
        status: 'INACTIVE',
      })
    );

    denied(await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD }));
    denied(await request(environment.backendUrl).post('/auth/refresh-token').set('Cookie', `refreshToken=${rt}`));
    denied(
      await request(environment.backendUrl)
        .get('/exam-sessions/my-sessions')
        .set('Authorization', `Bearer ${accessToken}`)
    );

    ok(
      await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
        status: 'ACTIVE',
      })
    );
    const relogin = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    expect(ok(relogin).accessToken).toEqual(expect.any(String));
  });

  it('IT-ACC005-04: Xóa mềm sv05 giữ nguyên lịch sử thi, ghi audit log và chặn đăng nhập', async () => {
    const f = fixture();
    const { account, username, studentId, studentCode } = await f.createAccount({ suffix: 'sv05', roleName: 'STUDENT' });
    const { session, exam } = await f.createInProgressSession(f.teacherId, studentCode!);
    const attempt = await f.db.examAttempt.create({
      data: { examSessionId: session.examSessionId, studentId: studentId!, examId: exam.examId, examCode: '101', ip: '127.0.0.1' },
    });
    await f.db.result.create({
      data: { examAttemptId: attempt.examAttemptId, scoreDetail: { totalScore: 8 }, status: 'PUBLISHED' },
    });

    const delRes = await (await f.http('delete', `/accounts/${account.accountId}`, SEED_ACCOUNTS.ADMIN)).req;
    ok(delRes);
    expect(delRes.body.message).toBe('Xóa thành công');

    const accAfter = await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });
    expect(accAfter.deletedAt).not.toBeNull();

    const list = listItems(await (await f.http('get', `/accounts?search=${username}`, SEED_ACCOUNTS.ADMIN)).req);
    expect(list.some((a: any) => a.accountId === account.accountId)).toBe(false);

    expect(await f.db.examAttempt.count({ where: { studentId: studentId! } })).toBe(1);
    expect(await f.db.result.count({ where: { examAttemptId: attempt.examAttemptId } })).toBe(1);

    const log = await f.waitForAuditLog({ entityName: 'Account', entityId: account.accountId, action: 'Delete' });
    expect(log).toMatchObject({ status: 'SUCCESS', accountId: f.adminId });

    denied(await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD }));
  });

  dbFault('IT-ACC005-05: Lỗi tầng DB khi đổi trạng thái trả về lỗi chung và giữ nguyên trạng thái ACTIVE', async () => {
    const f = fixture();
    const { account } = await f.createAccount({ suffix: 'err5', roleName: 'STUDENT' });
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
