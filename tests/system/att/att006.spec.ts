import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';
import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';

const ago = (min: number) => new Date(Date.now() - min * 60000);

test('ST-ATT006-02a - Giám thị tạm dừng lượt làm bài: màn sinh viên bị khóa, đồng hồ dừng', async ({ page, actorPage, att }) => {
  test.setTimeout(330000);
  const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  const session = await att.session(set.examSetId, { duration: 60, date: ago(25) });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  const attempt = await att.attempt(session.examSessionId, sv, set.exams[0].examId, { status: 'DISCONNECTED', startTime: ago(20), lastResumedAt: ago(20), consumedTime: 0 });
  const ui = await enterExam(page, att, session, sv.username);

  const teacher = await actorPage();
  try {
    await test.step('GV01 mở màn giám sát, tạm dừng lượt của sinh viên A', async () => {
      await loginInBrowser(teacher, 'gv01', SEED_PASSWORD, 'teacher');
      const monitor = new MonitorExamPage(teacher);
      await monitor.open(session.examSessionId, session.examSessionCode);
      const card = monitor.studentCard(sv.studentCode);
      await expect(card).toBeVisible({ timeout: 20000 });
      await card.getByRole('img', { name: 'pause-circle' }).click();
      await teacher.getByRole('button', { name: 'Xác nhận' }).click();
    });

    await test.step('Màn sinh viên bị khóa, đồng hồ dừng trong 3 phút, không tự nộp', async () => {
      await expect(page.getByText('Bài thi của bạn đang bị tạm dừng!')).toBeVisible({ timeout: 15000 });
      await expect(page.getByText('BÀI THI ĐANG TẠM DỪNG')).toBeVisible();
      const left0 = await ui.remainingSeconds();
      await page.waitForTimeout(180000);
      const left1 = await ui.remainingSeconds();
      const row = await att.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } });
      const mmss = (x: number) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
      expect({
        clockAtPause: Math.abs(left0 - 40 * 60) <= 30 ? '≈40:00' : mmss(left0),
        clockFrozenFor3Minutes: Math.abs(left1 - left0) <= 2 ? true : `${mmss(left0)} → ${mmss(left1)}`,
        notAutoSubmitted: !new URL(page.url()).pathname.endsWith('/result') && row.status !== 'COMPLETED',
        dbStatus: row.status,
        consumedTimeAbout20Min: Math.abs(row.consumedTime - 20 * 60) <= 30,
      }).toEqual({ clockAtPause: '≈40:00', clockFrozenFor3Minutes: true, notAutoSubmitted: true, dbStatus: 'PAUSE', consumedTimeAbout20Min: true });
    });
  } finally {
    await teacher.close();
  }
});
