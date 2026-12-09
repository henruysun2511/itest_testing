import { useSecuritySession, evidenceFor } from '@helpers/security/session.fixture';
export { api, answerKey, draftKey, sessionSnapshot } from '@helpers/security/session.fixture';
export const useSecuritySes = () => useSecuritySession('SECSES');
export const evidence = (id: string) => evidenceFor('ses', id);
