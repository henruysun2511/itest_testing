import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { ok, useFixture } from './sec.helper';

describe('NFR-SEC002 - Integration: Băm mật khẩu & không lộ mật khẩu trong phản hồi API', () => {
  const fixture = useFixture();

  it('IT-SEC002-01: Tạo tài khoản đơn lẻ và hàng loạt lưu mật khẩu bcrypt khác nhau và không trả password', async () => {
    const f = fixture();
    const u1 = `${f.prefix}-sv901`;
    const u2 = `${f.prefix}-sv902`;
    const u3 = `${f.prefix}-sv903`;

    const resSingle = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send({
      username: u1,
      password: 'Abc12345',
      roleName: 'STUDENT',
      code: `${f.prefix}-901`,
    });
    const singleData = ok(resSingle);
    f.trackAccount(singleData.accountId);
    expect(JSON.stringify(resSingle.body)).not.toContain('"password"');

    const resBulk = await (await f.http('post', '/accounts/bulk', SEED_ACCOUNTS.ADMIN)).req.send({
      roleName: 'STUDENT',
      accounts: [
        { username: u2, password: 'Abc12345', code: `${f.prefix}-902` },
        { username: u3, password: 'Abc12345', code: `${f.prefix}-903` },
      ],
    });
    const bulkData = ok(resBulk);
    bulkData.forEach((a: any) => f.trackAccount(a.accountId));
    expect(JSON.stringify(resBulk.body)).not.toContain('"password"');

    const rows = await f.db.account.findMany({ where: { username: { in: [u1, u2, u3] } } });
    expect(rows).toHaveLength(3);
    const hashes = rows.map((r) => r.password!);
    hashes.forEach((h) => expect(h).toMatch(/^\$2b\$10\$/));
    expect(new Set(hashes).size).toBe(3);
  });

  it('IT-SEC002-02: Các API cập nhật mật khẩu, trạng thái và xóa tài khoản không trả trường password hay chuỗi bcrypt', async () => {
    const f = fixture();
    const { username: uChange } = await f.createAccount({ suffix: 'sv001', roleName: 'STUDENT', password: SEED_PASSWORD });
    const { account: accTarget } = await f.createAccount({ suffix: 'sv904', roleName: 'STUDENT' });

    const r1 = await (await f.http('patch', '/accounts/change-password', uChange, SEED_PASSWORD)).req.send({
      oldPassword: SEED_PASSWORD,
      password: 'NewPass1',
      passwordConfirm: 'NewPass1',
    });
    ok(r1);
    expect(JSON.stringify(r1.body)).not.toMatch(/"password"|\$2[aby]\$/);

    const r2 = await (await f.http('patch', `/accounts/${accTarget.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
      status: 'INACTIVE',
    });
    ok(r2);
    expect(JSON.stringify(r2.body)).not.toMatch(/"password"|\$2[aby]\$/);

    const r3 = await (await f.http('delete', `/accounts/${accTarget.accountId}`, SEED_ACCOUNTS.ADMIN)).req;
    ok(r3);
    expect(JSON.stringify(r3.body)).not.toMatch(/"password"|\$2[aby]\$/);
  });
});
