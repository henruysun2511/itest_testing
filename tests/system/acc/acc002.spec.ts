import { test, expect } from '@playwright/test';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { SysAccFixture, loginUi } from './acc.system.helper';

test.describe('ACC002 - System: Khóa tài khoản trên giao diện /admin/account', () => {
  let fx: SysAccFixture;

  test.beforeEach(async () => {
    fx = new SysAccFixture();
    await fx.init();
  });

  test.afterEach(async () => {
    await fx.cleanup();
  });

  test('ST-ACC002-01a: Quản trị viên tắt công tắc trạng thái để khóa tài khoản và giữ nguyên sau reload', async ({ page }) => {
    const { account, username } = await fx.createStudent('test01');

    await loginUi(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

    await page.goto('/admin/account');
    const searchInput = page.getByPlaceholder('Tìm kiếm username hoặc email...');
    await searchInput.fill(username);
    await searchInput.press('Enter');

    const row = page.locator('tr', { hasText: username }).first();
    await expect(row).toBeVisible({ timeout: 10_000 });

    const toggle = row.locator('button[role="switch"]');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await toggle.click();

    await expect(page.getByText(/Cập nhật trạng thái thành công|Đổi trạng thái thành công/i).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');

    await page.reload();
    await page.getByPlaceholder('Tìm kiếm username hoặc email...').fill(username);
    await page.getByPlaceholder('Tìm kiếm username hoặc email...').press('Enter');
    await expect(page.locator('tr', { hasText: username }).first().locator('button[role="switch"]')).toHaveAttribute(
      'aria-checked',
      'false'
    );

    const dbAcc = await fx.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });
    expect(dbAcc.status).toBe('INACTIVE');
  });
});
