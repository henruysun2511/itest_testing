import { test, expect } from '@playwright/test';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { SysAccFixture, loginUi } from './acc.system.helper';

test.describe('ACC006 - System: Đổi mật khẩu trên /student/profile', () => {
  let fx: SysAccFixture;

  test.beforeEach(async () => {
    fx = new SysAccFixture();
    await fx.init();
  });

  test.afterEach(async () => {
    await fx.cleanup();
  });

  test('ST-ACC006-01: Sinh viên đổi mật khẩu thành công, mật khẩu cũ bị từ chối và mật khẩu mới đăng nhập được', async ({
    page,
    context,
  }) => {
    const { username } = await fx.createStudent('cp01', { password: SEED_PASSWORD });

    await loginUi(page, username, SEED_PASSWORD);
    await expect(page).toHaveURL(/\/student/, { timeout: 15_000 });

    await page.goto('/student/profile');
    await page.getByRole('tab', { name: /Bảo mật/i }).click();

    await page.locator('#oldPassword').fill(SEED_PASSWORD);
    await page.locator('#password').fill('NewPass1');
    await page.locator('#passwordConfirm').fill('NewPass1');
    await page.getByRole('button', { name: /CẬP NHẬT MẬT KHẨU/i }).click();

    await expect(page.getByText(/Đổi mật khẩu thành công/i).first()).toBeVisible({ timeout: 10_000 });
    const skipBtn = page.getByRole('button', { name: 'Bỏ qua' });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    await context.clearCookies();
    await page.evaluate(() => localStorage.clear());

    await loginUi(page, username, SEED_PASSWORD);
    await expect(page.getByText(/Mật khẩu không đúng/i).first()).toBeVisible({ timeout: 10_000 });

    await loginUi(page, username, 'NewPass1');
    await expect(page).toHaveURL(/\/student/, { timeout: 15_000 });
  });
});
