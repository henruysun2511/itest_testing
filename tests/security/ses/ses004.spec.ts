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
      // Use valid DTOs and independent baseline states. PAUSE belongs to /pause-state, not /status.
      const actions = [
        { method: 'patch', suffix: '/status', body: { status: 'IN_PROGRESS' }, name: 'START', from: 'NOT_STARTED', to: 'IN_PROGRESS' },
        { method: 'patch', suffix: '/status', body: { status: 'FINISHED' }, name: 'DIRECT-FINISH', from: 'IN_PROGRESS', to: null },
        { method: 'patch', suffix: '/pause-state', body: { isPaused: true }, name: 'PAUSE', from: 'IN_PROGRESS', to: 'PAUSE' },
        { method: 'patch', suffix: '/pause-state', body: { isPaused: false }, name: 'RESUME', from: 'PAUSE', to: 'IN_PROGRESS' },
        { method: 'post', suffix: '/close', body: undefined, name: 'CLOSE', from: 'IN_PROGRESS', to: 'FINISHED' },
      ] as const;
      const observations = [];
      for (const { role, user } of callers) {
        for (const action of actions) {
          const s = await f.session(set.examSetId, role + '-' + action.name, { status: action.from });
          await f.register(s.examSessionId, 0);
          if (action.from !== 'NOT_STARTED') {
            await f.attempt(s.examSessionId, 0, e.examId, {
              status: action.from === 'PAUSE' ? 'PAUSE' : 'IN_PROGRESS',
              startTime: new Date(Date.now() - 60000), lastResumedAt: new Date(Date.now() - 60000)
            });
            await f.draft(s.examSessionId, 0, e.questionId);
          }
          expect(await f.db.examSessionTeacher.count({ where: { examSessionId: s.examSessionId, teacherId: f.otherTeacher } })).toBe(0);
          const read = () => sessionSnapshot(f, s.examSessionId, [e.examId]);
          const before = await read();
          expect(before.session.status).toBe(action.from);
          const req = (await f.http(action.method, api + '/' + s.examSessionId + action.suffix, user)).req;
          const res = await (action.body ? req.send(action.body) : req);
          const after = await read(), unchanged = isDeepStrictEqual(before, after);
          log.observe(role, action.method === 'patch' ? 'PATCH' : 'POST', api + '/:id' + action.suffix, res, { unchanged });
          observations.push({ res, unchanged, status: after.session.status, expected: action.from });
        }
      }
      // Positive controls establish that the same requests work for ADMIN and the assigned teacher.
      for (const {role,user} of [{role:'ADMIN',user:SEED_ACCOUNTS.ADMIN},{role:'TEACHER',user:SEED_ACCOUNTS.TEACHER_1}] as const) {
        for (const action of actions) {
          const s = await f.session(set.examSetId, role + '-' + action.name, { status: action.from });
          const req = (await f.http(action.method, api + '/' + s.examSessionId + action.suffix, user)).req;
          const res = await (action.body ? req.send(action.body) : req);
          log.observe(role, action.method === 'patch' ? 'PATCH' : 'POST', api + '/:id' + action.suffix, res);
          if (action.to === null) {
            // A direct finish bypasses the close transaction and must be rejected even for authorized actors.
            expect(res.status).toBe(400);
            expect(res.body?.success).toBe(false);
          } else {
            authorized(res);
          }
          expect((await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: s.examSessionId } })).status).toBe(action.to ?? action.from);
        }
      }
      for (const { res, unchanged, status, expected } of observations) {
        authorizationDenied(res); expect(unchanged).toBe(true); expect(status).toBe(expected);
      }
    } finally { log.save(); }
  }, 120000);
});
