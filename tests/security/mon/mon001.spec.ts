import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied } from '@helpers/security/assertion.helper';
import { checkAll, evidence, findKeys, OTHER_STUDENT_KEYS, useMonSecurity } from './mon.security.helper';

describe('MON001 - Security: giám sát ca thi', () => {
  const fixture = useMonSecurity();

  it('SEC-MON001-01: sinh viên và giảng viên không được phân công không xem được danh sách lượt làm bài của ca thi', async () => {
    const f = fixture(), log = evidence('SEC-MON001-01');
    try {
      const set = await f.set([{ codes: ['101'], layout: [[2]] }]);
      const s = await f.session(set.examSetId, { duration: 60 }); // giám thị: gv01
      const others = await f.extraStudents(3);
      for (const st of others) await f.attempt(s.examSessionId, st, set.exams[0].examId, { warningCount: 2, ip: '10.1.1.1' });
      const route = `/exam-attempts/exam-sessions/${s.examSessionId}`;

      const student = await f.http('get', route, SEED_ACCOUNTS.STUDENT_1);
      log.observe('STUDENT', 'GET', '/exam-attempts/exam-sessions/:id', student);
      const teacher = await f.http('get', route, SEED_ACCOUNTS.TEACHER_2);
      log.observe('UNASSIGNED_TEACHER', 'GET', '/exam-attempts/exam-sessions/:id', teacher);

      checkAll([
        ['sv01 bị từ chối', () => authorizationDenied(student)],
        ['sv01 không thấy dữ liệu thí sinh khác', () => expect(findKeys(student.body, OTHER_STUDENT_KEYS)).toEqual([])],
        ['gv02 (không được phân công) bị từ chối', () => authorizationDenied(teacher)],
        ['gv02 không thấy dữ liệu thí sinh', () => expect(findKeys(teacher.body, OTHER_STUDENT_KEYS)).toEqual([])],
      ]);
    } finally {
      log.save();
    }
  });
});
