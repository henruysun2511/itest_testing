import { test as base, expect, type Page, type BrowserContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { SesFixture } from '../../tests/integration/ses/ses.helper';
import { environment } from '../../config/environment';
import { SEED_ACCOUNTS } from '../../helpers/database/seed.constants';

// Reuse real database/Redis lifecycle only; do not invoke Jest hooks or assertions.
export function createSessionSystemTest(namespace: 'STSES'|'STREG'|'STROM'|'STRES') {
return base.extend<{ ses: SesFixture; actorPage: () => Promise<Page> }>({
  ses: async ({ context }, use) => {
    const frontend = new URL(environment.frontendUrl);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname) || frontend.port !== '3001') {
      throw new Error('System test requires the isolated local frontend on port 3001');
    }
    const fixture = new SesFixture();
    fixture.prefix = namespace + '-' + randomUUID().slice(0, 8);
    try {
      await fixture.init();
      await use(fixture);
    } finally {
      try {
        // Stop heartbeat and SSE before removing test records.
        await context.close();
      } finally {
        await fixture.cleanup();
      }
    }
  },
  // Extra browser contexts are torn down before the SES database fixture.
  actorPage: async ({ browser, ses }, use) => {
    const contexts: BrowserContext[] = [];
    try {
      await use(async () => {
        const context = await browser.newContext({ baseURL: environment.frontendUrl, timezoneId: 'Asia/Ho_Chi_Minh' });
        contexts.push(context);
        return context.newPage();
      });
    } finally {
      const outcomes = await Promise.allSettled(contexts.map(c => c.close()));
      const failed = outcomes.filter(r => r.status === 'rejected');
      if (failed.length) throw new Error('Unable to close all actor contexts: ' + failed.length);
    }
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
