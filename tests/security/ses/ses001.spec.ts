import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { api, answerKey, evidence, useSecuritySes } from './ses.security.helper';

describe('SES001 - Security: Phân quyền tạo ca thi', () => {
  const fixture = useSecuritySes();
  it('SEC-SES001-01: STUDENT và TEACHER không được tạo ca đơn lẻ hoặc hàng loạt', async () => {
    const f = fixture(), log = evidence('SEC-SES001-01');
    try {
      const set = await f.set(1), exam = set.exams[0];
      const callers = [
        { role: 'STUDENT' as const, user: SEED_ACCOUNTS.STUDENT_1 },
        { role: 'TEACHER' as const, user: SEED_ACCOUNTS.TEACHER_1 },
      ];
      const observations = [];
      for (const { role, user } of callers) {
        for (const bulk of [false, true]) {
          // Unique code per request prevents a duplicate-code error masking missing authorization.
          const body = f.body(set.examSetId, role + (bulk ? '-BULK' : '-SINGLE'), { teacherIds: [f.teacher] });
          const route = api + (bulk ? '/bulk' : '');
          const cacheBefore = await f.redis.get(answerKey(exam.examId));
          const res = await (await f.http('post', route, user)).req.send(bulk ? [body] : body);
          const rows = await f.db.examSession.findMany({ where: { examSessionCode: body.examSessionCode } });
          const assignments = await f.db.examSessionTeacher.count({ where: { examSessionId: { in: rows.map(r => r.examSessionId) } } });
          const unchanged = rows.length === 0 && assignments === 0 && isDeepStrictEqual(await f.redis.get(answerKey(exam.examId)), cacheBefore);
          log.observe(role, 'POST', route, res, { unchanged, count: rows.length });
          observations.push({ role, bulk, res, unchanged });
        }
      }
      // Positive control: same valid payload shape, separate codes, legitimate ADMIN.
      for (const bulk of [false, true]) {
        const route = api + (bulk ? '/bulk' : '');
        const body = f.body(set.examSetId, bulk ? 'ADMIN-BULK' : 'ADMIN-SINGLE', { teacherIds: [f.teacher] });
        const res = await (await f.http('post', route)).req.send(bulk ? [body] : body);
        const rows = await f.db.examSession.findMany({ where: { examSessionCode: body.examSessionCode } });
        log.observe('ADMIN', 'POST', route, res, { count: rows.length });
        authorized(res);
        expect(rows).toEqual([expect.objectContaining({ createdBy: f.admin, status: 'NOT_STARTED', isLocked: false })]);
        expect(await f.db.examSessionTeacher.count({ where: { examSessionId: rows[0].examSessionId, teacherId: f.teacher } })).toBe(1);
      }
      for (const { res, unchanged } of observations) { authorizationDenied(res); expect(unchanged).toBe(true); }
    } finally { log.save(); }
  }, 60000);
});
