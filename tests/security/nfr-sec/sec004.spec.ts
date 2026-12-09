import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  denied,
  evidence,
  makeRequest,
  useSecuritySec,
} from './sec.security.helper';

describe('NFR-SEC004 - Security: Chống Mass Assignment & Reflected XSS', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC004-01: Từ chối các trường ngoài danh sách cho phép khi tạo tài khoản và cập nhật hồ sơ', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC004-01');
    try {
      const adminRole = await f.db.role.findUniqueOrThrow({ where: { roleName: 'ADMIN' } });
      const { account: otherAcc } = await f.createAccount({ suffix: 'otherprof', roleName: 'STUDENT' });
      const { username: stuUser } = await f.createAccount({ suffix: 'selfprof', roleName: 'STUDENT' });

      const targetUsername = `${f.prefix}-sv950`;
      const createRes = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send({
        username: targetUsername,
        password: SEED_PASSWORD,
        roleName: 'STUDENT',
        code: `${f.prefix}-950`,
        status: 'ACTIVE',
        roleId: adminRole.roleId,
        isAdmin: true,
      });
      const notCreated = (await f.db.account.findUnique({ where: { username: targetUsername } })) === null;
      log.observe('ADMIN', 'POST', '/accounts', createRes, { unchanged: notCreated });
      expect(createRes.status).toBe(400);
      denied(createRes);
      expect(notCreated).toBe(true);

      const profBefore = await f.db.profile.findUniqueOrThrow({ where: { accountId: otherAcc.accountId } });
      const putRes = await (await f.http('put', '/profiles', stuUser, SEED_PASSWORD)).req.send({
        fullName: 'Hacked Name',
        accountId: otherAcc.accountId,
      });
      const profAfter = await f.db.profile.findUniqueOrThrow({ where: { accountId: otherAcc.accountId } });
      const profUnchanged = profAfter.fullName === profBefore.fullName;
      log.observeHttp('STUDENT', 'PATCH', '/profiles', putRes.status, putRes.body?.success ?? null, putRes.body?.data != null, {
        unchanged: profUnchanged,
      });
      expect(putRes.status).toBe(400);
      denied(putRes);
      expect(profUnchanged).toBe(true);
    } finally {
      log.save();
    }
  });

  it('SEC-SEC004-05: Mã hóa an toàn tham số error trên /auth/error để chống Reflected XSS', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC004-05');
    try {
      const xssPayload = '<script>alert(document.domain)</script>';
      const res = await makeRequest('get', `/auth/error?error=${encodeURIComponent(xssPayload)}`);
      log.observe('STUDENT', 'GET', '/auth/error', res);
      const rawBody = res.text || JSON.stringify(res.body || '');
      expect(rawBody).not.toContain('<script>alert(document.domain)</script>');
    } finally {
      log.save();
    }
  });
});
