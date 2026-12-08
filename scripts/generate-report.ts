import * as fs from 'node:fs';
import * as path from 'node:path';

const root = path.resolve(__dirname, '../reports');
const sources: { file: string; total: number; passed: number; failed: number; pending: number }[] = [];
function walk(dir: string) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && !['summary', 'coverage', 'playwright-report'].includes(entry.name)) walk(file);
    else if (entry.isFile() && entry.name.endsWith('.json')) {
      try {
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (['numTotalTests','numPassedTests','numFailedTests','numPendingTests'].every(k => Number.isInteger(data[k]) && data[k] >= 0)) {
          sources.push({file: path.relative(root, file), total: data.numTotalTests, passed: data.numPassedTests, failed: data.numFailedTests, pending: data.numPendingTests});
        }
      } catch { console.warn('Skipping unreadable JSON: ' + path.relative(root, file)); }
    }
  }
}
walk(root);
const out = path.join(root, 'summary');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'jest-summary.json'), JSON.stringify({ generatedAt: new Date().toISOString(), sources, note: 'Per-report Jest execution counts only; may overlap across regression runs. Not RTM coverage or aggregate unique test cases.' }, null, 2) + '\n');
console.log('Collected ' + sources.length + ' Jest reports; other tools and manual results require separate review.');
if (!sources.length) process.exitCode = 1;
