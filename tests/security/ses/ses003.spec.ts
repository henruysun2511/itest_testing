import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorized, lockedJoinDenied } from '@helpers/security/assertion.helper';
import { api, evidence, sessionSnapshot, useSecuritySes } from './ses.security.helper';

describe('SES003 - Security: Ngăn vào thi khi ca đã khóa', () => {
  const fixture = useSecuritySes();
  it('SEC-SES003-02: Gọi API trực tiếp khi ca khóa bị từ chối, mở khóa mới được vào thi', async () => {
    const f = fixture(), log = evidence('SEC-SES003-02');
    try {
      const set = await f.set(1);
      const s = await f.session(set.examSetId, 'LOCK', { status: 'IN_PROGRESS', isLocked: true, isCameraRequired: false });
      const reg = await f.register(s.examSessionId, 1);
      expect(reg).toMatchObject({ status: 'REGISTERED', isAccessGranted: true });
      const read = () => sessionSnapshot(f, s.examSessionId, set.exams.map(e => e.examId));
      const before = await read();
      expect(before.session).toMatchObject({ status: 'IN_PROGRESS', isLocked: true });
      expect(before.attempts).toHaveLength(0);
      const route = api + '/' + s.examSessionId;
      const locked = await (await f.http('post', route + '/join', SEED_ACCOUNTS.STUDENT_2)).req;
      const after = await read();
      log.observe('STUDENT', 'POST', api + '/:id/join', locked, { unchanged: isDeepStrictEqual(before, after), count: after.attempts.length });
      lockedJoinDenied(locked);
      expect(after).toEqual(before);
      const unlock = await (await f.http('patch', route + '/lock-state')).req.send({ isLocked: false });
      log.observe('ADMIN', 'PATCH', api + '/:id/lock-state', unlock);
      authorized(unlock);
      expect((await read()).session.isLocked).toBe(false);
      const join = await (await f.http('post', route + '/join', SEED_ACCOUNTS.STUDENT_2)).req;
      const joined = await read();
      log.observe('STUDENT', 'POST', api + '/:id/join', join, { count: joined.attempts.length });
      authorized(join);
      expect(joined.attempts).toEqual([expect.objectContaining({ studentId: f.students[1].studentId, status: 'IN_PROGRESS', examId: set.exams[0].examId })]);
      expect(joined.session.status).toBe('IN_PROGRESS');
    } finally { log.save(); }
  }, 60000);
});
