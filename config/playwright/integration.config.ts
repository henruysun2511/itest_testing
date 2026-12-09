import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  testDir: '../../tests/integration-browser',
  outputDir: '../../reports/integration/browser-results',
  retries: 0,
  workers: 1,
  reporter: [['json']],
});
