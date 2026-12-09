import { randomUUID } from 'node:crypto';
import { SecFixture } from '../../integration/nfr-sec/sec.helper';
import { assertLocal } from '@helpers/integration/environment.helper';
import { SecurityEvidence } from '@helpers/security/evidence.helper';

export { ok, denied } from '@helpers/integration/assertion.helper';
export { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
export { makeRequest } from '@helpers/integration/http.helper';
export { environment } from '@config/environment';
export { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
export { decodeJwtPayload, extractCookie } from '../../integration/nfr-sec/sec.helper';

export function useSecuritySec() {
  let f: SecFixture;
  beforeEach(async () => {
    assertLocal();
    f = new SecFixture();
    f.prefix = 'SECSEC-' + randomUUID().slice(0, 8);
    await f.init();
  });
  afterEach(async () => {
    await f?.cleanup();
  });
  return () => f;
}

export function evidence(caseId: string) {
  return new SecurityEvidence(caseId, 'nfr-sec');
}
