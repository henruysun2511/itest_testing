import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { expect, test } from '../../../playwright/fixtures/res.fixture';
import { AdminResultPage } from '../../../playwright/pages/admin/result.page';

test('ST-RES004-02d - Lọc đồng thời theo sinh viên, ca và điểm rồi tìm kết quả rỗng', async ({ page, res }) => {
  const exam = await res.exam(false);
  const first = await res.activeSession(exam);
  const second = await res.activeSession(exam);
  const scores = [5, 6, 8, 4, 9, 5, 8, 7, 4, 8, 7, 6];
  const eligible: Array<{ resultId: string; studentCode: string; totalScore: number }> = [];
  const allIds: string[] = [];
  for (const [index, totalScore] of scores.entries()) {
    const student = await res.student();
    const session = index < 5 || index === 11 ? first : second;
    const result = await res.resultFor(session, exam, student, 'PUBLISHED', { totalScore });
    allIds.push(result.resultId);
    if (index < 3) eligible.push({ resultId: result.resultId, studentCode: student.studentCode, totalScore });
  }
  const stored = () => res.db.result.findMany({ where: { resultId: { in: allIds } }, orderBy: { resultId: 'asc' } });
  const before = await stored();
  expect(before).toHaveLength(12);
  const matches = eligible.sort((a, b) => b.totalScore - a.totalScore);
  const ui = new AdminResultPage(page);

  await test.step('Chọn ca và khoảng điểm 5–8 cùng bộ lọc mã sinh viên', async () => {
    await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
    await ui.open();
    const response = await ui.filter(res.prefix + '-0', first, 5, 8);
    expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({
      success: true, meta: { total: 3 }, data: matches.map(result => ({ ...result, examSessionId: first.examSessionId })),
    });
    await expect(ui.rows()).toHaveCount(3);
    for (const [index, match] of matches.entries()) {
      const row = ui.rows().nth(index);
      await expect(row.getByRole('cell').nth(0)).toHaveText(first.examSessionCode);
      await expect(row.getByRole('cell').nth(1)).toHaveText(match.studentCode);
      await expect(row.getByRole('cell').nth(3)).toHaveText(String(match.totalScore));
    }
  });

  await test.step('Xóa bộ lọc và xác minh kết quả rỗng', async () => {
    const response = await ui.clearAndSearch(res.prefix + '-KHONGCO', first.examSessionCode);
    expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({ success: true, meta: { total: 0 }, data: [] });
    await expect(ui.rows()).toHaveCount(0);
    await expect(page.locator('.ant-empty')).toBeVisible();
    expect(await stored()).toEqual(before);
  });
});
