import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'node:path';
dotenv.config({ path: path.resolve(__dirname, '../../.env.test') });
const { environment } = require('../environment') as typeof import('../environment');

export default defineConfig({
  testDir: '../../tests/system',
  outputDir: '../../reports/system/test-results',
  testIgnore: '**/*.jest.spec.ts',
  fullyParallel: false,
  workers: 1, // shared seed users and Redis configuration
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['allure-playwright', { resultsDir: 'allure-results' }],
    ['html', { outputFolder: 'reports/system/playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: environment.frontendUrl,
    timezoneId: 'Asia/Ho_Chi_Minh',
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
