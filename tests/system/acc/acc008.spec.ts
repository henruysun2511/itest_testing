import { test, expect } from '@playwright/test';
import { environment } from '../../../config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { SysAccFixture, loginUi } from './acc.system.helper';

test.describe('ACC008 - System: Phân quyền điều hướng UI & API theo vai trò', () => {
  let fx: SysAccFixture;

  test.beforeEach(async () => {
    fx = new SysAccFixture();
    await fx.init();
  });

  test.afterEach(async () => {
    await fx.cleanup();
  });

  test('ST-ACC008-08a: Sinh viên truy cập khu vực /admin/account, /admin/role và /teacher/examSession bị chuyển về /student', async ({
    page,
  }) => {
    await loginUi(page, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD);
    await expect(page).toHaveURL(/\/student/, { timeout: 15_000 });

    for (const restrictedPath of ['/admin/account', '/admin/role', '/teacher/examSession']) {
      await page.goto(restrictedPath);
      await expect(page).toHaveURL(/\/student/, { timeout: 15_000 });
    }
  });

  test('ST-ACC008-08d: Nhóm API tài khoản từ chối vai trò STUDENT và TEACHER với HTTP 403', async ({ request }) => {
    const { account: target } = await fx.createStudent('rbac-target');

    const loginToken = async (username: string) => {
      const res = await request.post(`${environment.backendUrl}/auth/login`, {
        data: { username, password: SEED_PASSWORD },
      });
      const json = await res.json();
      return (json.data?.accessToken ?? json.accessToken) as string;
    };

    const studentToken = await loginToken(SEED_ACCOUNTS.STUDENT_1);
    const teacherToken = await loginToken(SEED_ACCOUNTS.TEACHER_1);

    const postAsStudent = await request.post(`${environment.backendUrl}/accounts`, {
      headers: { Authorization: `Bearer ${studentToken}` },
      data: { username: `${fx.prefix}-hack`, password: 'Abc12', roleName: 'STUDENT', code: 'H01' },
    });
    expect(postAsStudent.status()).toBe(403);

    for (const token of [studentToken, teacherToken]) {
      const getList = await request.get(`${environment.backendUrl}/accounts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(getList.status()).toBe(403);

      const patchStatus = await request.patch(`${environment.backendUrl}/accounts/${target.accountId}/status`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { status: 'INACTIVE' },
      });
      expect(patchStatus.status()).toBe(403);

      const delAcc = await request.delete(`${environment.backendUrl}/accounts/${target.accountId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(delAcc.status()).toBe(403);
    }

    const after = await fx.db.account.findUniqueOrThrow({ where: { accountId: target.accountId } });
    expect(after.status).toBe('ACTIVE');
    expect(after.deletedAt).toBeNull();
  });
});
