// Helper đăng nhập trình duyệt cho Playwright
import type { Page } from '@playwright/test';

export async function loginInBrowser(page: Page, _username: string, _password: string): Promise<void> {
  await page.goto('/auth/login');
}
