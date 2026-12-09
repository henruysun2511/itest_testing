import { execFileSync } from 'node:child_process';
import { assertLocal } from './acc.helper';

const container = 'itest_test_postgres';

export async function withDatabasePaused<T>(run: () => Promise<T>): Promise<T> {
  assertLocal();
  if (process.env.ACC_DB_FAULT !== 'yes' && process.env.SES_DB_FAULT !== 'yes') {
    throw new Error('Explicit ACC_DB_FAULT=yes (or SES_DB_FAULT=yes) required for DB fault test');
  }
  const inspect = JSON.parse(execFileSync('docker', ['inspect', container], { encoding: 'utf8' }))[0];
  if (
    inspect.Name !== '/' + container ||
    !inspect.Config.Env.includes('POSTGRES_DB=itest_test') ||
    !inspect.State.Running ||
    inspect.State.Paused
  ) {
    throw new Error('Refusing to pause an unverified test container');
  }
  execFileSync('docker', ['stop', '-t', '3', container], { stdio: 'ignore', timeout: 15000 });
  try {
    return await run();
  } finally {
    execFileSync('docker', ['start', container], { stdio: 'ignore', timeout: 15000 });
    for (let i = 0; i < 30; i++) {
      try {
        execFileSync('docker', ['exec', container, 'pg_isready', '-U', 'postgres', '-d', 'itest_test'], {
          stdio: 'ignore',
          timeout: 3000,
        });
        return undefined as never;
      } catch {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    throw new Error('PostgreSQL did not recover');
  }
}
