import { SecurityEvidence } from '@helpers/security/evidence.helper';
import { useAttFixture } from '../../integration/att/att.helper';

export { findKeys, sleep } from '../../integration/att/att.helper';
export { fakeJpeg, faceQueue } from '../../integration/mon/mon.helper';
export const evidence = (id: string) => new SecurityEvidence(id, 'mon');
/** Fixture dùng DB/Redis test local, tiền tố SECMON-, tự dọn sau mỗi ca. */
export const useMonSecurity = () => useAttFixture('SECMON');

/** Dữ liệu định danh của thí sinh khác không được lộ cho người không có quyền. */
export const OTHER_STUDENT_KEYS = ['ip', 'studentCode', 'fullName', 'warningCount'];

/** Chạy tất cả kiểm tra rồi mới báo lỗi, để một yêu cầu sai không che các yêu cầu còn lại. */
export function checkAll(checks: Array<[string, () => void]>) {
  const failed: string[] = [];
  for (const [label, fn] of checks) {
    try { fn(); } catch (e) { failed.push(`[${label}] ${(e as Error).message.split('\n').filter((l) => /Expected|Received/.test(l)).map((l) => l.trim()).join(' ')}`); }
  }
  if (failed.length) throw new Error(failed.join('\n'));
}
