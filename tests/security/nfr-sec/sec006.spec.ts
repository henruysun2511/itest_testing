import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  authorizationDenied,
  evidence,
  ok,
  useSecuritySec,
} from './sec.security.helper';

describe('NFR-SEC006 - Security: Bảo vệ đề thi & chống giả mạo lượt thi', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC006-02: STUDENT không thể truy xuất danh sách đề, chi tiết câu hỏi hay PDF ngoài luồng vào thi', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC006-02');
    try {
      const { exam, session } = await f.createInProgressSessionWithExam(f.teacherId, `${f.prefix}-reg`);

      const routes = [
        { url: `/exams/exam-set/${session.examSetId}`, template: '/exams/exam-set/:examsetid' },
        { url: `/exams/${exam.examId}/detail`, template: '/exams/:examid/detail' },
        { url: `/exams/${exam.examId}/pdf`, template: '/exams/:examid/pdf' },
      ];

      for (const r of routes) {
        const res = await (await f.http('get', r.url, SEED_ACCOUNTS.STUDENT_1)).req;
        log.observe('STUDENT', 'GET', r.template, res);
        authorizationDenied(res);
      }
    } finally {
      log.save();
    }
  });

  it('SEC-SEC006-05: STUDENT không thể gửi heartbeat hoặc báo cáo vi phạm cho lượt thi của thí sinh khác', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC006-05');
    try {
      const { username: u1 } = await f.createAccount({ suffix: 'att1', roleName: 'STUDENT' });
      const { username: u2, studentCode: c2 } = await f.createAccount({ suffix: 'att2', roleName: 'STUDENT' });
      const { session } = await f.createInProgressSessionWithExam(f.teacherId, c2!);

      const join2 = ok(await (await f.http('post', `/exam-sessions/${session.examSessionId}/join`, u2, SEED_PASSWORD)).req);
      const attempt2Id = join2.examAttemptId as string;

      const hbRes = await (await f.http('post', `/exam-attempts/${attempt2Id}/heartbeat`, u1, SEED_PASSWORD)).req;
      log.observe('STUDENT', 'POST', '/exam-attempts/:examattemptid/heartbeat', hbRes);
      authorizationDenied(hbRes);

      for (let i = 0; i < 5; i++) {
        const fraudRes = await (
          await f.http('post', `/exam-attempts/${attempt2Id}/frauds`, u1, SEED_PASSWORD)
        ).req.send({ fraudType: 'TAB_SWITCHING' });
        if (i === 0) {
          log.observe('STUDENT', 'POST', '/exam-attempts/:examattemptid/frauds', fraudRes);
        }
        authorizationDenied(fraudRes);
      }

      const fraudCount = await f.db.fraudDetail.count({ where: { examAttemptId: attempt2Id } });
      expect(fraudCount).toBe(0);
    } finally {
      log.save();
    }
  });
});
