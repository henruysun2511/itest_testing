import { createHmac } from 'node:crypto';
import request from 'supertest';
import {
  denied,
  environment,
  evidence,
  makeRequest,
  useSecuritySec,
} from './sec.security.helper';

function signHs256(payload: Record<string, unknown>, secret: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), 'utf8').toString('base64url');
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

describe('NFR-SEC003 - Security: Tách biệt khóa ký JWT và không gian Redis', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC003-06: Token ký bằng secret môi trường khác bị từ chối và Redis BullMQ phân tách prefix', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC003-06');
    try {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const foreignAt = signHs256({ sub: f.adminId, roleName: 'ADMIN', exp }, 'production-foreign-access-secret');
      const foreignRt = signHs256({ sub: f.adminId, roleName: 'ADMIN', exp }, 'production-foreign-refresh-secret');

      const profileRes = await request(environment.backendUrl)
        .get('/profiles')
        .set('Authorization', `Bearer ${foreignAt}`);
      log.observe('ADMIN', 'GET', '/profiles', profileRes);
      expect(profileRes.status).toBe(401);
      denied(profileRes);

      const refreshRes = await makeRequest('post', '/auth/refresh-token').set('Cookie', `refreshToken=${foreignRt}`);
      log.observe('ADMIN', 'POST', '/auth/refresh-token', refreshRes);
      expect(refreshRes.status).toBe(401);
      denied(refreshRes);

      const keys: string[] = await f.redis.keys('*');
      const bullKeys = keys.filter((k) => k.startsWith('bull:'));
      expect(bullKeys.some((k) => k.startsWith('bull:prod'))).toBe(false);
    } finally {
      log.save();
    }
  });
});
