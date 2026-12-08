import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { environment } from '@config/environment';
import { SesFixture, useFixture, ok, denied, listData } from '../ses/ses.helper';
export { ok, denied, listData };
export const reg = '/exam-registrations';
export const teachers = '/exam-session-teachers';
export const sessions = '/exam-sessions';
export const unknownCode = () => 'REG-' + randomUUID().slice(0, 12);
export function rejected(res: request.Response) {
  denied(res);
  expect(res.status).toBeLessThan(500);
  expect(res.body.message).toEqual(expect.any(String));
  expect(res.body.message.length).toBeGreaterThan(0);
}
export async function remove(f: SesFixture, route: string) {
  return request(environment.backendUrl).delete(route)
    .set('Authorization', 'Bearer ' + await f.token())
    .timeout({ response: 10000, deadline: 15000 });
}
export function payload(studentCode: string, n: number, fullName = 'Nguyễn Test ' + n) {
  return { studentCode, fullName, dateOfBirth: '2004-01-25', candidateNumber: '25.' + String(n).padStart(2, '0') };
}
export function registrationRows(f: SesFixture, examSessionId: string) {
  return f.db.examRegistration.findMany({ where: { examSessionId }, orderBy: { studentCode: 'asc' } });
}
export function assignments(f: SesFixture, examSessionId: string) {
  return f.db.examSessionTeacher.findMany({ where: { examSessionId }, orderBy: { teacherId: 'asc' } });
}
export async function unassignedSession(f: SesFixture, examSetId: string, extra: Record<string, any> = {}) {
  const s = await f.session(examSetId, undefined, { date: new Date(Date.now() + 86400000), ...extra });
  await f.db.examSessionTeacher.deleteMany({ where: { examSessionId: s.examSessionId, teacherId: f.teacher } });
  return s;
}
// Additional students are real database rows, never reused between cases.
// Create isolated accounts with no password; these accounts are not used to log in.
export async function withStudents<T>(f: SesFixture, count: number, run: (students: Array<{ studentId: string; studentCode: string; accountId: string }>) => Promise<T>): Promise<T> {
  const ids: string[] = [];
  const students: Array<{ studentId: string; studentCode: string; accountId: string }> = [];
  try {
    const seed = await f.db.account.findUniqueOrThrow({ where: { accountId: f.students[0].accountId } });
    for (let i = 0; i < count; i++) {
      const studentCode = unknownCode();
      const account = await f.db.account.create({ data: { username: studentCode, type: 'LOCAL', roleId: seed.roleId } });
      ids.push(account.accountId);
      students.push(await f.db.student.create({ data: { studentCode, accountId: account.accountId }, select: { studentId: true, studentCode: true, accountId: true } }));
    }
    return await run(students);
  } finally {
    // Registration has no FK to student, so leave registration cleanup to SES fixture.
    await f.db.account.deleteMany({ where: { accountId: { in: ids } } });
  }
}
export function useRegFixture() {
  return useFixture('ITREG');
}
