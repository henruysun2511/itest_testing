import { test, expect } from '../../../playwright/fixtures/acc.fixture';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { loginUi } from './acc.system.helper';

test.describe('ACC006 - System: Đổi mật khẩu trên /student/profile', () => {
  test('ST-ACC006-01: Sinh viên đổi mật khẩu thành công, mật khẩu cũ bị từ chối và mật khẩu mới đăng nhập được', async ({ fx, page,
    browser,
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
    const skipBtn = page.getByRole('button', { name: 'Bỏ qua', exact:true });
    await expect(skipBtn).toBeVisible();
    await skipBtn.click();
    const fresh = await browser.newContext({baseURL:page.url().split('/student')[0]});
    try {
      const login = await fresh.newPage();
      await login.goto('/auth/login');
      await login.getByPlaceholder('Tên đăng nhập',{exact:true}).fill(username);
      await login.getByPlaceholder('Mật khẩu',{exact:true}).fill(SEED_PASSWORD);
      const [denied] = await Promise.all([
        login.waitForResponse(r => r.request().method()==='POST' && new URL(r.url()).pathname.endsWith('/auth/login'),{timeout:15000}),
        login.getByRole('button',{name:'Đăng nhập',exact:true}).click(),
      ]);
      expect(denied.ok()).toBe(false);
      await expect(login.getByText(/Mật khẩu không đúng/i).first()).toBeVisible({ timeout:10000 });
      await expect(login).toHaveURL(/\/auth\/login/);
      await loginUi(login, username, 'NewPass1');
      await expect(login).toHaveURL(/\/student/, { timeout:15000 });
    } finally { await fresh.close(); }
  });
});
