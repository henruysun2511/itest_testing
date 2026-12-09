import { SysAccFixture } from './acc.system.helper';
import { makeRequest } from '../../../helpers/integration/http.helper';
import { loginViaApi } from '../../../helpers/integration/auth.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

describe('ACC008 - System API', () => {
  let fx: SysAccFixture;
  beforeEach(async () => { fx = new SysAccFixture(); await fx.init(); });
  afterEach(async () => { await fx?.cleanup(); });
  it('ST-ACC008-08d - API tài khoản từ chối STUDENT và TEACHER với HTTP 403', async () => {
    const { account: target } = await fx.createStudent('rbac-target');
    const tokens = await Promise.all([SEED_ACCOUNTS.STUDENT_1, SEED_ACCOUNTS.TEACHER_1].map(u => loginViaApi(u, SEED_PASSWORD)));
    for (const [i, token] of tokens.entries()) {
      const username = fx.prefix + '-forbidden-' + i;
      const create = await makeRequest('post', '/accounts', token).send({ username, password: 'Abc12', roleName: 'STUDENT', code: fx.prefix.slice(-6) + i });
      expect(create.status).toBe(403);
      expect(create.body.success).toBe(false);
      expect(await fx.db.account.count({ where: { username } })).toBe(0);
      const list = await makeRequest('get', '/accounts', token);
      expect(list.status).toBe(403);
      expect(list.body.success).toBe(false);
      const patch = await makeRequest('patch', '/accounts/' + target.accountId + '/status', token).send({ status: 'INACTIVE' });
      expect(patch.status).toBe(403);
      const del = await makeRequest('delete', '/accounts/' + target.accountId, token);
      expect(del.status).toBe(403);
    }
    expect(await fx.db.account.findUniqueOrThrow({ where: { accountId: target.accountId } })).toMatchObject({ status: 'ACTIVE', deletedAt: null });
  });
});
