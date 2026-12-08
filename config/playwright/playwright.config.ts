import { defineConfig, devices } from '@playwright/test';
import { environment } from '../environment';

export default defineConfig({
  testDir: '../../tests/system',
  outputDir: '../../reports/system/test-results',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['allure-playwright', { resultsDir: 'allure-results' }],
    ['html', { outputFolder: 'reports/system/playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: environment.frontendUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
