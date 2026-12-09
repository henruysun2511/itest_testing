import { SysAccFixture } from './acc.system.helper';
import { makeRequest } from '../../../helpers/integration/http.helper';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';

describe('ACC001 - System API', () => {
  let fx: SysAccFixture;
  beforeEach(async () => { fx = new SysAccFixture(); await fx.init(); });
  afterEach(async () => { await fx?.cleanup(); });
  it('ST-ACC001-08a - Tài khoản INACTIVE bị từ chối và không cấp token', async () => {
    const { account, username } = await fx.createStudent('locked01', { status: 'INACTIVE' });
    const res = await makeRequest('post', '/auth/login').send({ username, password: SEED_PASSWORD });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(res.body.success).toBe(false);
    expect(res.body.data?.accessToken).toBeUndefined();
    expect(res.body.accessToken).toBeUndefined();
    expect(await fx.db.token.count({ where: { accountId: account.accountId } })).toBe(0);
  });
});
