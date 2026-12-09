import type { Browser, BrowserContext, Page } from '@playwright/test';
import { environment } from '../../config/environment';
import { assertLocal } from '../../helpers/integration/environment.helper';

export function assertSystemEnvironment() {
  assertLocal();
  const frontend = new URL(environment.frontendUrl);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname) || frontend.port !== '3001') {
    throw new Error('System tests require the isolated local frontend on port 3001');
  }
}
export async function useSystemFixture<T extends { init(): Promise<void>; cleanup(): Promise<void> }>(
  context: BrowserContext, fixture: T, use: (fixture: T) => Promise<void>
) {
  assertSystemEnvironment();
  try {
    await fixture.init();
    await use(fixture);
  } finally {
    try { await context.close(); }
    finally { await fixture.cleanup(); }
  }
}
export async function useActorPages(browser: Browser, use: (create: () => Promise<Page>) => Promise<void>) {
  const contexts: BrowserContext[] = [];
  try {
    await use(async () => {
      const context = await browser.newContext({ baseURL: environment.frontendUrl, timezoneId: 'Asia/Ho_Chi_Minh' });
      contexts.push(context);
      return context.newPage();
    });
  } finally {
    const outcomes = await Promise.allSettled(contexts.map(context => context.close()));
    const failures = outcomes.filter(result => result.status === 'rejected');
    if (failures.length) throw new AggregateError(failures.map(result => (result as PromiseRejectedResult).reason), 'Unable to close actor contexts');
  }
}
