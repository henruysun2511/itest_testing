import { randomUUID } from 'node:crypto';
import { assertLocal } from '@helpers/integration/environment.helper';
import { SecurityEvidence } from '@helpers/security/evidence.helper';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { SesFixture } from '../../integration/ses/ses.helper';

export { authorizationDenied, authorized };
export { setup, resultRow, assign, call, results, grad } from '../../integration/res/res.helper';
export function useSecurityRes() {
  let f: SesFixture;
  beforeEach(async () => {
    assertLocal();
    f = new SesFixture();
    f.prefix = 'SECRES-' + randomUUID().slice(0, 8);
    await f.init();
  });
  afterEach(async () => { await f?.cleanup(); });
  return () => f;
}
export const evidence = (id: string) => new SecurityEvidence(id, 'res');

export async function resultSnapshot(f: SesFixture, resultIds: string[]) {
  const where = { resultId: { in: resultIds } };
  return {
    results: await f.db.result.findMany({ where, orderBy: { resultId: 'asc' } }),
    gradings: await f.db.resultGrading.findMany({ where, orderBy: { resultGradingId: 'asc' } }),
  };
}

/** Resource ownership may be concealed by 404 instead of a role-level 403. */
export function resultAccessDenied(res: import('supertest').Response) {
  expect([403, 404]).toContain(res.status);
  expect(res.body?.success).toBe(false);
  expect(res.body?.data ?? null).toBeNull();
}
