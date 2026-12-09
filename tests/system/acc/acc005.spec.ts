import { test, expect } from '@playwright/test';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { SysAccFixture, loginUi } from './acc.system.helper';

test.describe('ACC005 - System: Khóa và mở khóa tài khoản trên giao diện', () => {
  let fx: SysAccFixture;

  test.beforeEach(async () => {
    fx = new SysAccFixture();
    await fx.init();
  });

  test.afterEach(async () => {
    await fx.cleanup();
  });

  test('ST-ACC005-01: Admin khóa rồi mở khóa tài khoản thành công và dữ liệu đồng bộ sau reload', async ({ page }) => {
    const { account, username } = await fx.createStudent('sv02');

    await loginUi(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

    await page.goto('/admin/account');
    const searchInput = page.getByPlaceholder('Tìm kiếm username hoặc email...');
    await searchInput.fill(username);
    await searchInput.press('Enter');

    const row = page.locator('tr', { hasText: username }).first();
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

    const toggleReloaded = page.locator('tr', { hasText: username }).first().locator('button[role="switch"]');
    await expect(toggleReloaded).toHaveAttribute('aria-checked', 'false');
    expect((await fx.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } })).status).toBe('INACTIVE');

    await toggleReloaded.click();
    await expect(toggleReloaded).toHaveAttribute('aria-checked', 'true');
    expect((await fx.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } })).status).toBe('ACTIVE');
  });
});
