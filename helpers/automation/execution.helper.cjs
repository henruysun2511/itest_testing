'use strict';
const path = require('node:path');
const P = require('./profiles.helper.cjs');

const levels = ['unit', 'integration', 'system', 'security', 'performance'];
const configs = {
  unit: { jest: 'config/jest/jest.unit.config.ts' },
  integration: { jest: 'config/jest/jest.integration.config.ts' },
  system: { jest: 'config/jest/jest.system.config.ts', playwright: 'config/playwright/playwright.config.ts' },
  security: { jest: 'config/jest/jest.security.config.ts', playwright: 'config/playwright/security.config.ts' },
};

const profile = P.profile;
function supported(c) {
  if(c.level==='performance')return c.runner==='performance'&&c.file==='scripts/performance/run.cjs'&&/^PT-PERF\d{3}-\d{2}$/.test(c.sourceCaseId);
  return configs[c.level]?.[c.runner] === c.config && typeof c.config === 'string';
}
function caseBlockers(c, env, opts={}) {
  if (!supported(c)) return ['Runner/config not integrated'];
  return P.blockers(c,env,opts);
}

function groupsFor(cases) {
  const byKey = new Map();
  for (const c of cases) {
    if (!supported(c)) throw Error('Unsupported execution configuration: ' + c.id);
    const p = profile(c);
    const key = [c.module, c.level, c.runner, c.config, p, c.runner==='performance'?c.id:''].join('|');
    if (!byKey.has(key)) byKey.set(key, { module: c.module, level: c.level, runner: c.runner, config: c.config, profile: p, cases: [] });
    byKey.get(key).cases.push(c);
  }
  return [...byKey.values()].sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level));
}

function childEnvironment(group, env, cleanEnv) {
  return P.childEnv(group,env,cleanEnv);
}

function argvFor(group, dir, name, sourcePattern) {
  const files = [...new Set(group.cases.map(c => c.file))];
  const pattern = group.cases.map(c => '\\b' + sourcePattern(c.sourceCaseId)).join('|');
  const report = path.join(dir, name + '.json');
  if(group.runner==='performance'){
    if(group.cases.length!==1)throw Error('Performance group must contain one case');
    return {report,argv:['scripts/performance/run.cjs','--case',group.cases[0].sourceCaseId]};
  }
  if (group.runner === 'jest') {
    return { report, argv: ['node_modules/jest/bin/jest.js', '--config', group.config,
      '--runInBand', '--runTestsByPath', ...files, '--testNamePattern', pattern, '--json', '--outputFile', report] };
  }
  // Playwright file arguments are regular expressions, not literal filenames.
  const filePatterns = files.map(f => f.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&') + '$');
  return { report, argv: ['node_modules/@playwright/test/cli.js', 'test', '--config', group.config,
    '--workers=1', '--retries=0', '--reporter=list,json', '--output', path.join(dir, 'browser-artifacts', name),
    '--grep', pattern, ...(group.profile==='headed-focus'?['--headed']:[]), ...filePatterns] };
}

module.exports = { profile, supported, caseBlockers, groupsFor, childEnvironment, argvFor };
