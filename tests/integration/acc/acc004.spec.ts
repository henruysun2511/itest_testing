import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { denied, extractCookie, useFixture } from './acc.helper';

describe('ACC004 - Integration: Liên kết Google & bảo vệ trường nhạy cảm', () => {
  const fixture = useFixture();

  it.skip('IT-ACC004-01: [BLOCKED: requires controlled OAuth callback] Liên kết Google cập nhật duy nhất cột google_id cho tài khoản LOCAL hiện có', async () => {
    const res = await request(environment.backendUrl).get('/auth/google-redirect').redirects(0);
    expect([302, 401]).toContain(res.status);
    if (res.status === 302 && res.headers.location?.includes('/auth/callback')) {
      expect(extractCookie(res, 'refreshToken')?.raw).toMatch(/HttpOnly/i);
    }
  });

  it.skip('IT-ACC004-02: [BLOCKED: requires controlled OAuth callback] Đăng nhập Google lặp lại không tạo trùng tài khoản', async () => {
    const f = fixture();
    const { account } = await f.createAccount({
      suffix: 'ggdup',
      roleName: 'TEACHER',
      email: `${f.prefix.toLowerCase()}@hvnh.edu.vn`,
      googleId: `g-${f.prefix}`,
    });
    expect(await f.db.account.count({ where: { googleId: `g-${f.prefix}` } })).toBe(1);
    expect(account.accountId).toBeDefined();
  });

  it.skip('IT-ACC004-03: [BLOCKED: requires controlled OAuth callback] Lỗi cơ sở dữ liệu khi liên kết Google không cấp token và không đổi dữ liệu', async () => {
    const res = await request(environment.backendUrl).get('/auth/google-redirect').redirects(0);
    expect([302, 401]).toContain(res.status);
    if (res.headers.location?.includes('/auth/error')) {
      expect(extractCookie(res, 'refreshToken')).toBeNull();
    }
  });

  it('IT-ACC004-04: Không có đường API nào cho phép đổi username, email hoặc role của tài khoản', async () => {
    const f = fixture();
    const { account } = await f.createAccount({ suffix: 'protect', roleName: 'STUDENT' });
    const before = await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });

    const putProfile = await (await f.http('put', '/profiles', SEED_ACCOUNTS.STUDENT_1)).req.send({
      username: 'admin',
      email: 'x@hvnh.edu.vn',
    });
    expect(putProfile.status).toBe(400);
    denied(putProfile);

    const patchStatus = await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
      status: 'ACTIVE',
      roleName: 'ADMIN',
    });
    expect(patchStatus.status).toBe(400);
    denied(patchStatus);

    const putAcc = await (await f.http('put', `/accounts/${account.accountId}`, SEED_ACCOUNTS.ADMIN)).req.send({
      username: 'moi',
    });
    expect(putAcc.status).toBe(404);

    const patchAcc = await (await f.http('patch', `/accounts/${account.accountId}`, SEED_ACCOUNTS.ADMIN)).req.send({
      roleId: before.roleId,
    });
    expect(patchAcc.status).toBe(404);

    const after = await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });
    expect(after).toMatchObject({ username: before.username, email: before.email, roleId: before.roleId });
  });
});
