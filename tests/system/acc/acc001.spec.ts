import { test, expect } from '@playwright/test';
import { environment } from '../../../config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { SysAccFixture, loginUi } from './acc.system.helper';

test.describe('ACC001 - System: Đăng nhập & kiểm soát tài khoản bị khóa', () => {
  let fx: SysAccFixture;

  test.beforeEach(async () => {
    fx = new SysAccFixture();
    await fx.init();
  });

  test.afterEach(async () => {
    await fx.cleanup();
  });

  test('ST-ACC001-01a: Quản trị viên đăng nhập thành công, chuyển tới /admin/overview và lưu cookie HttpOnly + token băm', async ({
    page,
    context,
  }) => {
    await loginUi(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);

    await expect(page).toHaveURL(/\/admin\/overview|\/admin/, { timeout: 15_000 });
    await expect(page.getByText('Đăng nhập thành công').first()).toBeVisible({ timeout: 10_000 });

    const cookies = await context.cookies();
    const rtCookie = cookies.find((c) => c.name === 'refreshToken');
    expect(rtCookie).toBeDefined();
    expect(rtCookie!.httpOnly).toBe(true);

    const admin = await fx.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.ADMIN } });
    const dbToken = await fx.db.token.findFirst({
      where: { accountId: admin.accountId },
      orderBy: { createdAt: 'desc' },
    });
    expect(dbToken).not.toBeNull();
    expect(dbToken!.token).not.toBe(rtCookie!.value);
  });

  test('ST-ACC001-08a: Tài khoản bị khóa (INACTIVE) bị từ chối đăng nhập và không cấp token', async ({ request }) => {
    const { account, username } = await fx.createStudent('locked01', { status: 'INACTIVE' });

    const res = await request.post(`${environment.backendUrl}/auth/login`, {
      data: { username, password: SEED_PASSWORD },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);

    const tokensCount = await fx.db.token.count({ where: { accountId: account.accountId } });
    expect(tokensCount).toBe(0);
  });
});
