import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  authorizationDenied,
  authorized,
  denied,
  evidence,
  makeRequest,
  ok,
  useSecuritySec,
} from './sec.security.helper';

const ZERO_UUID = '00000000-0000-0000-0000-000000000000';

describe('NFR-SEC008 - Security: Rà quét API chưa xác thực, ma trận phân quyền & IDOR kết quả thi', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC008-01: Toàn bộ API nghiệp vụ được bảo vệ đều từ chối 401 khi chưa đăng nhập', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC008-01');
    try {
      const protectedRoutes: Array<{ method: 'get' | 'post' | 'patch' | 'delete'; url: string; template: string }> = [
        { method: 'get', url: '/accounts', template: '/accounts' },
        { method: 'post', url: '/accounts', template: '/accounts' },
        { method: 'get', url: '/roles', template: '/roles' },
        { method: 'post', url: '/roles', template: '/roles' },
        { method: 'get', url: '/profiles', template: '/profiles' },
        { method: 'get', url: '/students', template: '/students' },
        { method: 'get', url: '/teachers', template: '/teachers' },
        { method: 'get', url: '/courses', template: '/courses' },
        { method: 'get', url: '/exam-sets', template: '/exam-sets' },
        { method: 'get', url: `/exams/${ZERO_UUID}/detail`, template: '/exams/:examid/detail' },
        { method: 'get', url: '/exam-sessions', template: '/exam-sessions' },
        { method: 'post', url: '/exam-sessions', template: '/exam-sessions' },
        { method: 'get', url: `/exam-registrations/${ZERO_UUID}`, template: '/exam-registrations/:examsessionid' },
        { method: 'get', url: `/exam-attempts/exam-sessions/${ZERO_UUID}`, template: '/exam-attempts/exam-sessions/:examsessionid' },
        { method: 'get', url: '/results/me', template: '/results/me' },
        { method: 'get', url: '/results/search', template: '/results/search' },
        { method: 'post', url: '/storage/signed-url', template: '/storage/signed-url' },
        { method: 'get', url: '/settings', template: '/settings' },
      ];

      for (const r of protectedRoutes) {
        const res = await makeRequest(r.method, r.url);
        log.observe('UNAUTHENTICATED', r.method.toUpperCase() as any, r.template, res);
        expect(res.status).toBe(401);
        denied(res);
      }
    } finally {
      log.save();
    }
  });

  it('SEC-SEC008-03: Ma trận phân quyền — STUDENT bị từ chối 403 trên cả 11 API quản trị', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC008-03');
    try {
      const { account: targetAcc, studentId: targetStuId, studentCode: targetStuCode } = await f.createAccount({
        suffix: 'sv904',
        roleName: 'STUDENT',
      });
      if (!targetStuId || !targetStuCode) throw new Error('Missing student fixture identity');
      const teacherRole = await f.db.role.findUniqueOrThrow({ where: { roleName: 'TEACHER' } });
      const { session, exam } = await f.createInProgressSessionWithExam(f.teacherId, `${f.prefix}-reg`);

      const adminCalls: Array<{
        method: 'post' | 'put' | 'patch' | 'delete';
        url: string;
        template: string;
        body?: Record<string, unknown> | Record<string, unknown>[];
      }> = [
        {
          method: 'post',
          url: '/accounts/bulk',
          template: '/accounts/bulk',
          body: { roleName: 'STUDENT', accounts: [{ username: `${f.prefix}-b1`, password: SEED_PASSWORD, code: 'B1' }] },
        },
        { method: 'delete', url: `/accounts/${targetAcc.accountId}`, template: '/accounts/:accountid' },
        {
          method: 'patch',
          url: `/accounts/${targetAcc.accountId}/status`,
          template: '/accounts/:accountid/status',
          body: { status: 'INACTIVE' },
        },
        { method: 'put', url: `/roles/${teacherRole.roleId}`, template: '/roles/:roleid', body: { roleName: 'HACKED' } },
        { method: 'delete', url: `/roles/${teacherRole.roleId}`, template: '/roles/:roleid' },
        {
          method: 'post',
          url: '/exam-sessions',
          template: '/exam-sessions',
          body: {
            examSessionCode: `${f.prefix}-UNAUTH-ES`,
            examSetId: session.examSetId,
            date: new Date(Date.now() + 3600000).toISOString(),
            room: 'P.101',
            duration: 60,
            teacherIds: [f.teacherId],
          },
        },
        {
          method: 'patch',
          url: `/exam-sessions/${session.examSessionId}/status`,
          template: '/exam-sessions/:examsessionid/status',
          body: { status: 'FINISHED' },
        },
        {
          method: 'post',
          url: `/exam-registrations/${session.examSessionId}`,
          template: '/exam-registrations/:examsessionid',
          body: [{ studentCode: targetStuCode, fullName: 'Test student', dateOfBirth: '2004-01-25', candidateNumber: '999' }],
        },
        { method: 'patch', url: `/exams/${exam.examId}`, template: '/exams/:examid', body: { status: 'ACCEPTED' } },
        {
          method: 'patch',
          url: '/exam-attempts/retake-permission',
          template: '/exam-attempts/retake-permission',
          body: { examSessionId: session.examSessionId, studentId: targetStuId, studentCode: targetStuCode },
        },
        {
          method: 'post',
          url: `/exam-attempts/${session.examSessionId}/force-submit/selected`,
          template: '/exam-attempts/:examsessionid/force-submit/selected',
          body: { studentIds: [targetStuId], studentCodes: [targetStuCode] },
        },
      ];

      for (const call of adminCalls) {
        const req = (await f.http(call.method, call.url, SEED_ACCOUNTS.STUDENT_1)).req;
        const res = call.body ? await req.send(call.body) : await req;
        log.observeHttp(
          'STUDENT',
          call.method.toUpperCase() as any,
          call.template,
          res.status,
          res.body?.success ?? null,
          res.body?.data != null
        );
        if (res.status !== 403) {
          throw new Error(`${call.method.toUpperCase()} ${call.template}: expected HTTP 403, received ${res.status}`);
        }
        authorizationDenied(res);
      }

      const accStillActive = await f.db.account.findUniqueOrThrow({ where: { accountId: targetAcc.accountId } });
      expect(accStillActive.status).toBe('ACTIVE');
      expect(accStillActive.deletedAt).toBeNull();
    } finally {
      log.save();
    }
  });

  it('SEC-SEC008-06: STUDENT không thể xem kết quả hoặc bài tự luận của thí sinh khác (IDOR)', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC008-06');
    try {
      const { username: u1, studentId: s1, studentCode: c1 } = await f.createAccount({
        suffix: 'res1',
        roleName: 'STUDENT',
      });
      const { studentId: s2, studentCode: c2 } = await f.createAccount({ suffix: 'res2', roleName: 'STUDENT' });
      const { session, exam } = await f.createInProgressSessionWithExam(f.teacherId, c2!);

      const att1 = await f.db.examAttempt.create({
        data: {
          examSessionId: session.examSessionId,
          studentId: s1!,
          examId: exam.examId,
          examCode: '101',
          ip: '127.0.0.1',
          status: 'COMPLETED',
        },
      });
      const res1 = await f.db.result.create({
        data: { examAttemptId: att1.examAttemptId, status: 'PUBLISHED', scoreDetail: { totalScore: 8 } },
      });

      const att2 = await f.db.examAttempt.create({
        data: {
          examSessionId: session.examSessionId,
          studentId: s2!,
          examId: exam.examId,
          examCode: '101',
          ip: '127.0.0.1',
          status: 'COMPLETED',
        },
      });
      const res2 = await f.db.result.create({
        data: { examAttemptId: att2.examAttemptId, status: 'PUBLISHED', scoreDetail: { totalScore: 9 } },
      });

      const rGet = await (await f.http('get', `/results/${res2.resultId}`, u1, SEED_PASSWORD)).req;
      log.observe('STUDENT', 'GET', '/results/:resultid', rGet);
      expect([403,404]).toContain(rGet.status);
      expect(rGet.body?.success).toBe(false);
      expect(rGet.body?.data ?? null).toBeNull();

      const rSearch = await (await f.http('get', `/results/search?studentCode=${c2}`, u1, SEED_PASSWORD)).req;
      log.observe('STUDENT', 'GET', '/results/search', rSearch);
      authorizationDenied(rSearch);

      const rEssay = await (
        await f.http('get', `/results/${res2.resultId}/essay-answers/grading`, u1, SEED_PASSWORD)
      ).req;
      log.observe('STUDENT', 'GET', '/results/:resultid/essay-answers/grading', rEssay);
      authorizationDenied(rEssay);

      const rMe = await (await f.http('get', '/results/me', u1, SEED_PASSWORD)).req;
      const myResults = authorized(rMe);
      log.observe('STUDENT', 'GET', '/results/me', rMe, { count: Array.isArray(myResults) ? myResults.length : 0 });
      expect(Array.isArray(myResults)).toBe(true);
      expect(myResults.some((r: any) => r.resultId === res1.resultId)).toBe(true);
      expect(myResults.some((r: any) => r.resultId === res2.resultId)).toBe(false);
    } finally {
      log.save();
    }
  });
});
