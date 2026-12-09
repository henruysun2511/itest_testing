import { test, expect } from '../../../playwright/fixtures/ses.fixture';
import { AdminExamSessionPage } from '../../../playwright/pages/admin/exam-session.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { answerKey } from '../../integration/ses/ses.helper';

test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });

test('ST-SES001-01 - Quản trị viên tạo ca thi hợp lệ', async ({ page, ses }) => {
  test.setTimeout(120000);
  if (process.env.AUTOMATION_RUN_DIR) ses.prefix = 'KTPM-AT-' + ses.prefix;
  const set = await ses.set(2);
  const code = ses.prefix + '-KTPM-2612-01';
  const setName = ses.prefix + ' Kiểm thử phần mềm – Cuối kỳ';
  await ses.db.examSet.update({ where: { examSetId: set.examSetId }, data: { name: setName } });
  const original = new Date('2026-12-20T07:00:00+07:00');
  const future = new Date(Date.now() + 2 * 86400000 + 7 * 3600000).toISOString().slice(0, 10);
  const date = original.getTime() > Date.now() + 86400000 ? original : new Date(future + 'T07:00:00+07:00');
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
  const ui = new AdminExamSessionPage(page);
  await test.step('Tạo ca thi qua giao diện quản trị', async () => {
    expect(await ses.db.examSession.count({ where: { examSessionCode: code } })).toBe(0);
    await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
    await ui.open();
    const response = await ui.create({ code, setName, dateLabel, room: 'P.A101', duration: 90, camera: true });
    expect(response.ok()).toBe(true);
    expect((await response.json()).success).toBe(true);
    await expect.soft(page.getByText('Tạo ca thi mới thành công!', { exact: true })).toBeVisible({ timeout: 5000 });
  });
  await test.step('Tìm ca mới và đối chiếu thông tin hiển thị', async () => {
    await ui.search(code);
    const row = ui.row(code);
    await expect(row).toHaveCount(1);
    await expect(row).toBeVisible();
    for (const value of [setName, 'P.A101', '90 phút', dateLabel, 'CHƯA BẮT ĐẦU']) await expect(row).toContainText(value);
  });
  await test.step('Kiểm tra PostgreSQL và đáp án hai đề trong Redis', async () => {
    const saved = await ses.db.examSession.findUniqueOrThrow({ where: { examSessionCode: code } });
    expect(saved).toMatchObject({
      examSetId: set.examSetId, status: 'NOT_STARTED', room: 'P.A101',
      duration: 90, isCameraRequired: true, createdBy: ses.admin
    });
    // UI currently exposes date only. Do not silently drop the original 07:00 requirement.
    expect.soft(saved.date.toISOString(), 'Giờ bắt đầu theo thiết kế: 07:00 UTC+7').toBe(date.toISOString());
    for (const exam of set.exams) {
      const raw = await ses.redis.get(answerKey(exam.examId));
      expect(raw).not.toBeNull();
      const answers = JSON.parse(raw);
      expect(answers).toHaveLength(1);
      expect(answers[0]).toMatchObject({ correctAnswer: ['A'], points: 2 });
      expect(await ses.redis.ttl(answerKey(exam.examId))).toBeGreaterThan(0);
    }
  });
});
