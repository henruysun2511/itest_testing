import { defineConfig } from '@playwright/test';
import base from './playwright.config';
/** Security có kiểm tra phía trình duyệt (XSS, Local Storage…). */
export default defineConfig({
  ...base,
  testDir: '../../tests/security-browser',
  outputDir: '../../reports/security/browser-results',
  // Browser traces can contain auth cookies and biometric metadata. Keep reports minimal.
  use: { ...base.use, trace: 'off', screenshot: 'off', video: 'off' },
  retries: 0,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || '../../reports/security/browser-results.json' }]],
});
