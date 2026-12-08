import { test, expect } from '../../../playwright/fixtures/ses.fixture';
import { StudentExamSessionPage } from '../../../playwright/pages/student/exam-session.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-SES002-04 - Sinh viên chỉ thấy ca thi đã đăng ký', async ({ page, ses }) => {
  test.setTimeout(90000);
  const set = await ses.set(1);
  const first = await ses.session(set.examSetId, 'KTPM-2612-01', { status: 'NOT_STARTED' });
  const second = await ses.session(set.examSetId, 'KTPM-2612-02', { status: 'NOT_STARTED' });
  const other = await ses.session(set.examSetId, 'CSDL-2612-01', { status: 'NOT_STARTED' });
  await ses.register(first.examSessionId, 0);
  await ses.register(second.examSessionId, 0);
  await ses.register(other.examSessionId, 1);
  const ids = [first.examSessionId, second.examSessionId, other.examSessionId];
  const registrations = () => ses.db.examRegistration.findMany({
    where: { examSessionId: { in: ids } }, orderBy: [{ examSessionId: 'asc' }, { studentCode: 'asc' }],
  });
  const before = await registrations();
  const ui = new StudentExamSessionPage(page);
  await test.step('Đăng nhập sinh viên và mở danh sách ca thi', async () => {
    await loginInBrowser(page, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD, 'student');
    await ui.open();
  });
  await test.step('Kiểm tra giới hạn dữ liệu trên UI và phản hồi thật', async () => {
    const response = await ui.search(ses.prefix);
    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.map((item: { examSessionId: string }) => item.examSessionId).sort())
      .toEqual([first.examSessionId, second.examSessionId].sort());
    await expect(ui.card(first.examSessionCode)).toBeVisible();
    await expect(ui.card(second.examSessionCode)).toBeVisible();
    await expect(ui.card(other.examSessionCode)).toHaveCount(0);
  });
  await test.step('Xác minh dữ liệu đăng ký không thay đổi', async () => {
    expect(await registrations()).toEqual(before);
  });
});
