import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { expect, test } from '../../../playwright/fixtures/res.fixture';
import { AdminResultGradingPage } from '../../../playwright/pages/admin/result-grading.page';

test('ST-RES002-01 - Quản trị viên phân công hai giảng viên chấm ba bài', async ({ page, res }) => {
  const exam = await res.exam();
  const session = await res.activeSession(exam);
  const resultIds: string[] = [];
  for (let i = 0; i < 3; i++) {
    const result = await res.resultFor(session, exam, await res.student());
    resultIds.push(result.resultId);
  }
  const teacherIds = [res.teacher, res.otherTeacher];
  const teachers = await res.db.teacher.findMany({
    where: { teacherId: { in: teacherIds } },
    include: { account: { include: { profile: true } } },
  });
  const assignmentWhere = { resultId: { in: resultIds } };
  expect(await res.db.resultGrading.count({ where: assignmentWhere })).toBe(0);
  const ui = new AdminResultGradingPage(page);

  await test.step('Phân công vai trò phúc khảo qua giao diện', async () => {
    await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
    await ui.open();
    const response = await ui.assign(session.examSessionCode, session.room, teachers.map(teacher => ({
      teacherCode: teacher.teacherCode, fullName: teacher.account.profile!.fullName!,
    })));
    expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({ success: true, data: { count: 6 } });
    expect(response.request().postDataJSON()).toMatchObject({
      examSessionCode: session.examSessionCode, role: 'REVIEWER', teacherIds: expect.arrayContaining(teacherIds),
    });
    await expect.soft(page.getByText('Phân công người chấm thành công', { exact: true })).toBeVisible({ timeout: 5000 });
  });

  await test.step('Đối chiếu sáu công việc trong PostgreSQL và trên màn hình', async () => {
    const assignments = await res.db.resultGrading.findMany({
      where: assignmentWhere, select: { resultId: true, teacherId: true, status: true, role: true },
    });
    expect(assignments).toHaveLength(6);
    expect(assignments).toEqual(expect.arrayContaining(resultIds.flatMap(resultId => teacherIds.map(teacherId => ({
      resultId, teacherId, role: 'REVIEWER', status: 'ASSIGNED',
    })))));
    const response = await ui.filterBySession(session.examSessionCode);
    expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({ success: true, meta: { total: 6 } });
    await expect(ui.rows(session.examSessionCode)).toHaveCount(6);
    await expect(ui.rows(session.examSessionCode).getByText('Đã phân công', { exact: true })).toHaveCount(6);
  });
});
