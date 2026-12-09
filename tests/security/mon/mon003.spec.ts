import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied } from '@helpers/security/assertion.helper';
import { checkAll, evidence, useMonSecurity } from './mon.security.helper';

describe('MON003 - Security: ghi nhận vi phạm', () => {
  const fixture = useMonSecurity();

  it('SEC-MON003-01: sinh viên không ghi được vi phạm hàng loạt cho lượt làm bài của sinh viên khác', async () => {
    const f = fixture(), log = evidence('SEC-MON003-01');
    try {
      const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
      const s = await f.session(set.examSetId, { duration: 60 });
      const [victim] = await f.extraStudents(1);
      await f.register(s.examSessionId, f.students[0]);
      const att = await f.attempt(s.examSessionId, victim, set.exams[0].examId, { status: 'IN_PROGRESS', warningCount: 0 });

      const responses = [];
      for (let i = 0; i < 5; i++) {
        const res = await f.send('post', `/exam-attempts/${att.examAttemptId}/frauds`, SEED_ACCOUNTS.STUDENT_1, { fraudType: 'FACE_MISMATCH' });
        log.observe('STUDENT', 'POST', '/exam-attempts/:id/frauds', res);
        responses.push(res);
      }
      const after = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });

      checkAll([
        ...responses.map((r, i): [string, () => void] => [`yêu cầu ${i + 1} bị từ chối`, () => authorizationDenied(r)]),
        ['warning_count của nạn nhân vẫn bằng 0', () => expect(after.warningCount).toBe(0)],
        ['fraud_level của nạn nhân vẫn NULL', () => expect(after.fraudLevel).toBeNull()],
      ]);
    } finally {
      log.save();
    }
  });
});
