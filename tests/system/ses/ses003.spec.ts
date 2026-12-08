import { test, expect } from '../../../playwright/fixtures/ses.fixture';
import { StudentExamSessionPage } from '../../../playwright/pages/student/exam-session.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-SES003-02 - Vào thi trực tiếp khi không yêu cầu camera', async ({ page, ses }) => {
  test.setTimeout(90000);
  const set = await ses.set(1);
  const session = await ses.session(set.examSetId, 'CSDL-2612-01', {
    status: 'IN_PROGRESS', isCameraRequired: false, isLocked: false,
  });
  await ses.register(session.examSessionId, 0);
  const where = { examSessionId: session.examSessionId, studentId: ses.students[0].studentId };
  expect(await ses.db.examAttempt.count({ where })).toBe(0);
  const faceNavigations: string[] = [];
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame() && frame.url().includes('/verifyFace/')) faceNavigations.push(frame.url());
  });
  const ui = new StudentExamSessionPage(page);
  await test.step('Vào phòng thi từ danh sách ca không yêu cầu camera', async () => {
    await loginInBrowser(page, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD, 'student');
    await ui.open();
    expect((await ui.search(ses.prefix)).ok()).toBe(true);
    await expect(ui.card(session.examSessionCode)).toContainText('Không yêu cầu');
    const response = await ui.join(session.examSessionCode, session.examSessionId);
    expect(response.ok()).toBe(true);
    expect((await response.json()).success).toBe(true);
    expect(response.request().postData() || '').not.toMatch(/name="face"/i);
    await expect(page).toHaveURL(url => url.pathname === '/student/examSession/takeExam/' + session.examSessionId);
    await expect(page.getByText('1+1?', { exact: false }).first()).toBeVisible({ timeout: 20000 });
    expect(faceNavigations).toEqual([]);
  });
  await test.step('Đối chiếu lượt thi mới', async () => {
    const attempts = await ses.db.examAttempt.findMany({ where });
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ ...where, examId: set.exams[0].examId, status: 'IN_PROGRESS' });
    const url = new URL(page.url());
    expect(url.searchParams.get('examAttemptId')).toBe(attempts[0].examAttemptId);
    expect(url.searchParams.get('examId')).toBe(set.exams[0].examId);
  });
});
