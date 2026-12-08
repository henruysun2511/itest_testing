import { expect, type Page } from '@playwright/test';

export async function loginInBrowser(page: Page, username: string, password: string,
  role?: 'admin' | 'teacher' | 'student'): Promise<void> {
  await page.goto('/auth/login');
  await page.getByPlaceholder('Tên đăng nhập', { exact: true }).fill(username);
  await page.getByPlaceholder('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(url => role
    ? url.pathname === '/' + role || url.pathname.startsWith('/' + role + '/')
    : /^\/(admin|teacher|student)(\/|$)/.test(url.pathname), { timeout: 30000 });
}
