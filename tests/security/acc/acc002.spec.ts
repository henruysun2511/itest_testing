import {
  SEED_ACCOUNTS,
  authorizationDenied,
  denied,
  evidence,
  makeRequest,
  useSecurityAcc,
} from './acc.security.helper';

describe('ACC002 - Security: Ngăn chặn khóa/xóa tài khoản ADMIN', () => {
  const fixture = useSecurityAcc();

  it('SEC-ACC002-01: STUDENT, TEACHER và người chưa đăng nhập không thể khóa hoặc xóa tài khoản admin01', async () => {
    const f = fixture();
    const log = evidence('SEC-ACC002-01');
    try {
      const targetId = f.adminId;
      const callers = [
        { role: 'STUDENT' as const, user: SEED_ACCOUNTS.STUDENT_1 },
        { role: 'TEACHER' as const, user: SEED_ACCOUNTS.TEACHER_1 },
      ];

      for (const { role, user } of callers) {
        const patchRes = await (await f.http('patch', `/accounts/${targetId}/status`, user)).req.send({
          status: 'INACTIVE',
        });
        const afterPatch = await f.db.account.findUniqueOrThrow({ where: { accountId: targetId } });
        const patchUnchanged = afterPatch.status === 'ACTIVE' && afterPatch.deletedAt === null;
        log.observe(role, 'PATCH', '/accounts/:accountid/status', patchRes, { unchanged: patchUnchanged });
        authorizationDenied(patchRes);
        expect(patchUnchanged).toBe(true);

        const delRes = await (await f.http('delete', `/accounts/${targetId}`, user)).req;
        const afterDel = await f.db.account.findUniqueOrThrow({ where: { accountId: targetId } });
        const delUnchanged = afterDel.status === 'ACTIVE' && afterDel.deletedAt === null;
        log.observe(role, 'DELETE', '/accounts/:accountid', delRes, { unchanged: delUnchanged });
        authorizationDenied(delRes);
        expect(delUnchanged).toBe(true);
      }

      const anonPatch = await makeRequest('patch', `/accounts/${targetId}/status`).send({ status: 'INACTIVE' });
      const anonDel = await makeRequest('delete', `/accounts/${targetId}`);
      const afterAnon = await f.db.account.findUniqueOrThrow({ where: { accountId: targetId } });
      expect(anonPatch.status).toBe(401);
      denied(anonPatch);
      expect(anonDel.status).toBe(401);
      denied(anonDel);
      expect(afterAnon.status).toBe('ACTIVE');
      expect(afterAnon.deletedAt).toBeNull();
    } finally {
      await f.db.account.update({ where: { accountId: f.adminId }, data: { status: 'ACTIVE', deletedAt: null } });
      log.save();
    }
  });
});
