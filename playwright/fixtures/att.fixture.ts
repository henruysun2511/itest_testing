import { test as base, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { environment } from '../../config/environment';
import { AttFixture } from '../../tests/integration/att/att.helper';
import { loginInBrowser } from '../../helpers/browser/login.helper';
import { SEED_PASSWORD } from '../../helpers/database/seed.constants';
import { TakeExamPage } from '../pages/student/take-exam.page';

/** Fixture System ATT: dữ liệu thật trên DB/Redis test (tiền tố STATT-), dọn sau khi đóng trình duyệt. */
export const test = base.extend<{ att: AttFixture }>({
  att: async ({ context }, use) => {
    const frontend = new URL(environment.frontendUrl);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname) || frontend.port !== '3001') {
      throw new Error('System ATT requires the isolated local frontend on port 3001');
    }
    const fixture = new AttFixture();
    fixture.prefix = 'STATT-' + randomUUID().slice(0, 8);
    try {
      await fixture.init();
      await use(fixture);
    } finally {
      try {
        await context.close(); // dừng heartbeat / SSE trước khi xóa dữ liệu
      } finally {
        await fixture.cleanup();
      }
    }
  },
});
export { expect };

/** Đồng hồ "Thời gian còn lại" (HH:mm:ss) → số giây. */
export async function remainingSeconds(page: Page) {
  const text = (await page.locator('.ant-statistic-content').first().innerText()).trim();
  const m = text.match(/(\d{2}):(\d{2}):(\d{2})/);
  if (!m) throw new Error('Không đọc được đồng hồ: ' + text);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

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
