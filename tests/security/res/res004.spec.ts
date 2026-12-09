import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { useSecurityRes, evidence, setup, resultRow, call, results, resultSnapshot, authorized, resultAccessDenied } from './res.security.helper';

describe('RES004 - Security: Bảo vệ kết quả thi và chống IDOR', () => {
  const fixture = useSecurityRes();
  it('SEC-RES004-01: Sinh viên không thể liệt kê hoặc truy cập 20 kết quả của sinh viên khác', async () => {
    const f = fixture(), log = evidence('SEC-RES004-01');
    try {
      const own = await setup(f);
      const { r: ownResult } = await resultRow(f, own.s.examSessionId, own.e.examId, 0, 7, 'PUBLISHED');
      const victims: string[] = [];
      const sessionIds: string[] = [];
      // Three fixture-owned results per session, with unique real result IDs.
      while (victims.length < 20) {
        const x = await setup(f);
        sessionIds.push(x.s.examSessionId);
        for (let i = 1; i < f.students.length && victims.length < 20; i++) {
          const { r } = await resultRow(f, x.s.examSessionId, x.e.examId, i, 8, 'PUBLISHED');
          victims.push(r.resultId);
        }
      }
      expect(new Set(victims).size).toBe(20);
      const before = await resultSnapshot(f, [ownResult.resultId, ...victims]);

      // Confirm existing resources and the authenticated actor before testing denial.
      const me = await call(f, 'get', results + '/me', SEED_ACCOUNTS.STUDENT_1);
      log.observe('STUDENT', 'GET', results + '/me', me, { count: Array.isArray(me.body?.data) ? me.body.data.length : 0 });

      const ownDetail = await call(f, 'get', results + '/' + ownResult.resultId, SEED_ACCOUNTS.STUDENT_1);
      log.observe('STUDENT', 'GET', results + '/:result-id', ownDetail);

      const admin = await call(f, 'get', results + '/search?limit=100&examSessionId=' + sessionIds[0], SEED_ACCOUNTS.ADMIN);
      log.observe('ADMIN', 'GET', results + '/search', admin);

      const list = await call(f, 'get', results + '/search?limit=100', SEED_ACCOUNTS.STUDENT_1);
      log.observe('STUDENT', 'GET', results + '/search', list);
      const denied = [];
      for (const id of victims) {
        const response = await call(f, 'get', results + '/' + id, SEED_ACCOUNTS.STUDENT_1);
        log.observe('STUDENT', 'GET', results + '/:result-id', response);
        denied.push(response);
      }
      const after = await resultSnapshot(f, [ownResult.resultId, ...victims]);
      log.observe('STUDENT', 'GET', results + '/search', list, { unchanged: isDeepStrictEqual(before, after) });
      // Scope-restricted success is permitted by the workbook for listing only.
      if (list.status === 200) {
        const rows = authorized(list);
        expect(Array.isArray(rows)).toBe(true);
        expect(rows.every((row: any) => row.studentId === f.students[0].studentId && !victims.includes(row.resultId))).toBe(true);
        const ownCount = await f.db.result.count({ where: { examAttempt: { studentId: f.students[0].studentId } } });
        expect(list.body.meta.total).toBeLessThanOrEqual(ownCount);
      } else resultAccessDenied(list);
      for (const response of denied) resultAccessDenied(response);
      expect(after).toEqual(before);

      // Validate controls after collecting all 20 unauthorized observations.
      const mine = authorized(me);
      expect(Array.isArray(mine)).toBe(true);
      expect(mine).toEqual(expect.arrayContaining([expect.objectContaining({ resultId: ownResult.resultId, studentId: f.students[0].studentId })]));
      expect(mine.every((row: any) => row.studentId === f.students[0].studentId)).toBe(true);
      expect(authorized(ownDetail)).toMatchObject({ resultId: ownResult.resultId, studentId: f.students[0].studentId });
      const known = authorized(admin);
      expect(Array.isArray(known)).toBe(true);
      expect(known.map((row: any) => row.resultId)).toEqual(expect.arrayContaining(victims.slice(0, 3)));
    } finally { log.save(); }
  }, 180000);
});
