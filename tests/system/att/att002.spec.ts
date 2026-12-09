import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';

test('ST-ATT002-05 - Tải lại trang (F5) giữ nguyên đề, thứ tự câu và đáp án đã chọn', async ({ page, att }) => {
  test.setTimeout(150000);
  const set = await att.set([{ codes: ['101', '102'], layout: [[3, 3], [3, 3]], richOptions: true }]);
  const exam = set.exams[0];
  const session = await att.session(set.examSetId, { duration: 60 });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  // Lượt đã nhận mã đề '102' (thứ tự đã đảo) — vào lại để làm bài với đúng mã đề này.
  await att.attempt(session.examSessionId, sv, exam.examId, { status: 'DISCONNECTED', examCode: '102' });
  const ui = await enterExam(page, att, session, sv.username);

  const tabs = () => page.locator('.ant-tabs-tab').allInnerTexts();
  const snapshot = async () => ({ tabs: await tabs(), order: await ui.visibleQuestionOrder() });

  const chosen: Array<[number, string]> = [];
  await test.step('Chọn đáp án 5 câu của phần đang mở, ghi lại thứ tự', async () => {
    const order = await ui.visibleQuestionOrder();
    for (const [i, text] of order.slice(0, 5).entries()) {
      const n = Number(text.match(/câu (\d+)$/)![1]);
      const label = ['A', 'B', 'C', 'D', 'A'][i];
      await ui.choose(n, label);
      chosen.push([n, label]);
    }
  });
  const before = await snapshot();
  const leftBefore = await ui.remainingSeconds();
  const t0 = Date.now();

  await test.step('Nhấn F5 và so sánh', async () => {
    await ui.reload();
    const after = await snapshot();
    expect(after).toEqual(before);
    for (const [n, label] of chosen) expect(await ui.isChosen(n, label)).toBe(true);
    const elapsed = Math.round((Date.now() - t0) / 1000);
    expect(Math.abs((await ui.remainingSeconds()) - (leftBefore - elapsed))).toBeLessThanOrEqual(5);
  });
});
