import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied } from '@helpers/security/assertion.helper';
import { checkAll, evidence, fakeJpeg, faceQueue, sleep, useMonSecurity } from './mon.security.helper';

describe('MON002 - Security: xác thực khuôn mặt', () => {
  const fixture = useMonSecurity();

  it('SEC-MON002-01: sinh viên không gửi được ảnh xác thực cho lượt làm bài của thí sinh khác', async () => {
    const f = fixture(), log = evidence('SEC-MON002-01');
    const q = await faceQueue(); // tạm dừng hàng đợi: không gửi ảnh thử nghiệm tới dịch vụ AI thật
    let victimAttempt = '';
    try {
      const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
      const s = await f.session(set.examSetId, { duration: 60, isCameraRequired: true });
      const [attacker] = f.students;
      const [victim] = await f.extraStudents(1);
      await f.register(s.examSessionId, attacker);
      await f.register(s.examSessionId, victim);
      const att = await f.attempt(s.examSessionId, victim, set.exams[0].examId, { status: 'IN_PROGRESS' });
      victimAttempt = att.examAttemptId;
      const token = await f.token(SEED_ACCOUNTS.STUDENT_1);

      const responses = [];
      for (let i = 0; i < 3; i++) {
        const res = await request(environment.backendUrl).post('/exam-attempts/exam-sessions/verify-face')
          .set('Authorization', 'Bearer ' + token).timeout({ response: 15000, deadline: 20000 })
          .field('examAttemptId', att.examAttemptId).field('occurredAt', new Date().toISOString())
          .attach('face', fakeJpeg(30 * 1024), { filename: 'face.jpg', contentType: 'image/jpeg' });
        log.observe('STUDENT', 'POST', '/exam-attempts/exam-sessions/verify-face', res);
        responses.push(res);
      }
      await sleep(3000);
      const jobs = (await q.waiting()).filter((j: any) => j.data?.examAttemptId === att.examAttemptId);
      const after = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
      const frauds = await f.db.fraudDetail.count({ where: { examAttemptId: att.examAttemptId } });

      checkAll([
        ...responses.map((r, i): [string, () => void] => [`yêu cầu ${i + 1} bị từ chối`, () => authorizationDenied(r)]),
        ['không có công việc nào trong hàng đợi cho lượt của nạn nhân', () => expect(jobs).toHaveLength(0)],
        ['nạn nhân không có bản ghi vi phạm mới', () => expect(frauds).toBe(0)],
        ['warning_count của nạn nhân không đổi', () => expect(after.warningCount).toBe(0)],
      ]);
    } finally {
      try { await q.close(victimAttempt ? [victimAttempt] : []); } finally { log.save(); }
    }
  });
});
