import { test, expect } from '@playwright/test';

test('Bootstrap Playwright Runner', async ({ page }) => {
  await page.setContent('<main><h1>iTEST Bootstrap</h1></main>');
  await expect(page.getByRole('heading', { name: 'iTEST Bootstrap' })).toBeVisible();
});
