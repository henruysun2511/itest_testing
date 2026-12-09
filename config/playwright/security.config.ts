import { defineConfig } from '@playwright/test';
import base from './playwright.config';
/** Security có kiểm tra phía trình duyệt (XSS, Local Storage…). */
export default defineConfig({
  ...base,
  testDir: '../../tests/security-browser',
  outputDir: '../../reports/security/browser-results',
  retries: 0,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: '../../reports/security/browser-results.json' }]],
});
