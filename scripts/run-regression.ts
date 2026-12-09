import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import {
  loadRegressionSuite,
  RegressionSuite,
  RegressionTestLevel,
} from '../tests/regression/regression-runner';

const suiteName = process.argv[2] || 'smoke';
if (!['smoke', 'critical', 'full'].includes(suiteName)) {
  throw new Error(`Unknown regression suite "${suiteName}". Use smoke, critical, or full.`);
}

const suite = loadRegressionSuite(suiteName as RegressionSuite);
const repoRoot = path.resolve(__dirname, '..');
const reportsDir = path.join(repoRoot, 'reports', 'regression', suite.suite);
fs.mkdirSync(reportsDir, { recursive: true });

const runners: Record<RegressionTestLevel, { cli: string; config: string }> = {
  unit: { cli: 'node_modules/jest/bin/jest.js', config: 'config/jest/jest.unit.config.ts' },
  integration: { cli: 'node_modules/jest/bin/jest.js', config: 'config/jest/jest.integration.config.ts' },
  system: { cli: 'node_modules/@playwright/test/cli.js', config: 'config/playwright/playwright.config.ts' },
};

for (const level of ['unit', 'integration', 'system'] as const) {
  const files = suite.cases[level];
  if (files.length === 0) continue;

  for (const file of files) {
    if (!fs.existsSync(path.join(repoRoot, file))) {
      throw new Error(`Regression test file does not exist: ${file}`);
    }
  }

  const groups = level === 'system'
    ? [
        { runner: runners.system, files: files.filter(f => !f.endsWith('.jest.spec.ts')), browser: true, label: 'system-ui' },
        { runner: { cli: runners.unit.cli, config: 'config/jest/jest.system.config.ts' }, files: files.filter(f => f.endsWith('.jest.spec.ts')), browser: false, label: 'system-api' },
      ]
    : [{ runner: runners[level], files, browser: false, label: level }];
  for (const group of groups) {
    if (!group.files.length) continue;
    const args = group.browser
      ? [group.runner.cli, 'test', '--config', group.runner.config, '--workers=1', ...group.files]
      : [group.runner.cli, '--config', group.runner.config, '--runInBand', '--json', '--outputFile='+path.join(reportsDir, group.label+'.json'), ...group.files];
    console.log('[run-regression] '+group.label+': '+group.files.join(', '));
    const result = spawnSync(process.execPath, args, { cwd: repoRoot, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}

console.log(`[run-regression] Suite "${suite.suite}" passed.`);
