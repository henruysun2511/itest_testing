import { SecurityEvidence } from '@helpers/security/evidence.helper';
import { useAttFixture } from '../../integration/att/att.helper';

export { presenceKey, sleep, findKeys } from '../../integration/att/att.helper';
export const evidence = (id: string) => new SecurityEvidence(id, 'att');
/** Fixture dùng DB/Redis test local, tiền tố SECATT-, tự dọn sau mỗi ca. */
export const useAttSecurity = () => useAttFixture('SECATT');

/** Các khóa thông tin định danh của thí sinh khác không được lộ cho sinh viên. */
export const OTHER_STUDENT_KEYS = ['examAttemptId', 'ip', 'studentCode', 'fullName', 'warningCount'];
