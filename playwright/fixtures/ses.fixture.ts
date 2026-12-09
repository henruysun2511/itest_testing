import { test as base, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { SesFixture } from '../../tests/integration/ses/ses.helper';
import { useSystemFixture, useActorPages } from './base-system.fixture';
import { SEED_ACCOUNTS } from '../../helpers/database/seed.constants';

// Reuse real database/Redis lifecycle only; do not invoke Jest hooks or assertions.
export function createSessionSystemTest(namespace: 'STSES'|'STREG'|'STROM'|'STRES'|'STEXM') {
return base.extend<{ ses: SesFixture; actorPage: () => Promise<Page> }>({
  ses: async ({ context }, use) => {
    const fixture = new SesFixture();
    fixture.prefix = namespace + '-' + randomUUID().slice(0, 8);
    await useSystemFixture(context, fixture, use);
  },
  actorPage: async ({ browser, ses }, use) => {
    await useActorPages(browser, use);
  },
});
}
export const test = createSessionSystemTest('STSES');

export async function addFifthStudent(fixture: SesFixture) {
  if (fixture.students.length !== 4) throw new Error('Expected four seed students');
  const fifth = await fixture.db.student.findFirstOrThrow({
    where: { account: { username: SEED_ACCOUNTS.STUDENT_OTHER_DEPT } },
    select: { studentId: true, studentCode: true, accountId: true },
  });
  if (fixture.students.some(student => student.studentId === fifth.studentId)) throw new Error('Duplicate student');
  fixture.students.push(fifth);
}
export { expect };
