import { test, expect } from '@playwright/test';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { SysAccFixture, buildAccountsExcel, loginUi } from './acc.system.helper';

test.describe('ACC007 - System: Tạo hàng loạt tài khoản từ Excel', () => {
  let fx: SysAccFixture;

  test.beforeEach(async () => {
    fx = new SysAccFixture();
    await fx.init();
  });

  test.afterEach(async () => {
    await fx.cleanup();
  });

  test('ST-ACC007-01a: Admin tải tệp Excel tạo 3 tài khoản Sinh viên thành công và đăng nhập được', async ({
    page,
    context,
  }) => {
    const rows = [101, 102, 103].map((n) => ({
      username: `${fx.prefix}-sv${n}`,
      password: 'Sv@12345',
      code: `${fx.prefix.slice(-5)}-${n}`,
    }));
    const excelBuffer = buildAccountsExcel(rows);

    await loginUi(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

    await page.goto('/admin/account');
    await page.getByRole('button', { name: /Thêm hàng loạt/i }).click();

    const modal = page.locator('.ant-modal-content');
    await expect(modal).toBeVisible();

    await modal.locator('input[type="file"]').setInputFiles({
      name: 'sv_hop_le.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: excelBuffer,
    });

    const confirmBtn = modal.getByRole('button', { name: /Xác nhận thêm \(3 tài khoản\)/i });
    await expect(confirmBtn).toBeEnabled({ timeout: 10_000 });
    await confirmBtn.click();

    await expect(page.getByText(/Đã thêm thành công 3 tài khoản|Tạo danh sách tài khoản thành công/i).first()).toBeVisible({
      timeout: 15_000,
    });

    for (const r of rows) {
      await fx.trackUsername(r.username);
    }

    const searchInput = page.getByPlaceholder('Tìm kiếm username hoặc email...');
    await searchInput.fill(rows[0].username);
    await searchInput.press('Enter');
    await expect(page.locator('tr', { hasText: rows[0].username }).first()).toContainText('STUDENT');

    await context.clearCookies();
    await page.evaluate(() => localStorage.clear());
    await loginUi(page, rows[0].username, 'Sv@12345');
    await expect(page).toHaveURL(/\/student/, { timeout: 15_000 });
  });
});
