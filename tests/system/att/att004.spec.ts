import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';

const ago = (min: number) => new Date(Date.now() - min * 60000);

test('ST-ATT004-01 - Tải lại trang giữa chừng khôi phục đáp án và thời gian còn lại', async ({ page, att }) => {
  test.setTimeout(150000);
  const set = await att.set([{ codes: ['101'], layout: [[5]], richOptions: true }]);
  const session = await att.session(set.examSetId, { duration: 60, date: ago(25) });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  // Đã làm 20 phút (bắt đầu 20 phút trước), vào lại để tiếp tục.
  await att.attempt(session.examSessionId, sv, set.exams[0].examId, { status: 'DISCONNECTED', startTime: ago(20), lastResumedAt: ago(20), consumedTime: 0 });
  const ui = await enterExam(page, att, session, sv.username);
  const labels = ['A', 'B', 'C', 'D', 'A'];
  for (const [i, label] of labels.entries()) await ui.choose(i + 1, label);

  const leftBefore = await ui.remainingSeconds();
  expect(Math.abs(leftBefore - 40 * 60)).toBeLessThanOrEqual(30);
  const t0 = Date.now();
  await ui.reload();

  for (const [i, label] of labels.entries()) expect(await ui.isChosen(i + 1, label)).toBe(true);
  const elapsed = Math.round((Date.now() - t0) / 1000);
  expect(Math.abs((await ui.remainingSeconds()) - (leftBefore - elapsed))).toBeLessThanOrEqual(5);
  await expect(page.getByRole('button', { name: /NỘP BÀI THI/ })).toBeEnabled();

  // Preserve the original immediate-reload scenario above. Independently verify
  // acknowledged server recovery with local answer storage cleared.
  await ui.assertDraftSaved();
  await page.evaluate(id => localStorage.removeItem('exam_progress_'+id),session.examSessionId);
  const serverBefore=await ui.remainingSeconds(), t1=Date.now();
  await ui.reload();
  for (const [i,label] of labels.entries()) expect(await ui.isChosen(i+1,label)).toBe(true);
  expect(Math.abs((await ui.remainingSeconds())-(serverBefore-Math.round((Date.now()-t1)/1000)))).toBeLessThanOrEqual(5);
  await expect(page.getByRole('button',{name:/NỘP BÀI THI/})).toBeEnabled();
});

test('ST-ATT004-03 - Sửa exam_endtime trong localStorage không kéo dài được thời gian làm bài', async ({ page, att }) => {
  test.setTimeout(150000);
  const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  const session = await att.session(set.examSetId, { duration: 60, date: ago(35) });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  await att.attempt(session.examSessionId, sv, set.exams[0].examId, { status: 'DISCONNECTED', startTime: ago(30), lastResumedAt: ago(30), consumedTime: 0 });
  const ui = await enterExam(page, att, session, sv.username);
  const key = `exam_endtime_${session.examSessionId}`;
  const serverLeft = await ui.remainingSeconds();
  expect(Math.abs(serverLeft - 30 * 60)).toBeLessThanOrEqual(30);
  const original = Number(await page.evaluate((k) => localStorage.getItem(k), key));

  await page.evaluate(([k, v]) => localStorage.setItem(k as string, String(v)), [key, original + 3600000]);
  const t0 = Date.now();
  await ui.reload();
  await page.waitForTimeout(1500);

  const elapsed = Math.round((Date.now() - t0) / 1000);
  expect(Math.abs((await ui.remainingSeconds()) - (serverLeft - elapsed))).toBeLessThanOrEqual(5);
  const stored = Number(await page.evaluate((k) => localStorage.getItem(k), key));
  expect(Math.abs(stored - original)).toBeLessThanOrEqual(5000);
});
