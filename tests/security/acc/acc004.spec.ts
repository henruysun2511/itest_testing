import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  authorizationDenied,
  decodeJwtPayload,
  evidence,
  useSecurityAcc,
} from './acc.security.helper';

describe('ACC004 - Security: Ngăn chặn leo thang đặc quyền qua sửa đổi vai trò', () => {
  const fixture = useSecurityAcc();

  it('SEC-ACC004-01: STUDENT không thể xem hoặc đổi tên vai trò ADMIN/STUDENT', async () => {
    const f = fixture();
    const log = evidence('SEC-ACC004-01');
    try {
      const adminRole = await f.db.role.findUniqueOrThrow({ where: { roleName: 'ADMIN' } });
      const studentRole = await f.db.role.findUniqueOrThrow({ where: { roleName: 'STUDENT' } });

      const getRolesRes = await (await f.http('get', '/roles', SEED_ACCOUNTS.STUDENT_1)).req;
      log.observe('STUDENT', 'GET', '/roles', getRolesRes);
      authorizationDenied(getRolesRes);

      const putAdminRes = await (
        await f.http('put', `/roles/${adminRole.roleId}`, SEED_ACCOUNTS.STUDENT_1)
      ).req.send({ roleName: 'OLD_ADMIN' });
      const adminAfter = await f.db.role.findUniqueOrThrow({ where: { roleId: adminRole.roleId } });
      log.observeHttp('STUDENT', 'PATCH', '/roles/:roleid', putAdminRes.status, putAdminRes.body?.success ?? null, putAdminRes.body?.data != null, {
        unchanged: adminAfter.roleName === 'ADMIN',
      });
      authorizationDenied(putAdminRes);
      expect(adminAfter.roleName).toBe('ADMIN');

      const putStudentRes = await (
        await f.http('put', `/roles/${studentRole.roleId}`, SEED_ACCOUNTS.STUDENT_1)
      ).req.send({ roleName: 'ADMIN' });
      const studentAfter = await f.db.role.findUniqueOrThrow({ where: { roleId: studentRole.roleId } });
      log.observeHttp('STUDENT', 'PATCH', '/roles/:roleid', putStudentRes.status, putStudentRes.body?.success ?? null, putStudentRes.body?.data != null, {
        unchanged: studentAfter.roleName === 'STUDENT',
      });
      authorizationDenied(putStudentRes);
      expect(studentAfter.roleName).toBe('STUDENT');

      f.tokens.clear();
      const freshToken = await f.token(SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD);
      expect(decodeJwtPayload(freshToken).roleName).toBe('STUDENT');
    } finally {
      log.save();
    }
  });
});
