import { useSecuritySession, evidenceFor } from '@helpers/security/session.fixture';
export { reg, teachers, payload, assignments, registrationRows } from '../../integration/reg/reg.helper';
export const useSecurityReg = () => useSecuritySession('SECREG');
export const evidence = (id: string) => evidenceFor('reg', id);
