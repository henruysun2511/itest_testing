import { test, expect } from '../../../playwright/fixtures/acc.fixture';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { loginUi } from './acc.system.helper';

test.describe('ACC001 - System: Đăng nhập & kiểm soát tài khoản bị khóa', () => {
  test('ST-ACC001-01a: Quản trị viên đăng nhập thành công, chuyển tới /admin/overview và lưu cookie HttpOnly + token băm', async ({ fx, page,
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

});
