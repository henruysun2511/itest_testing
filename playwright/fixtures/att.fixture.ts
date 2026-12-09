import { test as base, expect, type Page } from '@playwright/test';
import { useSystemFixture, useActorPages } from './base-system.fixture';
import { AttFixture } from '../../tests/integration/att/att.helper';
import { loginInBrowser } from '../../helpers/browser/login.helper';
import { SEED_PASSWORD } from '../../helpers/database/seed.constants';
import { TakeExamPage } from '../pages/student/take-exam.page';

/** Fixture System ATT: dữ liệu thật trên DB/Redis test (tiền tố STATT-), dọn sau khi đóng trình duyệt. */
export function createAttemptSystemTest(namespace: 'STATT' | 'STMON' | 'SECATT' | 'SECSEC') {
  return base.extend<{ att: AttFixture; actorPage: () => Promise<Page> }>({
    att: async ({ context }, use) => {
      await useSystemFixture(context, new AttFixture(namespace), use);
    },
    actorPage: async ({ browser, att }, use) => { await useActorPages(browser, use); },
  });
}
export const test = createAttemptSystemTest('STATT');
export { expect };

/** Đồng hồ "Thời gian còn lại" (HH:mm:ss) → số giây. */
export const remainingSeconds = (page: Page) => new TakeExamPage(page).remainingSeconds();

/** Đăng nhập sinh viên và vào thi ca `session` qua giao diện; trả về trang làm bài đã hiển thị đề. */
export async function enterExam(page: Page, att: AttFixture, session: { examSessionId: string; examSessionCode: string }, username: string) {
  const ui = new TakeExamPage(page);
  await loginInBrowser(page, username, SEED_PASSWORD, 'student');
  await ui.openSchedule();
  expect((await ui.search(att.prefix)).ok()).toBe(true);
  const res = await ui.join(session.examSessionCode, session.examSessionId);
  expect(res.ok()).toBe(true);
  await expect(page.getByText('Thời gian còn lại', { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/Lựa chọn A câu \d+$/).first()).toBeVisible({ timeout: 20000 });
  await ui.acceptFullscreen();
  return ui;
}
