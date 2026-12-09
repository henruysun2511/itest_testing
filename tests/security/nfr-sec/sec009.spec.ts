import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  authorizationDenied,
  decodeJwtPayload,
  denied,
  evidence,
  makeRequest,
  useSecuritySec,
} from './sec.security.helper';

describe('NFR-SEC009 - Security: Bảo vệ vai trò cốt lõi & chống leo thang qua import hàng loạt', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC009-02: Bảo vệ các vai trò mặc định ADMIN, TEACHER, STUDENT khỏi xóa hoặc đổi tên', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC009-02');
    const roles = await f.db.role.findMany({ where: { roleName: { in: ['ADMIN', 'TEACHER', 'STUDENT'] }, deletedAt: null } });
    expect(roles).toHaveLength(3);
    try {
      for (const role of roles) {
        const url = '/roles/' + role.roleId;
        const remove = await (await f.http('delete', url, SEED_ACCOUNTS.ADMIN)).req;
        const afterRemove = await f.db.role.findUnique({ where: { roleId: role.roleId } });
        log.observe('ADMIN', 'DELETE', '/roles/:roleid', remove, { unchanged: afterRemove?.roleName === role.roleName && afterRemove?.deletedAt === null });
        expect([400,403]).toContain(remove.status);
        denied(remove);
        expect(afterRemove).toEqual(role);
        const rename = await (await f.http('put', url, SEED_ACCOUNTS.ADMIN)).req.send({ roleName: role.roleName + '_OLD' });
        const afterRename = await f.db.role.findUnique({ where: { roleId: role.roleId } });
        log.observe('ADMIN', 'PUT', '/roles/:roleid', rename, { unchanged: afterRename?.roleName === role.roleName && afterRename?.deletedAt === null });
        expect([400,403]).toContain(rename.status);
        denied(rename);
        expect(afterRename).toEqual(role);
      }
      f.tokens.clear();
      const freshAdminToken = await f.token(SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);
      expect(decodeJwtPayload(freshAdminToken).roleName).toBe('ADMIN');
    } finally {
      try {
        // Restore only fixture environment core-role changes, if the protection failed.
        for (const role of roles) {
          const current = await f.db.role.findUnique({ where: { roleId: role.roleId } });
          if (!current) throw Error('Core role was physically deleted; restore dedicated test database before continuing');
          if (current.roleName !== role.roleName || current.deletedAt !== role.deletedAt)
            await f.db.role.update({ where: { roleId: role.roleId }, data: { roleName: role.roleName, deletedAt: role.deletedAt } });
        }
      } finally { log.save(); }
    }
  });

  it('SEC-SEC009-04: STUDENT không thể lợi dụng POST /accounts/bulk để tạo tài khoản ADMIN', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC009-04');
    try {
      const evilUsername = `${f.prefix}-evil01`;
      const res = await (await f.http('post', '/accounts/bulk', SEED_ACCOUNTS.STUDENT_1)).req.send({
        roleName: 'ADMIN',
        accounts: [{ username: evilUsername, password: SEED_PASSWORD, code: `${f.prefix}-X001` }],
      });
      const notCreated = (await f.db.account.findUnique({ where: { username: evilUsername } })) === null;
      log.observe('STUDENT', 'POST', '/accounts/bulk', res, { unchanged: notCreated });
      authorizationDenied(res);
      expect(notCreated).toBe(true);

      const loginEvil = await makeRequest('post', '/auth/login').send({
        username: evilUsername,
        password: SEED_PASSWORD,
      });
      expect(loginEvil.status).toBeGreaterThanOrEqual(400);
      expect(loginEvil.body?.success).toBe(false);
    } finally {
      log.save();
    }
  });
});
