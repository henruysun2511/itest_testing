import { environment } from '@config/environment';
const local = (url: URL) => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
/** Reject non-dedicated environments before creating or deleting data. */
export function assertLocal() {
  const db = new URL(process.env.DATABASE_URL || '');
  const backend = new URL(environment.backendUrl);
  const redis = new URL(environment.redisUrl || 'redis://localhost:6380');
  if (!local(db) || db.port !== '5433' || db.pathname !== '/itest_test' ||
      !local(backend) || backend.port !== '3000' ||
      !local(redis) || redis.port !== '6380' || (redis.pathname && redis.pathname !== '/' && redis.pathname !== '/0')) {
    throw new Error('Integration requires dedicated local PostgreSQL 5433/itest_test, backend 3000 and Redis 6380');
  }
  if (process.env.DIRECT_URL && new URL(process.env.DIRECT_URL).href !== db.href)
    throw new Error('DIRECT_URL must match DATABASE_URL');
}
