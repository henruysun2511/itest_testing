import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { denied, ok, useFixture } from './acc.helper';

describe('ACC007 - Integration: Tạo tài khoản hàng loạt & giám thị tạo trong ca thi', () => {
  const fixture = useFixture();

  it('IT-ACC007-01: POST /accounts/bulk tạo đồng bộ 3 tài khoản, profiles và students với mật khẩu bcrypt', async () => {
    const f = fixture();
    const items = [101, 102, 103].map((n) => ({
      username: `${f.prefix}-sv${n}`,
      password: 'Sv@12345',
      code: `${f.prefix.slice(-4)}-${n}`,
    }));

    const res = await (await f.http('post', '/accounts/bulk', SEED_ACCOUNTS.ADMIN)).req.send({
      roleName: 'STUDENT',
      accounts: items,
    });
    const created = ok(res);
    expect(res.body.message).toBe('Tạo danh sách tài khoản thành công');
    expect(created).toHaveLength(3);
    created.forEach((acc: any) => f.trackAccount(acc.accountId));

    const accounts = await f.db.account.findMany({
      where: { username: { in: items.map((i) => i.username) } },
      include: { profile: true, student: true },
    });
    expect(accounts).toHaveLength(3);
    for (const acc of accounts) {
      expect(acc.type).toBe('LOCAL');
      expect(acc.password).toMatch(/^\$2b\$/);
      expect(acc.profile).not.toBeNull();
      expect(acc.student).not.toBeNull();
    }
  });

  it('IT-ACC007-02: Hoàn tác giao dịch khi tạo hàng loạt gặp lỗi ở bước ghi bản ghi theo vai trò', async () => {
    const f = fixture();
    const { studentCode } = await f.createAccount({ suffix: 'blkdup', roleName: 'STUDENT' });
    const u1 = `${f.prefix}-sv111`;
    const u2 = `${f.prefix}-sv112`;

    const res = await (await f.http('post', '/accounts/bulk', SEED_ACCOUNTS.ADMIN)).req.send({
      roleName: 'STUDENT',
      accounts: [
        { username: u1, password: 'Sv@12345', code: `${f.prefix}-111` },
        { username: u2, password: 'Sv@12345', code: studentCode! },
      ],
    });
    denied(res);
    expect(await f.db.account.count({ where: { username: { in: [u1, u2] } } })).toBe(0);
  });

  it('IT-ACC007-03: Giám thị tạo tài khoản trong ca thi IN_PROGRESS ép vai trò STUDENT bất kể roleName gửi lên', async () => {
    const f = fixture();
    const { session } = await f.createInProgressSession(f.teacherId, `${f.prefix}-reg`);
    const username = `${f.prefix}-sv201`;
    const code = `${f.prefix}-201`;

    const res = await (await f.http('post', `/accounts/${session.examSessionId}`, SEED_ACCOUNTS.TEACHER_1)).req.send({
      username,
      password: 'Sv@12345',
      roleName: 'ADMIN',
      code,
    });
    const created = ok(res);
    f.trackAccount(created.accountId);
    expect(res.body.message).toBe('Tạo tài khoản thành công');

    const acc = await f.db.account.findUniqueOrThrow({
      where: { username },
      include: { role: true, profile: true, student: true },
    });
    expect(acc.role.roleName).toBe('STUDENT');
    expect(acc.profile).not.toBeNull();
    expect(acc.student?.studentCode).toBe(code);
  });
});
