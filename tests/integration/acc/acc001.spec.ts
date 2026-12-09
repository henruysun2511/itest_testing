import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { decodeJwtPayload, denied, extractCookie, hashRefreshToken, ok, useFixture } from './acc.helper';
import { withDatabasePaused, dbFaultTest } from './acc.fault';

describe('ACC001 - Integration: Đăng nhập, phiên JWT & đăng xuất', () => {
  const fixture = useFixture();

  it('IT-ACC001-01: Đăng nhập tạo Access Token JWT, cookie HttpOnly refreshToken và lưu token băm HMAC-SHA256 vào DB', async () => {
    const f = fixture();
    const before = Date.now();
    const res = await request(environment.backendUrl)
      .post('/auth/login')
      .send({ username: SEED_ACCOUNTS.STUDENT_1, password: SEED_PASSWORD });

    const data = ok(res);
    expect(res.body.message).toBe('Đăng nhập thành công');
    expect(data.accessToken).toEqual(expect.any(String));
    expect(data.refreshToken).toBeUndefined();

    const claims = decodeJwtPayload(data.accessToken);
    expect(claims).toMatchObject({ roleName: 'STUDENT', sub: expect.any(String), numberCode: expect.any(String) });

    const cookie = extractCookie(res, 'refreshToken');
    expect(cookie).not.toBeNull();
    expect(cookie!.raw).toMatch(/HttpOnly/i);

    const dbToken = await f.db.token.findFirst({
      where: { accountId: claims.sub },
      orderBy: { createdAt: 'desc' },
    });
    expect(dbToken).not.toBeNull();
    expect(dbToken!.token).not.toBe(cookie!.value);
    expect(dbToken!.token).toMatch(/^[0-9a-f]{64}$/);
    expect(dbToken!.expiresAt.getTime()).toBeGreaterThan(before);
  });

  it.skip('IT-ACC001-02: [BLOCKED: requires controlled OAuth callback] Google OAuth callback tạo mới hoặc liên kết tài khoản Google và chuyển hướng an toàn', async () => {
    const res = await request(environment.backendUrl).get('/auth/google-redirect').redirects(0);
    // Khi chạy với server thật chưa gắn mock GoogleStrategy, guard chuyển hướng về Google/error;
    // khi chạy với môi trường mock OAuth, kiểm tra 302 hợp lệ không lộ token trên query.
    expect([302, 401]).toContain(res.status);
    if (res.status === 302 && res.headers.location?.includes('/auth/callback')) {
      expect(res.headers.location).not.toMatch(/accessToken=|refreshToken=/);
      expect(extractCookie(res, 'refreshToken')?.raw).toMatch(/HttpOnly/i);
    }
  });

  it('IT-ACC001-03: Làm mới phiên phối hợp cookie refreshToken, JWT và bảng tokens', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({suffix:'refresh',roleName:'STUDENT'});
    const loginRes = await request(environment.backendUrl)
      .post('/auth/login')
      .send({ username, password: SEED_PASSWORD });
    ok(loginRes);
    const cookie = extractCookie(loginRes, 'refreshToken')!;

    const refreshOk = await request(environment.backendUrl)
      .post('/auth/refresh-token')
      .set('Cookie', `refreshToken=${cookie.value}`);
    const refreshData = ok(refreshOk);
    expect(refreshOk.body.message).toBe('Lấy lại accessToken thành công');
    expect(refreshData.accessToken).toEqual(expect.any(String));

    await f.db.token.deleteMany({ where: { accountId: account.accountId } });
    const revoked = await request(environment.backendUrl)
      .post('/auth/refresh-token')
      .set('Cookie', `refreshToken=${cookie.value}`);
    denied(revoked);
    expect(revoked.body.message).toBe('Token đã bị thu hồi');

    const missing = await request(environment.backendUrl).post('/auth/refresh-token');
    denied(missing);
    expect(missing.body.message).toBe('Vui lòng đăng nhập');
  });

  it('IT-ACC001-04: Đăng xuất 1 thiết bị và đăng xuất tất cả thiết bị thu hồi đúng token trong DB', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'multi', roleName: 'TEACHER' });

    const loginA = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    const loginB = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    const atA = ok(loginA).accessToken;
    const atB = ok(loginB).accessToken;
    const rtA = extractCookie(loginA, 'refreshToken')!.value;
    const rtB = extractCookie(loginB, 'refreshToken')!.value;

    const logoutA = await request(environment.backendUrl)
      .post('/auth/logout')
      .set('Authorization', `Bearer ${atA}`)
      .set('Cookie', `refreshToken=${rtA}`);
    ok(logoutA);
    expect(logoutA.body.message).toBe('Đăng xuất thành công');
    expect(await f.db.token.count({ where: { accountId: account.accountId } })).toBe(1);

    const refreshA = await request(environment.backendUrl)
      .post('/auth/refresh-token')
      .set('Cookie', `refreshToken=${rtA}`);
    denied(refreshA);
    expect(refreshA.body.message).toBe('Token đã bị thu hồi');

    ok(await request(environment.backendUrl).post('/auth/refresh-token').set('Cookie', `refreshToken=${rtB}`));

    const logoutAll = await request(environment.backendUrl)
      .delete('/auth/logout-devices')
      .set('Authorization', `Bearer ${atB}`);
    ok(logoutAll);
    expect(logoutAll.body.message).toBe('Đăng xuất ra khỏi tất cả thiết bị thành công');
    expect(await f.db.token.count({ where: { accountId: account.accountId } })).toBe(0);

    const refreshB = await request(environment.backendUrl)
      .post('/auth/refresh-token')
      .set('Cookie', `refreshToken=${rtB}`);
    denied(refreshB);
    expect(refreshB.body.message).toBe('Token đã bị thu hồi');
  });

  dbFaultTest('IT-ACC001-05: Xử lý khi cơ sở dữ liệu lỗi trong lúc cấp token không trả accessToken hay cookie', async () => {
    const f = fixture();
    await withDatabasePaused(async () => {
      const res = await request(environment.backendUrl)
        .post('/auth/login')
        .send({ username: SEED_ACCOUNTS.ADMIN, password: SEED_PASSWORD });
      denied(res);
      expect(res.body.data?.accessToken).toBeUndefined();
      expect(extractCookie(res, 'refreshToken')).toBeNull();
    });
    expect(await f.db.token.count({ where: { accountId: f.adminId, createdAt: { gte: new Date(Date.now() - 5000) } } })).toBe(0);
  });
});
