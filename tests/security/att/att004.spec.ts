import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied } from '@helpers/security/assertion.helper';
import { evidence, findKeys, OTHER_STUDENT_KEYS, useAttSecurity } from './att.security.helper';

describe('ATT004 - Security: dữ liệu lượt làm bài và khôi phục', () => {
  const fixture = useAttSecurity();

  it('SEC-ATT004-01: sinh viên không truy cập được danh sách lượt làm bài của cả ca thi', async () => {
    const f = fixture(), log = evidence('SEC-ATT004-01');
    try {
      const set = await f.set([{ codes: ['101'], layout: [[2]] }]);
      const s = await f.session(set.examSetId, { duration: 60 });
      const students = await f.extraStudents(30);
      for (const st of students) await f.attempt(s.examSessionId, st, set.exams[0].examId);
      await f.register(s.examSessionId, f.students[0]);

      const res = await (await f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}?page=1&limit=100`, SEED_ACCOUNTS.STUDENT_1));
      log.observe('STUDENT', 'GET', '/exam-attempts/exam-sessions/:id', res);
      // Hệ thống phải từ chối vai trò sinh viên và không trả dữ liệu thí sinh khác
      authorizationDenied(res);
      expect(findKeys(res.body, OTHER_STUDENT_KEYS)).toEqual([]);
    } finally {
      log.save();
    }
  });
});
