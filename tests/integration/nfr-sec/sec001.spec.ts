import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_PASSWORD } from '@helpers/database/seed.constants';
import { decodeJwtPayload, denied, extractCookie, ok, useFixture } from './sec.helper';

describe('NFR-SEC001 - Integration: Đăng nhập, thuộc tính cookie & cập nhật vai trò khi refresh', () => {
  const fixture = useFixture();

  it('IT-SEC001-01: Đăng nhập tạo cookie HttpOnly, lưu token băm HMAC-SHA256 và không lộ refreshToken trong body', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'sec1', roleName: 'STUDENT' });
    const before = Date.now();

    const res = await request(environment.backendUrl)
      .post('/auth/login')
      .send({ username, password: SEED_PASSWORD });
    const data = ok(res);

    const claims = decodeJwtPayload(data.accessToken);
    expect(claims.exp - claims.iat).toBeGreaterThan(0);
    expect(data.refreshToken).toBeUndefined();

    const cookie = extractCookie(res, 'refreshToken');
    expect(cookie).not.toBeNull();
    expect(cookie!.raw).toMatch(/HttpOnly/i);

    const dbToken = await f.db.token.findFirst({
      where: { accountId: account.accountId },
      orderBy: { createdAt: 'desc' },
    });
    expect(dbToken).not.toBeNull();
    expect(dbToken!.token).not.toBe(cookie!.value);
    expect(dbToken!.token).toMatch(/^[0-9a-f]{64}$/);
    expect(dbToken!.expiresAt.getTime()).toBeGreaterThan(before);
  });

  it('IT-SEC001-02: Thay đổi vai trò trong DB được áp dụng ở lần làm mới phiên tiếp theo', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'rolechg', roleName: 'TEACHER' });
    const loginRes = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    ok(loginRes);
    const rt = extractCookie(loginRes, 'refreshToken')!.value;

    const studentRole = await f.db.role.findUniqueOrThrow({ where: { roleName: 'STUDENT' } });
    await f.db.account.update({ where: { accountId: account.accountId }, data: { roleId: studentRole.roleId } });

    const refreshRes = await request(environment.backendUrl)
      .post('/auth/refresh-token')
      .set('Cookie', `refreshToken=${rt}`);
    const newAt = ok(refreshRes).accessToken;
    expect(decodeJwtPayload(newAt).roleName).toBe('STUDENT');

    const createAccRes = await request(environment.backendUrl)
      .post('/accounts')
      .set('Authorization', `Bearer ${newAt}`)
      .send({ username: `${f.prefix}-x`, password: 'Abc12345', roleName: 'STUDENT', code: 'X01' });
    expect(createAccRes.status).toBe(403);
    denied(createAccRes);
  });
});
