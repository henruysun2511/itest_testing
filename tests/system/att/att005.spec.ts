import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';

test('ST-ATT005-01 - Nộp bài thành công và hiển thị kết quả chấm tự động', async ({ page, att }) => {
  test.setTimeout(150000);
  const set = await att.set([{ codes: ['101'], layout: [[10]], richOptions: true }]);
  const exam = set.exams[0];
  const session = await att.session(set.examSetId, { duration: 60 });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  const ui = await enterExam(page, att, session, sv.username);
  for (let n = 1; n <= 10; n++) await ui.choose(n, n <= 8 ? 'A' : 'B'); // 8 đúng, 2 sai

  await page.getByRole('button', { name: /NỘP BÀI THI/ }).click();
  await expect(page.locator('.ant-modal-confirm-title')).toHaveText('Xác nhận nộp bài?');
  await page.locator('.ant-modal-confirm').getByRole('button', { name: /OK/i }).click();

  await expect(page.getByText('Nộp bài thành công!')).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === `/student/examSession/takeExam/${session.examSessionId}/result`, { timeout: 20000 });
  await expect(page.getByText('TỐI ĐA 10')).toBeVisible();
  await expect(page.locator('.ant-statistic').filter({ hasText: 'Số câu trả lời đúng' })).toContainText(/8\s*\/\s*10/);
  await expect(page.locator('.ant-statistic').filter({ hasText: 'Tỉ lệ chính xác' })).toContainText('80');

  const attempt = await att.db.examAttempt.findUniqueOrThrow({ where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: session.examSessionId } } });
  expect(attempt.status).toBe('COMPLETED');
  expect(attempt.examId).toBe(exam.examId);
  const result = await att.db.result.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } });
  expect(result.scoreDetail).toMatchObject({ totalScore: 8, totalCorrect: 8, totalQuestions: 10, maxScore: 10, percent: 80 });
  expect(await att.db.studentAnswer.count({ where: { examAttemptId: attempt.examAttemptId } })).toBe(10);
});

test('ST-ATT005-09 - Tự động nộp bài khi đồng hồ đếm ngược về 0', async ({ page, att }) => {
  test.setTimeout(150000);
  const set = await att.set([{ codes: ['101'], layout: [[5]], richOptions: true }]);
  const session = await att.session(set.examSetId, { duration: 2, date: new Date(Date.now() - 60000) });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  // Ca 2 phút: lượt đã bắt đầu 95 giây trước → còn ~25 giây khi vào lại.
  const started = new Date(Date.now() - 95000);
  await att.attempt(session.examSessionId, sv, set.exams[0].examId, { status: 'DISCONNECTED', startTime: started, lastResumedAt: started, consumedTime: 0 });
  const ui = await enterExam(page, att, session, sv.username);
  for (const n of [1, 2, 3]) await ui.choose(n, 'A');
  expect(await ui.remainingSeconds()).toBeLessThanOrEqual(30);
  // Thông báo hết giờ chỉ hiện thoáng qua rồi bị thay bằng "Nộp bài thành công!" (cùng key) → ghi lại mọi thông báo antd.
  await page.evaluate(() => {
    const seen: string[] = ((window as any).__antMessages = []);
    new MutationObserver(() => {
      document.querySelectorAll('.ant-message-notice').forEach((n) => {
        const t = (n.textContent || '').trim();
        if (t && seen[seen.length - 1] !== t) seen.push(t);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });

  await expect(page).toHaveURL((url) => url.pathname.endsWith('/result'), { timeout: 60000 });
  const messages: string[] = await page.evaluate(() => (window as any).__antMessages ?? []).catch(() => []);
  expect(messages).toContain('Đã hết giờ làm bài! Hệ thống đang tự động nộp bài.');
  const attempt = await att.db.examAttempt.findUniqueOrThrow({ where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: session.examSessionId } } });
  expect(attempt.status).toBe('COMPLETED');
  const answers = await att.db.studentAnswer.findMany({ where: { examAttemptId: attempt.examAttemptId } });
  expect(answers.filter((a) => a.answerText && a.answerText !== '')).toHaveLength(3);
});
