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
    try {
      const adminRole = await f.db.role.findUniqueOrThrow({ where: { roleName: 'ADMIN' } });
      const studentRole = await f.db.role.findUniqueOrThrow({ where: { roleName: 'STUDENT' } });

      const delAdmin = await (await f.http('delete', `/roles/${adminRole.roleId}`, SEED_ACCOUNTS.ADMIN)).req;
      log.observe('ADMIN', 'DELETE', '/roles/:roleid', delAdmin);
      expect([400, 403]).toContain(delAdmin.status);
      denied(delAdmin);

      const putAdmin = await (
        await f.http('put', `/roles/${adminRole.roleId}`, SEED_ACCOUNTS.ADMIN)
      ).req.send({ roleName: 'ADMIN_OLD' });
      log.observeHttp('ADMIN', 'PATCH', '/roles/:roleid', putAdmin.status, putAdmin.body?.success ?? null, putAdmin.body?.data != null);
      expect([400, 403]).toContain(putAdmin.status);
      denied(putAdmin);

      const delStudent = await (await f.http('delete', `/roles/${studentRole.roleId}`, SEED_ACCOUNTS.ADMIN)).req;
      log.observe('ADMIN', 'DELETE', '/roles/:roleid', delStudent);
      expect([400, 403]).toContain(delStudent.status);
      denied(delStudent);

      const roles = await f.db.role.findMany({ where: { roleName: { in: ['ADMIN', 'TEACHER', 'STUDENT'] }, deletedAt: null } });
      expect(roles).toHaveLength(3);

      f.tokens.clear();
      const freshAdminToken = await f.token(SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);
      expect(decodeJwtPayload(freshAdminToken).roleName).toBe('ADMIN');
    } finally {
      await f.db.role.update({
        where: { roleId: adminRole.roleId },
        data: { roleName: 'ADMIN', deletedAt: null },
      });
      await f.db.role.update({
        where: { roleId: studentRole.roleId },
        data: { roleName: 'STUDENT', deletedAt: null },
      });
      log.save();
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
      await f.db.role.update({
        where: { roleId: adminRole.roleId },
        data: { roleName: 'ADMIN', deletedAt: null },
      });
      await f.db.role.update({
        where: { roleId: studentRole.roleId },
        data: { roleName: 'STUDENT', deletedAt: null },
      });
      log.save();
    }
  });
});
