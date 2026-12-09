import { randomUUID } from 'node:crypto';
import { AccFixture } from '../../integration/acc/acc.helper';
import { assertLocal } from '@helpers/integration/environment.helper';
import { SecurityEvidence } from '@helpers/security/evidence.helper';

export { ok, denied } from '@helpers/integration/assertion.helper';
export { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
export { makeRequest } from '@helpers/integration/http.helper';
export { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
export { decodeJwtPayload } from '../../integration/acc/acc.helper';

export function useSecurityAcc() {
  let f: AccFixture;
  beforeEach(async () => {
    assertLocal();
    f = new AccFixture();
    f.prefix = 'SECACC-' + randomUUID().slice(0, 8);
    await f.init();
  });
  afterEach(async () => {
    await f?.cleanup();
  });
  return () => f;
}

export function evidence(caseId: string) {
  return new SecurityEvidence(caseId, 'acc');
}
