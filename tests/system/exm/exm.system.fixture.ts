import { test as base } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { environment } from '../../../config/environment';
import { ExmFixture } from '../../integration/exm/exm.helper';

type SystemFixtures = { exm: ExmFixture };

export const test = base.extend<SystemFixtures>({
  exm: async ({ context }, use) => {
    const frontend = new URL(environment.frontendUrl);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname) || frontend.port !== '3001') {
      throw new Error('EXM/QST system tests require the isolated local frontend on port 3001');
    }
    const fixture = new ExmFixture();
    fixture.namespace = `STSYS-${randomUUID().slice(0, 8)}`;
    try {
      await fixture.init();
      await use(fixture);
    } finally {
      try {
        await context.close();
      } finally {
        await fixture.cleanup();
      }
    }
  },
});

export { expect } from '@playwright/test';
