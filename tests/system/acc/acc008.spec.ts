import { test, expect } from '../../../playwright/fixtures/acc.fixture';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { loginUi } from './acc.system.helper';

test.describe('ACC008 - System: Phân quyền điều hướng UI & API theo vai trò', () => {
  test('ST-ACC008-08a: Sinh viên truy cập khu vực /admin/account, /admin/role và /teacher/examSession bị chuyển về /student', async ({ fx, page,
  }) => {
    await loginUi(page, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD);
    await expect(page).toHaveURL(/\/student/, { timeout: 15_000 });

    for (const restrictedPath of ['/admin/account', '/admin/role', '/teacher/examSession']) {
      await page.goto(restrictedPath);
      await expect(page).toHaveURL(/\/student/, { timeout: 15_000 });
    }
  });

});
