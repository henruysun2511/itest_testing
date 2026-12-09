import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { decodeJwtPayload, denied, listItems, ok, useFixture } from './acc.helper';

describe('ACC003 - Integration: Tạo tài khoản cục bộ, ràng buộc duy nhất & transaction', () => {
  const fixture = useFixture();

  it('IT-ACC003-01: Tạo tài khoản LOCAL ghi đồng bộ accounts, profiles, students và audit_logs', async () => {
    const f = fixture();
    const username = `${f.prefix}-svmoi01`;
    const code = `26A4${f.prefix.slice(-6)}`;

    const res = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send({
      username,
      password: 'Abc12',
      roleName: 'STUDENT',
      code,
    });
    expect(res.status).toBe(201);
    const created = ok(res);
    f.trackAccount(created.accountId);
    expect(res.body.message).toBe('Tạo tài khoản thành công');

    const acc = await f.db.account.findUniqueOrThrow({
      where: { username },
      include: { role: true, profile: true, student: true },
    });
    expect(acc).toMatchObject({ type: 'LOCAL', status: 'ACTIVE' });
    expect(acc.role.roleName).toBe('STUDENT');
    expect(acc.profile).not.toBeNull();
    expect(acc.student?.studentCode).toBe(code);

    const list = listItems(await (await f.http('get', `/accounts?search=${username}`, SEED_ACCOUNTS.ADMIN)).req);
    expect(list[0]?.roleName).toBe('STUDENT');

    const log = await f.waitForAuditLog({ entityName: 'Account', action: 'CREATE', accountId: f.adminId });
    expect(log).toMatchObject({ status: 'SUCCESS', accountId: f.adminId });
  });

  it('IT-ACC003-02: Từ chối dữ liệu trùng username, studentCode và teacherCode với HTTP 409', async () => {
    const f = fixture();
    const { username: existUser, studentCode: existStCode } = await f.createAccount({ suffix: 'dup1', roleName: 'STUDENT' });
    const existTcCode = `GV-${f.prefix}`;
    await f.createAccount({ suffix: 'dup2', roleName: 'TEACHER', code: existTcCode });

    const beforeAcc = await f.db.account.count();
    const beforeProf = await f.db.profile.count();

    for (const payload of [
      { username: existUser, password: 'Abc12', roleName: 'STUDENT', code: `NEW-${f.prefix}` },
      { username: `${f.prefix}-new1`, password: 'Abc12', roleName: 'STUDENT', code: existStCode! },
      { username: `${f.prefix}-new2`, password: 'Abc12', roleName: 'TEACHER', code: existTcCode },
    ]) {
      const res = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send(payload);
      expect(res.status).toBe(409);
      denied(res);
      expect(res.body.message).toBe('Dữ liệu đã tồn tại');
      expect(res.body.data?.field).toBeDefined();
    }

    expect(await f.db.account.count()).toBe(beforeAcc);
    expect(await f.db.profile.count()).toBe(beforeProf);
  });

  it('IT-ACC003-03: Hoàn tác giao dịch khi tạo bản ghi sinh viên trùng mã lỗi', async () => {
    const f = fixture();
    const { studentCode } = await f.createAccount({ suffix: 'exist', roleName: 'STUDENT' });
    const rollbackUser = `${f.prefix}-rollback`;
    const profilesBefore = await f.db.profile.count();

    const res = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send({
      username: rollbackUser,
      password: 'Abc12',
      roleName: 'STUDENT',
      code: studentCode!,
    });
    denied(res);
    expect(res.body.message).toBe('Dữ liệu đã tồn tại');
    expect(await f.db.account.findUnique({ where: { username: rollbackUser } })).toBeNull();
    expect(await f.db.profile.count()).toBe(profilesBefore);
  });

  it('IT-ACC003-04: Tài khoản mới lưu mật khẩu bcrypt và đăng nhập được với vai trò đúng', async () => {
    const f = fixture();
    const username = `${f.prefix}-gvmoi01`;
    const createRes = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send({
      username,
      password: 'Teach12',
      roleName: 'TEACHER',
      code: `GV-${f.prefix}-01`,
    });
    const created = ok(createRes);
    f.trackAccount(created.accountId);
    expect(created.password).toBeUndefined();

    const dbAcc = await f.db.account.findUniqueOrThrow({ where: { username } });
    expect(dbAcc.password).toMatch(/^\$2b\$/);
    expect(dbAcc.password).not.toBe('Teach12');

    const loginRes = await request(environment.backendUrl).post('/auth/login').send({ username, password: 'Teach12' });
    const loginData = ok(loginRes);
    expect(decodeJwtPayload(loginData.accessToken).roleName).toBe('TEACHER');
  });
});
