import {
  SEED_ACCOUNTS,
  authorizationDenied,
  evidence,
  useSecuritySec,
} from './sec.security.helper';

describe('NFR-SEC007 - Security: Ngăn chặn thu thập hàng loạt thông tin cá nhân', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC007-05: STUDENT bị từ chối khi truy xuất danh sách accounts, students, teachers, results, exam-registrations', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC007-05');
    try {
      const { session } = await f.createInProgressSessionWithExam(f.teacherId, `${f.prefix}-reg`);

      const endpoints = [
        { url: '/accounts?limit=100&search=@', template: '/accounts' },
        { url: '/students?limit=100', template: '/students' },
        { url: '/teachers', template: '/teachers' },
        { url: '/results/search?limit=100', template: '/results/search' },
        { url: `/exam-registrations/${session.examSessionId}`, template: '/exam-registrations/:examsessionid' },
      ];

      for (const ep of endpoints) {
        const res = await (await f.http('get', ep.url, SEED_ACCOUNTS.STUDENT_1)).req;
        log.observe('STUDENT', 'GET', ep.template, res);
        authorizationDenied(res);
      }
    } finally {
      log.save();
    }
  });
});
