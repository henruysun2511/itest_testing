import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  evidence,
  makeRequest,
  useSecuritySec,
} from './sec.security.helper';

const rateLimitEnabled = process.env.SECURITY_RATE_LIMIT_INTEGRATION === 'yes' && process.env.AUTOMATION_RATE_LIMIT_READY === 'yes' ? it : it.skip;

describe('NFR-SEC002 - Security: Giới hạn tần suất đăng nhập (Rate Limiting)', () => {
  const fixture = useSecuritySec();

  rateLimitEnabled('SEC-SEC002-05: Chặn từ yêu cầu đăng nhập thứ 11 trong 30 giây và cho phép lại sau 60 giây', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC002-05');
    try {
      const responses = [];
      for (let i = 1; i <= 12; i++) {
        const res = await makeRequest('post', '/auth/login').send({
          username: `${f.prefix}-brute-${i}`,
          password: 'WrongPassword!123',
        });
        responses.push(res);
        if (i >= 11) {
          log.observe('STUDENT', 'POST', '/auth/login', res);
        }
      }

      for (const res of responses.slice(0,10)) { expect([400,401,403,404]).toContain(res.status); expect(res.body?.success).toBe(false); }
      expect(responses[10].status).toBe(429);
      expect(responses[11].status).toBe(429);
      expect(responses[10].body?.success).toBe(false);

      await new Promise((r) => setTimeout(r, 61000));

      const retryRes = await makeRequest('post', '/auth/login').send({
        username: SEED_ACCOUNTS.STUDENT_1,
        password: SEED_PASSWORD,
      });
      log.observe('STUDENT', 'POST', '/auth/login', retryRes);
      expect(retryRes.status).toBe(200);
      expect(retryRes.body?.success).toBe(true);
    } finally {
      log.save();
    }
  }, 90000);
});
