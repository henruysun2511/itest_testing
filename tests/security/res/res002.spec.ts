import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { useSecurityRes, evidence, setup, resultRow, assign, call, grad, resultSnapshot, authorized, authorizationDenied } from './res.security.helper';

describe('RES002 - Security: Phân quyền phân công chấm thi', () => {
  const fixture = useSecurityRes();
  it('SEC-RES002-01: Sinh viên và giảng viên không thể phân công hoặc phân công lại người chấm', async () => {
    const f = fixture(), log = evidence('SEC-RES002-01');
    try {
      const fresh = async () => {
        const x = await setup(f);
        const { r } = await resultRow(f, x.s.examSessionId, x.e.examId, 0);
        return { ...x, r };
      };
      const observations: Array<{response: import('supertest').Response; before: unknown; after: unknown}> = [];
      for (const [role, user] of [['STUDENT', SEED_ACCOUNTS.STUDENT_1], ['TEACHER', SEED_ACCOUNTS.TEACHER_1]] as const) {
        for (const action of ['assign', 'reassign'] as const) {
          const x = await fresh();
          if (action === 'reassign') await assign(f, x.r.resultId, f.otherTeacher, 'FINAL_APPROVER');
          const body = action === 'assign'
            ? { examSessionCode: x.s.examSessionCode, teacherIds: [f.teacher], role: 'FINAL_APPROVER' }
            : { examSessionCode: x.s.examSessionCode, oldTeacherId: f.otherTeacher, newTeacherId: f.teacher, role: 'FINAL_APPROVER' };
          const before = await resultSnapshot(f, [x.r.resultId]);
          const response = await call(f, action === 'assign' ? 'post' : 'patch', grad + '/' + action, user, body);
          const after = await resultSnapshot(f, [x.r.resultId]);
          log.observe(role, action === 'assign' ? 'POST' : 'PATCH', grad + '/' + action, response,
            { unchanged: isDeepStrictEqual(before, after) });
          observations.push({ response, before, after });

          // Independent positive control with the same payload shape, never
          // dependent on the outcome or state of the unauthorized request.
          const control = await fresh();
          if (action === 'reassign') await assign(f, control.r.resultId, f.otherTeacher, 'FINAL_APPROVER');
          const ok = await call(f, action === 'assign' ? 'post' : 'patch', grad + '/' + action, SEED_ACCOUNTS.ADMIN,
            { ...body, examSessionCode: control.s.examSessionCode });
          log.observe('ADMIN', action === 'assign' ? 'POST' : 'PATCH', grad + '/' + action, ok);
          expect(authorized(ok).count).toBe(1);
          const rows = await f.db.resultGrading.findMany({ where: { resultId: control.r.resultId } });
          expect(rows).toHaveLength(1);
          expect(rows[0]).toMatchObject({ teacherId: f.teacher, role: 'FINAL_APPROVER', status: 'ASSIGNED' });
        }
      }
      for (const x of observations) {
        authorizationDenied(x.response);
        expect(x.after).toEqual(x.before);
      }
    } finally { log.save(); }
  }, 120000);
});
