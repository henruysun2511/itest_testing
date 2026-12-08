import * as fs from 'fs';
import * as path from 'path';

export type RegressionSuite = 'smoke' | 'critical' | 'full';

export function loadRegressionSuite(suite: RegressionSuite) {
  const filePath = path.resolve(__dirname, `${suite}.json`);
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

if (require.main === module) {
  const suite = (process.argv[2] as RegressionSuite) || 'smoke';
  const config = loadRegressionSuite(suite);
  console.log(`[regression-runner] Loaded suite "${config.suite}" (${config.cases.length} cases)`);
}
