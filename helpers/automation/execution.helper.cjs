'use strict';
const path = require('node:path');

const levels = ['unit', 'integration', 'system', 'security', 'performance'];
const configs = {
  unit: { jest: 'config/jest/jest.unit.config.ts' },
  integration: { jest: 'config/jest/jest.integration.config.ts' },
  system: { jest: 'config/jest/jest.system.config.ts', playwright: 'config/playwright/playwright.config.ts' },
  security: { jest: 'config/jest/jest.security.config.ts', playwright: 'config/playwright/security.config.ts' },
};

function profile(c) {
  if (!c.condition) return 'standard';
  if (c.id === 'AT-ACC004-03' && c.sourceCaseId === 'IT-ACC004-01') return 'oauth-harness';
  return 'unsupported-condition';
}

function supported(c) {
  return configs[c.level]?.[c.runner] === c.config && typeof c.config === 'string';
}

function caseBlockers(c, env, { allowHarness = false } = {}) {
  const p = profile(c);
  if (!supported(c)) return ['Runner/config not integrated'];
  if (p === 'oauth-harness' && (!allowHarness || env.INTEGRATION_OAUTH_HARNESS !== 'yes'))
    return ['OAuth harness requires --allow-harness and INTEGRATION_OAUTH_HARNESS=yes'];
  if (p === 'unsupported-condition') return ['Special execution profile not integrated'];
  return [];
}

function groupsFor(cases) {
  const byKey = new Map();
  for (const c of cases) {
    if (!supported(c)) throw Error('Unsupported execution configuration: ' + c.id);
    const p = profile(c);
    const key = [c.module, c.level, c.runner, c.config, p].join('|');
    if (!byKey.has(key)) byKey.set(key, { module: c.module, level: c.level, runner: c.runner, config: c.config, profile: p, cases: [] });
    byKey.get(key).cases.push(c);
  }
  return [...byKey.values()].sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level));
}

function childEnvironment(group, env, cleanEnv) {
  const child = cleanEnv(env);
  if (group.profile === 'oauth-harness') child.INTEGRATION_OAUTH_HARNESS = 'yes';
  else if (group.profile !== 'standard') throw Error('Unapproved execution profile');
  return child;
}

function argvFor(group, dir, name, sourcePattern) {
  const files = [...new Set(group.cases.map(c => c.file))];
  const pattern = group.cases.map(c => '\\b' + sourcePattern(c.sourceCaseId)).join('|');
  const report = path.join(dir, name + '.json');
  if (group.runner === 'jest') {
    return { report, argv: ['node_modules/jest/bin/jest.js', '--config', group.config,
      '--runInBand', '--runTestsByPath', ...files, '--testNamePattern', pattern, '--json', '--outputFile', report] };
  }
  // Playwright file arguments are regular expressions, not literal filenames.
  const filePatterns = files.map(f => f.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&') + '$');
  return { report, argv: ['node_modules/@playwright/test/cli.js', 'test', '--config', group.config,
    '--workers=1', '--retries=0', '--reporter=list,json', '--output', path.join(dir, 'browser-artifacts', name),
    '--grep', pattern, ...filePatterns] };
}

module.exports = { profile, supported, caseBlockers, groupsFor, childEnvironment, argvFor };
