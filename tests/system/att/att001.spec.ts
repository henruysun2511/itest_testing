import { test, expect } from '../../../playwright/fixtures/att.fixture';
import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-ATT001-01 - Vào thi thành công và tạo lượt làm bài', async ({ page, att }) => {
  test.setTimeout(120000);
  const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  const session = await att.session(set.examSetId, { duration: 60 });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  const where = { examSessionId: session.examSessionId, studentId: sv.studentId };
  expect(await att.db.examAttempt.count({ where })).toBe(0);
  const ui = new TakeExamPage(page);

  await test.step('Đăng nhập, mở Lịch thi của tôi, nhấn "Vào thi ngay"', async () => {
    await loginInBrowser(page, sv.username, SEED_PASSWORD, 'student');
    await ui.openSchedule();
    expect((await ui.search(att.prefix)).ok()).toBe(true);
    const response = await ui.join(session.examSessionCode, session.examSessionId);
    expect(response.ok()).toBe(true);
  });

  await test.step('Thông báo, màn hình làm bài, đồng hồ và URL', async () => {
    await expect(page.getByText('Tham gia ca thi thành công!')).toBeVisible();
    await expect(page.getByText('Câu 1', { exact: false }).first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('Thời gian còn lại', { exact: true })).toBeVisible();
    const left = await ui.remainingSeconds();
    expect(left).toBeGreaterThan(60 * 60 - 30); // đếm ngược từ đủ 60 phút
    expect(left).toBeLessThanOrEqual(60 * 60);
    const url = new URL(page.url());
    expect(url.pathname).toBe('/student/examSession/takeExam/' + session.examSessionId);
    const attempt = await att.db.examAttempt.findUniqueOrThrow({ where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: session.examSessionId } } });
    expect(url.searchParams.get('examId')).toBe(attempt.examId);
    expect(url.searchParams.get('examAttemptId')).toBe(attempt.examAttemptId);
    expect(attempt.status).toBe('IN_PROGRESS');
  });
});
