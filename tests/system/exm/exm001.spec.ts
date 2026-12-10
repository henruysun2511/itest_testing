import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { environment } from '../../../config/environment';
import { test, expect } from './exm.system.fixture';

test('ST-EXM001-07 - Xóa bộ đề khỏi danh sách và selector nhưng giữ dữ liệu đề, ca thi cũ', async ({ page, exm }) => {
  test.setTimeout(90000);
  const set = await exm.set(`${exm.namespace}-set-to-delete`);
  const seeded = await exm.exam(set.examSetId, `${exm.namespace}-existing-exam`);
  const session = await exm.db.examSession.create({ data: {
    examSessionCode: `${exm.namespace}-finished-session`, examSetId: set.examSetId,
    createdBy: exm.adminId, date: new Date(Date.now() - 86400000), room: 'ST-EXM',
    duration: 60, isCameraRequired: false, status: 'FINISHED',
  } });
  exm.sessionIds.push(session.examSessionId);

  await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  await page.goto('/admin/examSet');
  const search = page.getByPlaceholder('Tìm kiếm tên bộ đề...');
  await search.fill(set.name);
  await search.press('Enter');
  const row = page.getByRole('row').filter({ hasText: set.name });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: 'Xóa', exact: true }).click();
  const popover = page.locator('.ant-popover:visible').filter({hasText:'Xóa bộ đề?'});
  await expect(popover).toBeVisible();
  const [deleted] = await Promise.all([
    page.waitForResponse(r => r.request().method()==='DELETE' && new URL(r.url()).pathname.endsWith('/exam-sets/'+set.examSetId), {timeout:20000}),
    popover.getByRole('button', { name: 'Xóa', exact: true }).click(),
  ]);
  expect(deleted.ok()).toBe(true);
  expect((await deleted.json()).success).toBe(true);
  await expect(page.getByText('Xóa bộ đề thành công', { exact: true })).toBeVisible();
  await expect(row).toHaveCount(0);

  await page.goto('/admin/examSession');
  await page.getByRole('button', { name: 'Tạo ca thi mới', exact: true }).click();
  const sessionDialog = page.getByRole('dialog', { name: 'Tạo ca thi mới' });
  await sessionDialog.getByRole('combobox').click();
  const sessionOptions = page.getByRole('listbox');
  await expect(sessionOptions).toHaveCount(1);
  await expect(sessionOptions.getByRole('option', { name: set.name, exact: true })).toHaveCount(0);
  await sessionDialog.getByRole('button', { name: 'Hủy bỏ', exact: true }).click();

  await page.goto('/admin/exam/create');
  const setField = page.locator('.ant-form-item').filter({ hasText: 'Bộ đề thi' }).locator('.ant-select');
  await setField.click();
  const examOptions = page.getByRole('listbox');
  await expect(examOptions).toHaveCount(1);
  await expect(examOptions.getByRole('option', { name: set.name, exact: true })).toHaveCount(0);

  const token = await exm.token(SEED_ACCOUNTS.ADMIN);
  const [examResponse, sessionResponse] = await Promise.all([
    page.request.get(`${environment.backendUrl}/exams/${seeded.exam.examId}/detail`, { headers: { Authorization: `Bearer ${token}` } }),
    page.request.get(`${environment.backendUrl}/exam-sessions/${session.examSessionId}`, { headers: { Authorization: `Bearer ${token}` } }),
  ]);
  expect(examResponse.ok()).toBe(true);
  expect((await examResponse.json()).data.examId).toBe(seeded.exam.examId);
  expect(sessionResponse.ok()).toBe(true);
  expect((await sessionResponse.json()).data.examSessionId).toBe(session.examSessionId);
  expect(await exm.db.examSet.findUniqueOrThrow({ where: { examSetId: set.examSetId } })).toMatchObject({ deletedAt: expect.any(Date) });
});
