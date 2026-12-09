import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { api, evidence, useSecuritySes } from './ses.security.helper';

function items(res: import('supertest').Response): Array<{examSessionId: string}> {
  const data = authorized(res);
  const rows = Array.isArray(data) ? data : data?.data;
  expect(Array.isArray(rows)).toBe(true);
  return rows;
}
describe('SES002 - Security: Bảo vệ dữ liệu ca thi', () => {
  const fixture = useSecuritySes();
  it('SEC-SES002-01: Sinh viên không truy cập được danh sách hoặc tìm kiếm quản trị', async () => {
    const f = fixture(), log = evidence('SEC-SES002-01');
    try {
      const set = await f.set(1);
      const own = await f.session(set.examSetId, 'OWN', { status: 'IN_PROGRESS' });
      const other = await f.session(set.examSetId, 'OTHER', { status: 'IN_PROGRESS' });
      await f.register(own.examSessionId, 0);
      await f.register(other.examSessionId, 1);
      const query = [{ route: api, params: { limit: 100, search: f.prefix } }, { route: api + '/search', params: { limit: 100, examSessionCode: f.prefix } }];
      const denied = [];
      for (const { route, params } of query) {
        const res = await (await f.http('get', route, SEED_ACCOUNTS.STUDENT_1)).req.query(params);
        log.observe('STUDENT', 'GET', route, res);
        denied.push(res);
        const admin = await (await f.http('get', route)).req.query(params);
        log.observe('ADMIN', 'GET', route, admin);
        expect(items(admin).map(r => r.examSessionId).sort()).toEqual([own.examSessionId, other.examSessionId].sort());
      }
      const mine = await (await f.http('get', api + '/my-sessions', SEED_ACCOUNTS.STUDENT_1)).req.query({ search: f.prefix, limit: 100 });
      log.observe('STUDENT', 'GET', api + '/my-sessions', mine);
      expect(items(mine).map(r => r.examSessionId)).toEqual([own.examSessionId]);
      for (const res of denied) authorizationDenied(res);
    } finally { log.save(); }
  }, 60000);
});
