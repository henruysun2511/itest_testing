import {
  SEED_ACCOUNTS,
  authorized,
  denied,
  evidence,
  makeRequest,
  useSecurityAcc,
} from './acc.security.helper';

describe('ACC008 - Security: Chặn tạo vai trò khi chưa đăng nhập', () => {
  const fixture = useSecurityAcc();

  it('SEC-ACC008-01: Yêu cầu POST /roles không có token bị từ chối 401 và không tạo vai trò ANON_ROLE', async () => {
    const f = fixture();
    const log = evidence('SEC-ACC008-01');
    try {
      await f.db.role.deleteMany({ where: { roleName: 'ANON_ROLE' } });
      const res = await makeRequest('post', '/roles').send({
        roleName: 'ANON_ROLE',
        description: 'x',
      });
      if (res.body?.data?.roleId) f.trackRole(res.body.data.roleId);
      expect(res.status).toBe(401);
      denied(res);

      const listRes = await (await f.http('get', '/roles', SEED_ACCOUNTS.ADMIN)).req;
      const roles = authorized(listRes);
      log.observe('ADMIN', 'GET', '/roles', listRes, { count: Array.isArray(roles) ? roles.length : 0 });
      const found = Array.isArray(roles) && roles.some((r: any) => r.roleName === 'ANON_ROLE');
      expect(found).toBe(false);
    } finally {
      log.save();
    }
  });
});
