import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { test, expect } from './exm.system.fixture';

test('ST-EXM004-07a - Đóng bản nháp chưa lưu không tạo đề thi', async ({ page, actorPage, exm }) => {
  test.setTimeout(60000);
  const set = await exm.set();
  const draftTitle = `${exm.namespace}-AI-draft`;
  const before = await exm.db.exam.count({ where: { title: draftTitle } });
  expect(before).toBe(0);

  await loginInBrowser(page, SEED_ACCOUNTS.TEACHER_1, SEED_PASSWORD, 'teacher');
  await page.goto('/teacher/examSet');
  await page.getByRole('tab', { name: 'Tạo đề thi', exact: true }).click();
  await page.getByRole('listitem').filter({ hasText: 'Câu hỏi 1: 1 + 1 = ?' }).getByRole('button').click();
  await page.getByPlaceholder('Nhập tên đề thi').fill(draftTitle);
  await expect(page.getByText('Câu hỏi 1: 1 + 1 = ?', { exact: true })).toBeVisible();
  const edit = page.getByPlaceholder('Nhập nội dung câu hỏi...').first();
  await edit.fill(draftTitle + ' - edited question');
  await expect(edit).toHaveValue(draftTitle + ' - edited question');
  await page.close();

  const adminPage = await actorPage();
  await loginInBrowser(adminPage, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  await adminPage.goto('/admin/exam/list');
  await expect.poll(() => exm.db.exam.count({ where: { title: draftTitle } })).toBe(0);
  const search = adminPage.getByPlaceholder('Tìm kiếm đề thi...');
  await expect(search).toBeVisible();
  const pending = adminPage.waitForResponse(r => r.request().method() === 'GET' && new URL(r.url()).pathname.endsWith('/exams') && new URL(r.url()).searchParams.get('search') === draftTitle);
  await search.fill(draftTitle); await search.press('Enter');
  const response = await pending;
  expect(response.ok()).toBe(true);
  await expect(adminPage.getByRole('row').filter({ hasText: draftTitle })).toHaveCount(0);
  expect(await exm.db.examSet.findUniqueOrThrow({ where: { examSetId: set.examSetId } })).toBeTruthy();
});
