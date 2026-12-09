import { test as base } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { useSystemFixture } from '../../../playwright/fixtures/base-system.fixture';
import { ExmFixture } from './exm.fixture';

type SystemFixtures = { exm: ExmFixture };
export function createExamSystemTest(namespace: 'STEXM' | 'STQST') {
  return base.extend<SystemFixtures>({
    exm: async ({ context }, use) => {
      const fixture = new ExmFixture();
      fixture.namespace = namespace + '-' + randomUUID().slice(0, 8);
      await useSystemFixture(context, fixture, use);
    },
  });
}
export const test = createExamSystemTest('STEXM');
export { expect } from '@playwright/test';
