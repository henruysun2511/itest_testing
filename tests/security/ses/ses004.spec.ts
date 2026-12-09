import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { api, evidence, sessionSnapshot, useSecuritySes } from './ses.security.helper';

describe('SES004 - Security: Phân quyền điều khiển ca thi', () => {
  const fixture = useSecuritySes();
  it('SEC-SES004-01: STUDENT và TEACHER không được phân công không thể điều khiển ca', async () => {
    const f = fixture(), log = evidence('SEC-SES004-01');
    try {
      const set = await f.set(1), e = set.exams[0];
      const callers = [
        { role: 'STUDENT' as const, user: SEED_ACCOUNTS.STUDENT_1 },
        { role: 'UNASSIGNED_TEACHER' as const, user: SEED_ACCOUNTS.TEACHER_2 },
      ];
      const actions = [
        { method: 'patch' as const, suffix: '/status', body: { status: 'FINISHED' }, name: 'FINISH' },
        // FINISHED is an invalid direct transition; PAUSE is valid. Test both so a 400 cannot hide missing authorization.
        { method: 'patch' as const, suffix: '/status', body: { status: 'PAUSE' }, name: 'STATUS-VALID' },
        { method: 'patch' as const, suffix: '/pause-state', body: { isPaused: true }, name: 'PAUSE' },
        { method: 'post' as const, suffix: '/close', body: undefined, name: 'CLOSE' },
      ];
      const observations = [];
      for (const { role, user } of callers) {
        for (const action of actions) {
          // Independent session per negative scenario: a vulnerability cannot poison the next baseline.
          const s = await f.session(set.examSetId, role + '-' + action.name, { status: 'IN_PROGRESS' });
          await f.register(s.examSessionId, 0);
          await f.attempt(s.examSessionId, 0, e.examId, { status: 'IN_PROGRESS', startTime: new Date(Date.now() - 60000), lastResumedAt: new Date(Date.now() - 60000) });
          await f.draft(s.examSessionId, 0, e.questionId);
          expect(await f.db.examSessionTeacher.count({ where: { examSessionId: s.examSessionId, teacherId: f.otherTeacher } })).toBe(0);
          const read = () => sessionSnapshot(f, s.examSessionId, [e.examId]);
          const before = await read();
          expect(before.session.status).toBe('IN_PROGRESS');
          const req = (await f.http(action.method, api + '/' + s.examSessionId + action.suffix, user)).req;
          const res = await (action.body ? req.send(action.body) : req);
          const after = await read(), unchanged = isDeepStrictEqual(before, after);
          log.observe(role, action.method === 'patch' ? 'PATCH' : 'POST', api + '/:id' + action.suffix, res, { unchanged });
          observations.push({ res, unchanged, status: after.session.status });
        }
      }
      // Positive controls on independent owned sessions for valid operations only.
      for (const action of actions.slice(1)) {
        const s = await f.session(set.examSetId, 'ADMIN-' + action.name, { status: 'IN_PROGRESS' });
        const req = (await f.http(action.method, api + '/' + s.examSessionId + action.suffix)).req;
        const res = await (action.body ? req.send(action.body) : req);
        log.observe('ADMIN', action.method === 'patch' ? 'PATCH' : 'POST', api + '/:id' + action.suffix, res);
        authorized(res);
        expect((await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: s.examSessionId } })).status).toBe(action.name === 'CLOSE' ? 'FINISHED' : 'PAUSE');
      }
      for (const { res, unchanged, status } of observations) {
        authorizationDenied(res); expect(unchanged).toBe(true); expect(status).toBe('IN_PROGRESS');
      }
    } finally { log.save(); }
  }, 120000);
});
