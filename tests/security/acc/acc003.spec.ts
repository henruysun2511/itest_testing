import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  authorizationDenied,
  denied,
  evidence,
  makeRequest,
  useSecurityAcc,
} from './acc.security.helper';

describe('ACC003 - Security: Ngăn chặn tạo tài khoản trái phép', () => {
  const fixture = useSecurityAcc();

  it('SEC-ACC003-01: STUDENT, TEACHER không được phân công và người chưa đăng nhập không thể tạo tài khoản', async () => {
    const f = fixture();
    const log = evidence('SEC-ACC003-01');
    try {
      const assignedTeacher = await f.createAccount({ suffix: 't1', roleName: 'TEACHER' });
      const unassignedTeacher = await f.createAccount({ suffix: 't2', roleName: 'TEACHER' });
      const regStudent = await f.createAccount({ suffix: 's1', roleName: 'STUDENT' });
      const { session } = await f.createInProgressSession(assignedTeacher.teacherId!, regStudent.studentCode!);

      const payloads = [
        {
          role: 'STUDENT' as const,
          user: SEED_ACCOUNTS.STUDENT_1,
          route: '/accounts',
          template: '/accounts',
          username: `${f.prefix}-stu-admin`,
          roleName: 'ADMIN',
        },
        {
          role: 'STUDENT' as const,
          user: SEED_ACCOUNTS.STUDENT_1,
          route: `/accounts/${session.examSessionId}`,
          template: '/accounts/:examsessionid',
          username: `${f.prefix}-stu-es`,
          roleName: 'STUDENT',
        },
        {
          role: 'UNASSIGNED_TEACHER' as const,
          user: unassignedTeacher.username,
          route: `/accounts/${session.examSessionId}`,
          template: '/accounts/:examsessionid',
          username: `${f.prefix}-unassigned-es`,
          roleName: 'ADMIN',
        },
      ];

      for (const item of payloads) {
        const res = await (await f.http('post', item.route, item.user)).req.send({
          username: item.username,
          password: SEED_PASSWORD,
          roleName: item.roleName,
          code: `C-${item.username}`,
        });
        const created = await f.db.account.findUnique({ where: { username: item.username } });
        if (created) f.trackAccount(created.accountId);
        log.observe(item.role, 'POST', item.template, res, { unchanged: created === null });
        authorizationDenied(res);
        expect(created).toBeNull();
      }

      const anonUsername = `${f.prefix}-anon`;
      const anonRes = await makeRequest('post', '/accounts').send({
        username: anonUsername,
        password: SEED_PASSWORD,
        roleName: 'STUDENT',
        code: `C-${anonUsername}`,
      });
      expect(anonRes.status).toBe(401);
      denied(anonRes);
      expect(await f.db.account.findUnique({ where: { username: anonUsername } })).toBeNull();
    } finally {
      log.save();
    }
  });
});
