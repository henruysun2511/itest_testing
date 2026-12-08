import * as fs from 'fs';
import * as path from 'path';

export type RegressionSuite = 'smoke' | 'critical' | 'full';

export type RegressionTestLevel = 'unit' | 'integration' | 'system';

export interface RegressionSuiteConfig {
  suite: RegressionSuite;
  description: string;
  cases: Record<RegressionTestLevel, string[]>;
}

export function loadRegressionSuite(suite: RegressionSuite) {
  const filePath = path.resolve(__dirname, `${suite}.json`);
  const config = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as RegressionSuiteConfig;
  if (config.suite !== suite || !config.cases) {
    throw new Error(`Invalid regression suite configuration: ${filePath}`);
  }
  return config;
}

if (require.main === module) {
  const suite = (process.argv[2] as RegressionSuite) || 'smoke';
  const config = loadRegressionSuite(suite);
  const count = Object.values(config.cases).reduce((total, files) => total + files.length, 0);
  console.log(`[regression-runner] Loaded suite "${config.suite}" (${count} test files)`);
}
