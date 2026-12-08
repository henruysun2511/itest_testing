import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({ ...base, testDir: '../../tests/bootstrap', testMatch: '**/*.system.spec.ts' });
