import {
  SEED_ACCOUNTS,
  authorizationDenied,
  evidence,
  useSecurityAcc,
} from './acc.security.helper';

describe('ACC005 - Security: Phân quyền khóa và xóa tài khoản quản trị', () => {
  const fixture = useSecurityAcc();

  it('SEC-ACC005-01: TEACHER và STUDENT bị từ chối khi khóa hoặc xóa tài khoản admin01', async () => {
    const f = fixture();
    const log = evidence('SEC-ACC005-01');
    try {
      const targetId = f.adminId;
      const callers = [
        { role: 'TEACHER' as const, user: SEED_ACCOUNTS.TEACHER_1 },
        { role: 'STUDENT' as const, user: SEED_ACCOUNTS.STUDENT_1 },
      ];

      for (const { role, user } of callers) {
        const lockRes = await (await f.http('patch', `/accounts/${targetId}/status`, user)).req.send({
          status: 'INACTIVE',
        });
        const accAfterLock = await f.db.account.findUniqueOrThrow({ where: { accountId: targetId } });
        const unchangedLock = accAfterLock.status === 'ACTIVE' && accAfterLock.deletedAt === null;
        log.observe(role, 'PATCH', '/accounts/:accountid/status', lockRes, { unchanged: unchangedLock });
        authorizationDenied(lockRes);
        expect(unchangedLock).toBe(true);

        const delRes = await (await f.http('delete', `/accounts/${targetId}`, user)).req;
        const accAfterDel = await f.db.account.findUniqueOrThrow({ where: { accountId: targetId } });
        const unchangedDel = accAfterDel.status === 'ACTIVE' && accAfterDel.deletedAt === null;
        log.observe(role, 'DELETE', '/accounts/:accountid', delRes, { unchanged: unchangedDel });
        authorizationDenied(delRes);
        expect(unchangedDel).toBe(true);
      }
    } finally {
      await f.db.account.update({ where: { accountId: f.adminId }, data: { status: 'ACTIVE', deletedAt: null } });
      log.save();
    }
  });
});
