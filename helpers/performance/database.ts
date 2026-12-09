import { PrismaClient } from '../../../itest_backend/src/generated/prisma/client';
const { validateDatabase } = require('../../config/performance/environment.cjs') as {
  validateDatabase(env?: NodeJS.ProcessEnv): string;
};

/** BE uses Prisma 6.19.x; retain generated client's supported default engine.
 * Explicit validated datasource prevents accidentally reading another database URL.
 * Do not substitute the BE's different-version adapter without runtime verification.
 */
export function createPerformancePrisma(): PrismaClient {
  return new PrismaClient({ datasourceUrl: validateDatabase() });
}
