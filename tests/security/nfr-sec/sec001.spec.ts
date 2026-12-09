import { createHmac } from 'node:crypto';
import request from 'supertest';
import {
  SEED_PASSWORD,
  denied,
  environment,
  evidence,
  extractCookie,
  makeRequest,
  ok,
  useSecuritySec,
} from './sec.security.helper';

function base64urlJson(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

describe('NFR-SEC001 - Security: Xác thực JWT & thu hồi Refresh Token', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC001-03: Từ chối Access Token alg=none và alg=HS512 ký khóa ngẫu nhiên', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC001-03');
    try {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const payload = { sub: f.adminId, roleName: 'ADMIN', exp };

      const algNoneToken = `${base64urlJson({ alg: 'none', typ: 'JWT' })}.${base64urlJson(payload)}.`;

      const hs512Header = base64urlJson({ alg: 'HS512', typ: 'JWT' });
      const hs512Payload = base64urlJson(payload);
      const hs512Sig = createHmac('sha512', 'random-invalid-secret-key').update(`${hs512Header}.${hs512Payload}`).digest('base64url');
      const hs512Token = `${hs512Header}.${hs512Payload}.${hs512Sig}`;

      for (const fakeToken of [algNoneToken, hs512Token]) {
        const res = await request(environment.backendUrl).get('/accounts').set('Authorization', `Bearer ${fakeToken}`);
        log.observe('STUDENT', 'GET', '/accounts', res);
        expect(res.status).toBe(401);
        denied(res);
      }
    } finally {
      log.save();
    }
  });

  it('SEC-SEC001-05: Vô hiệu hóa Refresh Token ngay sau khi logout và logout-devices', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC001-05');
    try {
      const { username } = await f.createAccount({ suffix: 'logout', roleName: 'STUDENT' });

      const loginA = await makeRequest('post', '/auth/login').send({ username, password: SEED_PASSWORD });
      const atA = ok(loginA).accessToken;
      const ra = extractCookie(loginA, 'refreshToken')!.value;

      const loginB = await makeRequest('post', '/auth/login').send({ username, password: SEED_PASSWORD });
      const atB = ok(loginB).accessToken;
      const rb = extractCookie(loginB, 'refreshToken')!.value;

      const logoutARes = await request(environment.backendUrl)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${atA}`)
        .set('Cookie', `refreshToken=${ra}`);
      ok(logoutARes);

      const refreshARes = await request(environment.backendUrl)
        .post('/auth/refresh-token')
        .set('Cookie', `refreshToken=${ra}`);
      log.observe('STUDENT', 'POST', '/auth/refresh-token', refreshARes);
      expect(refreshARes.status).toBe(401);
      denied(refreshARes);

      const logoutAllRes = await request(environment.backendUrl)
        .delete('/auth/logout-devices')
        .set('Authorization', `Bearer ${atB}`);
      ok(logoutAllRes);

      const refreshBRes = await request(environment.backendUrl)
        .post('/auth/refresh-token')
        .set('Cookie', `refreshToken=${rb}`);
      log.observe('STUDENT', 'POST', '/auth/refresh-token', refreshBRes);
      expect(refreshBRes.status).toBe(401);
      denied(refreshBRes);
    } finally {
      log.save();
    }
  });
});
