import { expect, type Page } from '@playwright/test';

export class AdminResultGradingPage {
  constructor(private readonly page: Page) {}

  async open() {
    const [response] = await Promise.all([
      this.page.waitForResponse(res => res.request().method() === 'GET' && new URL(res.url()).pathname.endsWith('/result-gradings')),
      this.page.goto('/admin/resultGrading'),
    ]);
    expect(response.ok()).toBe(true);
    await expect(this.page.getByRole('button', { name: /Phân công chấm thi$/ })).toBeVisible();
  }

  async assign(sessionCode: string, room: string, teachers: { teacherCode: string; fullName: string }[]) {
    await this.page.getByRole('button', { name: /Phân công chấm thi$/ }).click();
    const dialog = this.page.getByRole('dialog', { name: 'Khởi tạo Phân công Chấm thi' });
    const options = this.page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content');
    const session = dialog.getByRole('combobox', { name: /Mã ca thi$/ });
    await expect(session).toBeVisible();
    await session.fill(sessionCode);
    await options.filter({ hasText: sessionCode }).filter({ hasText: `Phòng: ${room}` }).click();

    await dialog.getByRole('combobox', { name: /Vai trò chấm thi$/ }).click();
    await options.filter({ hasText: /^REVIEWER$/ }).click();

    const grader = dialog.getByRole('combobox', { name: /Chọn danh sách giảng viên chấm thi$/ });
    for (const { teacherCode, fullName } of teachers) {
      await grader.fill(teacherCode);
      await options.filter({ hasText: `${fullName} (${teacherCode})` }).click();
    }
    await dialog.getByText('Khởi tạo Phân công Chấm thi', { exact: true }).click();

    const [response] = await Promise.all([
      this.page.waitForResponse(res => res.request().method() === 'POST' && new URL(res.url()).pathname.endsWith('/result-gradings/assign')),
      dialog.getByRole('button', { name: 'Xác nhận phân công', exact: true }).click(),
    ]);
    return response;
  }

  async filterBySession(code: string) {
    const input = this.page.getByPlaceholder('Mã ca thi', { exact: true });
    await input.fill(code);
    const [response] = await Promise.all([
      this.page.waitForResponse(res => {
        const url = new URL(res.url());
        return res.request().method() === 'GET' && url.pathname.endsWith('/result-gradings') &&
          url.searchParams.get('examSessionCode') === code;
      }),
      input.press('Enter'),
    ]);
    return response;
  }

  rows(code: string) {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('cell', { name: code, exact: true }) });
  }
}
