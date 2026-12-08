import { test as base, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { SesFixture } from '../../tests/integration/ses/ses.helper';
import { environment } from '../../config/environment';
import { SEED_ACCOUNTS } from '../../helpers/database/seed.constants';

// Reuse real database/Redis lifecycle only; do not invoke Jest hooks or assertions.
export const test = base.extend<{ ses: SesFixture }>({
  ses: async ({ context }, use) => {
    const frontend = new URL(environment.frontendUrl);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname) || frontend.port !== '3001') {
      throw new Error('System SES requires the isolated local frontend on port 3001');
    }
    const fixture = new SesFixture();
    fixture.prefix = 'STSES-' + randomUUID().slice(0, 8);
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
});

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
