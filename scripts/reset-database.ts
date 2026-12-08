import * as path from 'node:path';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../.env.test') });
async function main() {
  if (process.env.CONFIRM_RESET !== 'yes' || process.env.NODE_ENV !== 'test') {
    throw new Error('Require CONFIRM_RESET=yes and NODE_ENV=test');
  }
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    const raw = process.env[key];
    if (!raw && key === 'DIRECT_URL') continue;
    if (!raw) throw new Error(key + ' is required');
    const url = new URL(raw);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
        url.port !== '5433' || url.pathname !== '/itest_test' || url.search || url.hash) {
      throw new Error('Refusing non-local dedicated test database in ' + key);
    }
  }
  const { cleanupTestData } = await import('../helpers/database/cleanup.helper');
  await cleanupTestData();
  console.log('Removed known seed records from local itest_test; no schema reset.');
}
main().catch((err: Error) => { console.error(err.message); process.exitCode = 1; });
