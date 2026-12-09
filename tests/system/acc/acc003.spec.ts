import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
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

    const modal = page.getByRole('dialog', {name:'Thêm tài khoản mới'});
    await expect(modal).toBeVisible();

    await modal.getByPlaceholder('Nhập tên đăng nhập...').fill(username);
    await modal.getByPlaceholder('Nhập mật khẩu...').fill('Abc12');
    await modal.getByPlaceholder('Nhập lại mật khẩu...').fill('Abc12');

    await modal.getByRole('combobox').click();
    await selectAntOption(page, 'STUDENT');

    await modal.getByPlaceholder('Nhập mã sinh viên...').fill(studentCode);
    const [created] = await Promise.all([
      page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/accounts'), {timeout:20000}),
      modal.getByRole('button', { name: 'Tạo tài khoản' }).click(),
    ]);
    expect(created.ok()).toBe(true);
    expect((await created.json()).success).toBe(true);

    await expect(page.getByText(/Thêm tài khoản thành công|Tạo tài khoản thành công/i).first()).toBeVisible({
      timeout: 10_000,
    });

    const account = await fx.trackUsername(username);
    expect(account).toMatchObject({username,type:'LOCAL',status:'ACTIVE'});
    expect(await fx.db.student.findUniqueOrThrow({where:{accountId:account!.accountId}})).toMatchObject({studentCode});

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
