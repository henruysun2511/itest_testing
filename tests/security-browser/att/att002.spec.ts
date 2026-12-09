import { createAttemptSystemTest, expect, enterExam } from '../../../playwright/fixtures/att.fixture';

const test = createAttemptSystemTest('SECATT');

test('SEC-ATT002-03 - XSS lưu trữ qua hướng dẫn nhóm câu hỏi không được thực thi', async ({ page, att }) => {
  test.setTimeout(120000);
  // Fixture vô hại: chỉ đặt cờ cục bộ window.__xss nếu được thực thi; không đọc cookie/localStorage/token.
  const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script><svg onload="window.__xss=1"></svg>Hướng dẫn nhóm 1';
  const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  await att.db.questionGroup.updateMany({ where: { part: { exam: { examSetId: set.examSetId } } }, data: { instruction: payload } });
  const session = await att.session(set.examSetId, { duration: 60 });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);

  const consoleErrors: string[] = [];
  page.on('pageerror', (e) => consoleErrors.push(e.message));
  await page.addInitScript(() => { (window as any).__xss = undefined; });
  await enterExam(page, att, session, sv.username);

  await test.step('Hướng dẫn hiển thị dạng văn bản/đã làm sạch', async () => {
    await expect(page.getByText('Hướng dẫn nhóm 1').first()).toBeVisible();
    expect.soft(await page.locator('img[src="x"], svg[onload], [onerror]').count()).toBe(0);
  });
  await test.step('Mã script không được thực thi', async () => {
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  });
});
