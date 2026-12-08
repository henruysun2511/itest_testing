import { test, expect } from '@playwright/test';
import { SEED_ACCOUNTS, SEED_PASSWORD, SEED_SESSIONS } from '../../../helpers/database/seed.constants';

test.describe('SES - System UI (/admin/examSession)', () => {
  test('TC_SES_SYS_001: Admin đăng nhập và xem được danh sách ca thi đã seed', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByPlaceholder('Tên đăng nhập').fill(SEED_ACCOUNTS.ADMIN);
    await page.getByPlaceholder('Mật khẩu').fill(SEED_PASSWORD);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

    await page.goto('/admin/examSession');
    await expect(page.getByText(SEED_SESSIONS.IN_PROGRESS).first()).toBeVisible({ timeout: 15_000 });
  });
});
