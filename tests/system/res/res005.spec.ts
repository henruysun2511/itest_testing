import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { expect, test } from '../../../playwright/fixtures/res.fixture';
import { StudentExamSessionPage } from '../../../playwright/pages/student/exam-session.page';
import { StudentResultPage } from '../../../playwright/pages/student/result.page';
import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';

test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });

test('ST-RES005-01 - Hồ sơ hiển thị đúng hai kết quả thi của sinh viên', async ({ page, res }) => {
  const exam = await res.exam(false);
  const student = await res.student();
  const other = await res.student();
  const firstDate = new Date('2026-11-20T08:00:00+07:00');
  const secondDate = new Date('2026-11-22T08:00:00+07:00');
  const first = await res.activeSession(exam, { date: firstDate });
  const second = await res.activeSession(exam, { date: secondDate });
  const earlier = await res.resultFor(first, exam, student, 'PUBLISHED', { totalScore: 7, maxScore: 10 }, firstDate);
  const later = await res.resultFor(second, exam, student, 'PUBLISHED', { totalScore: 8, maxScore: 10 }, secondDate);
  const unrelated = await res.resultFor(first, exam, other, 'PUBLISHED', { totalScore: 9, maxScore: 10 });
  const resultIds = [earlier.resultId, later.resultId, unrelated.resultId];
  const query = { where: { resultId: { in: resultIds } }, orderBy: { resultId: 'asc' as const } };
  const before = await res.db.result.findMany(query);

  const ui = new StudentResultPage(page);
  await loginInBrowser(page, student.username, SEED_PASSWORD, 'student');
  const response = await ui.openHistory();
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ success: true, data: [
    { resultId: later.resultId, date: secondDate.toISOString(), scoreDetail: { totalScore: 8 }, status: 'PUBLISHED' },
    { resultId: earlier.resultId, date: firstDate.toISOString(), scoreDetail: { totalScore: 7 }, status: 'PUBLISHED' },
  ] });
  await expect(ui.rows()).toHaveCount(2);
  for (const [index, [code, date, score]] of [
    [second.examSessionCode, '22/11/2026', '8'],
    [first.examSessionCode, '20/11/2026', '7'],
  ].entries()) {
    const cells = ui.rows().nth(index).getByRole('cell');
    await expect(cells.nth(0)).toHaveText(code);
    await expect.soft(cells.nth(1)).toHaveText(date);
    await expect.soft(cells.nth(2)).toHaveText(score);
    await expect(cells.nth(3)).toHaveText('Đã công bố');
  }
  expect(await res.db.result.findMany(query)).toEqual(before);
});

test('ST-RES005-04b - Điểm sau nộp bài giữ nguyên khi tải lại và mở tab mới', async ({ page, context, res }) => {
  const exam = await res.submissionExam();
  const session = await res.session(exam.examSetId, 'SUBMIT', { status: 'IN_PROGRESS' });
  await res.register(session.examSessionId, 1);
  const studentId = res.students[1].studentId;
  const where = { studentId_examSessionId: { studentId, examSessionId: session.examSessionId } };
  const ui = new StudentResultPage(page);

  await test.step('Vào thi và nộp bài trắc nghiệm với tám câu đúng', async () => {
    await loginInBrowser(page, SEED_ACCOUNTS.STUDENT_2, SEED_PASSWORD, 'student');
    const sessions = new StudentExamSessionPage(page);
    await sessions.open();
    expect((await sessions.search(session.examSessionCode)).ok()).toBe(true);
    expect((await sessions.join(session.examSessionCode, session.examSessionId)).ok()).toBe(true);
    const examPage = new TakeExamPage(page);
    await examPage.start();
    for (const [index, { content }] of exam.questions.entries()) {
      await examPage.selectAnswer(content, index < 8 ? 'A' : 'B');
    }
    const submitted = await examPage.submit(session.examSessionId);
    expect(submitted.ok()).toBe(true);
    expect(await submitted.json()).toMatchObject({
      success: true, data: { totalScore: 8, totalCorrect: 8, totalQuestions: 10, percent: 80 },
    });
    await ui.expectScore(8, 8, 10, 80);
  });

  const persisted = () => res.db.examAttempt.findUniqueOrThrow({ where, include: { result: true } });
  const before = await persisted();
  expect(before).toMatchObject({
    status: 'COMPLETED', result: { status: 'PUBLISHED', scoreDetail: { totalScore: 8, totalCorrect: 8, totalQuestions: 10, percent: 80 } },
  });
  await test.step('Tải lại và mở đúng đường dẫn trong cùng phiên trình duyệt', async () => {
    const url = page.url();
    await page.reload();
    await ui.expectScore(8, 8, 10, 80);
    const tab = await context.newPage();
    try {
      await tab.goto(url);
      await new StudentResultPage(tab).expectScore(8, 8, 10, 80);
    } finally {
      await tab.close();
    }
    expect(await persisted()).toEqual(before);
  });
});
