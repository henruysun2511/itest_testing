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

  const oauth = process.env.INTEGRATION_OAUTH_HARNESS === 'yes' ? it : it.skip;
  oauth('IT-ACC001-02: Google OAuth callback tạo mới hoặc liên kết tài khoản và chuyển hướng an toàn', async () => {
    const f=fixture();
    const {oauthHarness,profileFor,assertOAuthSuccess}=await import('./oauth.harness');
    const profile=profileFor(f,'new');
    try {
      await oauthHarness(f,profile,async(callback,refresh)=>{
        const res=await callback();
        const account=await f.db.account.findUniqueOrThrow({where:{googleId:profile.id}});
        expect(account).toMatchObject({type:'GOOGLE',email:profile.emails[0].value,password:null});
        expect(await f.db.profile.count({where:{accountId:account.accountId}})).toBe(1);
        expect(await f.db.student.count({where:{accountId:account.accountId}})).toBe(1);
        expect((await f.db.student.findUniqueOrThrow({where:{accountId:account.accountId}})).studentCode).toBe(profile.emails[0].value.split('@')[0].toUpperCase());
        await assertOAuthSuccess(f,res,refresh,account.accountId,'STUDENT',true);
      });
    } finally {
      const account=await f.db.account.findUnique({where:{googleId:profile.id}});
      if(account) f.trackAccount(account.accountId);
    }
    const existing=profileFor(f,'existing');
    const {account:local}=await f.createAccount({suffix:'existing',roleName:'TEACHER',email:existing.emails[0].value});
    await oauthHarness(f,existing,async(callback,refresh)=>{
      await assertOAuthSuccess(f,await callback(),refresh,local.accountId,'TEACHER',false);
      expect(await f.db.account.count({where:{email:existing.emails[0].value}})).toBe(1);
      expect(await f.db.account.findUniqueOrThrow({where:{accountId:local.accountId}})).toMatchObject({googleId:existing.id,type:'LOCAL'});
    });
  },60000);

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
    // Chỉ đếm token tạo sau khi bắt đầu sự cố; token của các lần đăng nhập hợp lệ ngay trước đó (runner/fixture) không tính
    const faultStartedAt = new Date();
    await withDatabasePaused(async () => {
      const res = await request(environment.backendUrl)
        .post('/auth/login')
        .send({ username: SEED_ACCOUNTS.ADMIN, password: SEED_PASSWORD });
      denied(res);
      expect(res.body.data?.accessToken).toBeUndefined();
      expect(extractCookie(res, 'refreshToken')).toBeNull();
    });
    expect(await f.db.token.count({ where: { accountId: f.adminId, createdAt: { gte: faultStartedAt } } })).toBe(0);
  });
});
