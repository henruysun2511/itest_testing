import { useSecuritySession, evidenceFor } from '@helpers/security/session.fixture';
export { sessionSnapshot } from '@helpers/security/session.fixture';
export { setup, find, attempts, waitFor, studentStream } from '../../integration/rom/rom.helper';
export const useSecurityRom = () => useSecuritySession('SECROM');
export const evidence = (id: string) => evidenceFor('rom', id);
