import { test, expect } from '../../../playwright/fixtures/acc.fixture';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { loginUi } from './acc.system.helper';

test.describe('ACC003 - System: Thêm tài khoản Sinh viên qua /admin/account', () => {
  test('ST-ACC003-01a: Admin thêm tài khoản Sinh viên thành công qua modal', async ({ fx, page,}) => {
    const username = `${fx.prefix}-svmoi01`;
    const studentCode = `26A4${fx.prefix.slice(-6)}`;

    await loginUi(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

    await page.goto('/admin/account');
    await page.getByRole('button', { name: 'Thêm tài khoản' }).click();

    console.log('Modal DOM after click:', await page.evaluate(() => Array.from(document.querySelectorAll('[class*="modal"]')).map((el) => ({ tag: el.tagName, className: (el as HTMLElement).className, style: (el as HTMLElement).style.cssText }))));
    const modal = page.locator('.ant-modal-container');
    await expect(modal).toBeVisible();

    await modal.getByPlaceholder('Nhập tên đăng nhập...').fill(username);
    await modal.getByPlaceholder('Nhập mật khẩu...').fill('Abc12');
    await modal.getByPlaceholder('Nhập lại mật khẩu...').fill('Abc12');

    await modal.locator('.ant-select-selector').click();
    await page.locator('.ant-select-dropdown:visible').getByText('STUDENT', { exact: true }).click();

    await modal.getByPlaceholder('Nhập mã sinh viên...').fill(studentCode);
    await modal.getByRole('button', { name: 'Tạo tài khoản' }).click();

    await expect(page.getByText(/Thêm tài khoản thành công|Tạo tài khoản thành công/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await fx.trackUsername(username);

    const searchInput = page.getByPlaceholder('Tìm kiếm username hoặc email...');
    await searchInput.fill(username);
    await searchInput.press('Enter');

    const row = page.locator('tr', { hasText: username }).first();
    await expect(row).toBeVisible({ timeout: 10_000 });
    await expect(row).toContainText('STUDENT');
    await expect(row).toContainText('Local');
    await expect(row.locator('button[role="switch"]')).toHaveAttribute('aria-checked', 'true');
  });
});
