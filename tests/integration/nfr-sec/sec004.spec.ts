import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { ok, useFixture } from './sec.helper';

describe('NFR-SEC004 - Integration: Tham số hóa truy vấn SQL chống SQL Injection', () => {
  const fixture = useFixture();

  it('IT-SEC004-01: Truy vấn tìm kiếm tài khoản và kết quả với chuỗi SQLi không lỗi DB và không lộ cột password', async () => {
    const f = fixture();

    const accRes = await (
      await f.http('get', "/accounts?search=%27%20OR%201%3D1--", SEED_ACCOUNTS.ADMIN)
    ).req;
    ok(accRes);
    expect(JSON.stringify(accRes.body)).not.toContain('"password"');

    const resSearch = await (
      await f.http('get', "/results/search?studentCode=%25%27%20UNION%20SELECT%20password%20FROM%20accounts--", SEED_ACCOUNTS.ADMIN)
    ).req;
    ok(resSearch);
    expect(JSON.stringify(resSearch.body)).not.toContain('"password"');
  });
});
