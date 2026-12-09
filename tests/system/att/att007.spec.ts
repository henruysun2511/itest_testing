import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';
import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-ATT007-02 - Mất mạng quá 10 giây chuyển lượt sang Mất kết nối và báo giám thị', async ({ page, actorPage, context, att }) => {
  test.setTimeout(180000);
  await att.setRedisConfig('notify-keyspace-events', 'Ex'); // tiền điều kiện hạ tầng (như ST-ATT007-01)
  const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  const session = await att.session(set.examSetId, { duration: 60 });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  await enterExam(page, att, session, sv.username);
  const attempt = await att.db.examAttempt.findUniqueOrThrow({ where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: session.examSessionId } } });

  const teacher = await actorPage();
  try {
    await loginInBrowser(teacher, 'gv01', SEED_PASSWORD, 'teacher');
    const monitor = new MonitorExamPage(teacher);
    await monitor.open(session.examSessionId, session.examSessionCode);
    const card = monitor.studentCard(sv.studentCode);
    await expect(card).toBeVisible({ timeout: 20000 });
    await expect.poll(() => att.redis.exists('exam:presence:' + attempt.examAttemptId), { timeout: 15000 }).toBe(1);

    await test.step('Ngắt mạng máy sinh viên 20 giây', async () => {
      await context.setOffline(true);
      await expect(page.getByText('MẤT KẾT NỐI INTERNET')).toBeVisible({ timeout: 10000 });
      await page.waitForTimeout(20000);
    });

    await test.step('GV01 thấy "Mất kết nối" và nhận vi phạm; DB có NETWORK_DISRUPTION', async () => {
      await expect(card).toContainText('Mất kết nối', { timeout: 15000 });
      const row = await att.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } });
      expect(row.status).toBe('DISCONNECTED');
      expect(await att.db.fraudDetail.count({ where: { examAttemptId: attempt.examAttemptId, fraudType: 'NETWORK_DISRUPTION' } })).toBe(1);
      await expect(teacher.getByText(/Mất kết nối mạng|vi phạm/i).first()).toBeVisible({ timeout: 10000 });
    });
  } finally {
    await context.setOffline(false);
    await teacher.close();
  }
});
