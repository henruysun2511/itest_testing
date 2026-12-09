import { randomUUID } from 'node:crypto';
import { SesFixture, api, answerKey, draftKey } from '../../integration/ses/ses.helper';
import { assertLocal } from '@helpers/integration/environment.helper';
import { SecurityEvidence } from '@helpers/security/evidence.helper';

export { api, answerKey, draftKey };
export function useSecuritySes() {
  let f: SesFixture;
  beforeEach(async () => {
    assertLocal();
    f = new SesFixture();
    f.prefix = 'SECSES-' + randomUUID().slice(0, 8);
    await f.init();
  });
  afterEach(async () => { await f?.cleanup(); });
  return () => f;
}
export function evidence(caseId: string) { return new SecurityEvidence(caseId, 'ses'); }

export async function sessionSnapshot(f: SesFixture, sessionId: string, examIds: string[]) {
  const session = await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: sessionId } });
  const attempts = await f.db.examAttempt.findMany({
    where: { examSessionId: sessionId }, orderBy: { examAttemptId: 'asc' },
    include: { result: true, studentAnswers: { orderBy: { questionId: 'asc' } } },
  });
  const registrations = await f.db.examRegistration.findMany({ where: { examSessionId: sessionId }, orderBy: { studentCode: 'asc' } });
  const drafts = await Promise.all(attempts.map(a => f.redis.hgetall(draftKey(sessionId, a.studentId))));
  const answerCache = await Promise.all(examIds.map(id => f.redis.get(answerKey(id))));
  return { session, attempts, registrations, drafts, answerCache };
}
