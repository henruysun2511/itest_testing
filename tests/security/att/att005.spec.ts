import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied } from '@helpers/security/assertion.helper';
import { evidence, useAttSecurity } from './att.security.helper';

describe('ATT005 - Security: nộp bài và thu bài', () => {
  const fixture = useAttSecurity();

  it('SEC-ATT005-01: sinh viên không dùng được chức năng thu bài để nộp bài của thí sinh khác', async () => {
    const f = fixture(), log = evidence('SEC-ATT005-01');
    try {
      const set = await f.set([{ codes: ['101'], layout: [[2]] }]);
      const s = await f.session(set.examSetId, { duration: 60 });
      const [a, b] = f.students;
      await f.register(s.examSessionId, a);
      await f.register(s.examSessionId, b);
      const attB = await f.attempt(s.examSessionId, b, set.exams[0].examId);

      const res = await f.send('post', `/exam-attempts/${s.examSessionId}/force-submit/selected`, a.username,
        { studentIds: [b.studentId], studentCodes: [b.studentCode] });
      log.observe('STUDENT', 'POST', '/exam-attempts/:id/force-submit/selected', res);
      authorizationDenied(res);

      const after = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attB.examAttemptId } });
      expect(after.status).toBe('IN_PROGRESS');
      expect(await f.db.result.count({ where: { examAttemptId: attB.examAttemptId } })).toBe(0);
    } finally {
      log.save();
    }
  });
});
