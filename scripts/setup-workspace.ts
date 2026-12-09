import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(__dirname, '..');
const components = { frontend: '../itest_fe', backend: '../itest_backend', aiFace: '../itest_ai', testing: '.' };
const result: Record<string, { commit: string; dirty: boolean }> = {};
let failed = false;
for (const [name, relative] of Object.entries(components)) {
  const dir = path.resolve(root, relative);
  try {
    if (!fs.existsSync(path.join(dir, '.git'))) throw new Error('missing Git checkout');
    const git = (...args: string[]) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    result[name] = { commit: git('rev-parse', 'HEAD'), dirty: Boolean(git('status', '--porcelain')) };
    console.log(name + ': ' + dir + ' @ ' + result[name].commit + (result[name].dirty ? ' (dirty)' : ''));
  } catch {
    console.error(name + ': invalid or missing Git checkout at ' + dir);
    failed = true;
  }
}
if (failed) process.exitCode = 1;
else if (process.argv.includes('--record')) {
  const output = path.join(root, 'reports', 'setup', 'source-versions.json');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log('Saved ' + output);
}
