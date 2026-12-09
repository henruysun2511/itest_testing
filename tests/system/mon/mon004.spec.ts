import { test, expect } from '../../../playwright/fixtures/mon.fixture';
import { monitoredExam } from './mon.system.helper';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-MON004-03 - Lập quyết định cảnh báo và sinh viên nhận lý do qua SSE', async ({ page, att, actorPage }) => {
  test.setTimeout(150000);
  const student = await actorPage(), admin = await actorPage();
  const x = await monitoredExam(att, page, student, 1, 3);
  const reason = 'Nhìn bài của thí sinh bên cạnh';
  const teacher = await att.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.TEACHER_1 }, include: { profile: true } });
  const where = { examSessionId: x.session.examSessionId, studentId: x.sv.studentId };
  expect(await att.db.examSessionHandling.count({ where })).toBe(0);
  let id = '';
  await test.step('Giám thị chọn Cảnh báo và xác nhận lý do', async () => {
    const start = Date.now();
    const [res] = await Promise.all([
      x.monitor.warningDecision(x.sv.studentCode, x.attempt.examAttemptId, reason),
      expect(student.getByText('CẢNH BÁO: ' + reason, { exact: true })).toBeVisible({ timeout: 30000 }),
      expect(page.getByText('Đã ghi nhận xử lý vi phạm thành công!', { exact: true })).toBeVisible({ timeout: 30000 }),
    ]);
    expect(res.ok()).toBe(true);
    expect((await res.json()).success).toBe(true);
    expect(res.request().postDataJSON()).toMatchObject({ ...where, type: 'WARNING', reason });
    const rows = await att.db.examSessionHandling.findMany({ where });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'WARNING', reason, createdBy: teacher.accountId });
    expect(rows[0].createdAt.getTime()).toBeGreaterThanOrEqual(start - 1000);
    expect(rows[0].createdAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect((await x.read()).status).toBe('IN_PROGRESS');
    id = rows[0].examSessionHandlingId;
  });
  await test.step('Mở danh sách quyết định, kiểm tra người lập và thời điểm', async () => {
    await loginInBrowser(admin, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
    await admin.goto('/admin/examSessionHandling');
    const search = admin.getByPlaceholder('Tìm kiếm mã sinh viên...');
    await search.fill(x.sv.studentCode); await search.press('Enter');
    const row = admin.locator('.ant-table-tbody > tr[data-row-key="' + id + '"]');
    await expect(row).toContainText(reason);
    await expect(row).toContainText(x.session.examSessionCode);
    await expect(row).toContainText('Cảnh cáo');
    await row.getByRole('button', { name: 'Xem chi tiết' }).click();
    const dialog = admin.getByRole('dialog');
    expect(teacher.profile?.fullName).toBeTruthy();
    await expect(dialog).toContainText(teacher.profile!.fullName!);
    await expect(dialog).toContainText(reason);
    const record = await att.db.examSessionHandling.findUniqueOrThrow({ where: { examSessionHandlingId: id } });
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(record.createdAt);
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(record.createdAt);
    await expect(dialog).toContainText(date);
    await expect(dialog).toContainText(time);
  });
});
