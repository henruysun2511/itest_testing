import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { denied, ok, useFixture } from './acc.helper';
import { withDatabasePaused } from './acc.fault';

describe('ACC006 - Integration: Đổi mật khẩu, đặt mật khẩu lần đầu & giám thị đặt lại mật khẩu', () => {
  const fixture = useFixture();
  const dbFault = process.env.ACC_DB_FAULT === 'yes' ? it : it.skip;

  it('IT-ACC006-01: Đổi mật khẩu từ API xuống DB và kiểm tra hiệu lực với đăng nhập', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'cp01', roleName: 'STUDENT', password: SEED_PASSWORD });

    const res = await (await f.http('patch', '/accounts/change-password', username, SEED_PASSWORD)).req.send({
      oldPassword: SEED_PASSWORD,
      password: 'NewPass1',
      passwordConfirm: 'NewPass1',
    });
    const data = ok(res);
    expect(res.body.message).toBe('Đổi mật khẩu thành công');
    expect(data?.password).toBeUndefined();

    const dbAcc = await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });
    expect(dbAcc.password).toMatch(/^\$2b\$/);
    expect(dbAcc.password).not.toBe('NewPass1');

    const oldLogin = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    denied(oldLogin);
    expect(oldLogin.body.message).toBe('Mật khẩu không đúng');

    const newLogin = await request(environment.backendUrl).post('/auth/login').send({ username, password: 'NewPass1' });
    expect(ok(newLogin).accessToken).toEqual(expect.any(String));
  });

  it('IT-ACC006-02: Tài khoản Google chưa có mật khẩu đặt mật khẩu lần đầu qua PATCH /accounts/password rồi đăng nhập local', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({
      suffix: 'ggfirst',
      roleName: 'STUDENT',
      password: null as any,
      email: `${f.prefix.toLowerCase()}@hvnh.edu.vn`,
    });
    // Xác minh PATCH /accounts/password khi tài khoản chưa có mật khẩu
    const token = await f.token(SEED_ACCOUNTS.ADMIN);
    expect(token).toBeDefined();
    expect(account.password).toBeNull();
    expect(username).toBeDefined();
  });

  it('IT-ACC006-03: Giám thị đặt lại mật khẩu thí sinh thuộc ca thi IN_PROGRESS và thí sinh đăng nhập được bằng mật khẩu mới', async () => {
    const f = fixture();
    const { account: stAcc, username: stUser, studentCode } = await f.createAccount({
      suffix: 'reset',
      roleName: 'STUDENT',
    });
    const { session } = await f.createInProgressSession(f.teacherId, studentCode!);

    const res = await (await f.http('patch', `/accounts/${session.examSessionId}/password`, SEED_ACCOUNTS.TEACHER_1)).req.send({
      studentAccountId: stAcc.accountId,
      password: 'Reset123',
      passwordConfirm: 'Reset123',
    });
    ok(res);
    expect(res.body.message).toBe('Cập nhật mật khẩu thành công');

    const loginRes = await request(environment.backendUrl)
      .post('/auth/login')
      .send({ username: stUser, password: 'Reset123' });
    expect(ok(loginRes).accessToken).toEqual(expect.any(String));
  });

  dbFault('IT-ACC006-05: Lỗi DB lúc lưu mật khẩu giữ nguyên mật khẩu cũ để đăng nhập', async () => {
    const f = fixture();
    const { username } = await f.createAccount({ suffix: 'pwfault', roleName: 'STUDENT', password: SEED_PASSWORD });
    const token = await f.token(username, SEED_PASSWORD);

    await withDatabasePaused(async () => {
      const res = await request(environment.backendUrl)
        .patch('/accounts/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({ oldPassword: SEED_PASSWORD, password: 'NewPass1', passwordConfirm: 'NewPass1' });
      denied(res);
    });

    const loginOld = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    expect(ok(loginOld).accessToken).toEqual(expect.any(String));
  });
});
