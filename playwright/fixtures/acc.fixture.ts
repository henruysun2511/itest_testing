import { test as base, expect } from '@playwright/test';
import { SysAccFixture } from '../../tests/system/acc/acc.system.helper';
import { useSystemFixture } from './base-system.fixture';
export const test = base.extend<{ fx: SysAccFixture }>({
  fx: async ({ context }, use) => { await useSystemFixture(context, new SysAccFixture(), use); },
});
export { expect };
