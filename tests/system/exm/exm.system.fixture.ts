import { test as base, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { useSystemFixture, useActorPages } from '../../../playwright/fixtures/base-system.fixture';
import { ExmFixture } from './exm.fixture';

type SystemFixtures = { exm: ExmFixture; actorPage: () => Promise<Page> };
export function createExamSystemTest(namespace: 'STEXM' | 'STQST') {
  return base.extend<SystemFixtures>({
    exm: async ({ context }, use) => {
      const fixture = new ExmFixture();
      fixture.namespace = namespace + '-' + randomUUID().slice(0, 8);
      await useSystemFixture(context, fixture, use);
    },
    actorPage: async ({ browser, exm }, use) => { await useActorPages(browser, use); },
  });
}
export const test = createExamSystemTest('STEXM');
export { expect } from '@playwright/test';
