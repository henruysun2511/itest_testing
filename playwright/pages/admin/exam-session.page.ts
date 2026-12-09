import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
import { expect, type Page } from '@playwright/test';

export class AdminExamSessionPage {
  constructor(private readonly page: Page) {}
  async open() {
    await this.page.goto('/admin/examSession');
    await expect(this.page.getByRole('button', { name: 'Tạo ca thi mới', exact: true })).toBeVisible();
  }
  async create(values: { code: string; setName: string; dateLabel: string; room: string; duration: number; camera: boolean }) {
    await this.page.getByRole('button', { name: 'Tạo ca thi mới', exact: true }).click();
    const dialog = this.page.getByRole('dialog', { name: 'Tạo ca thi mới' });
    await dialog.getByPlaceholder('Ví dụ: SESSION_01').fill(values.code);
    const date = dialog.getByLabel('Ngày thi', { exact: true });
    const dateTimeLabel = values.dateLabel + ' 07:00';
    await date.fill(dateTimeLabel);
    await date.press('Enter');
    await expect(date).toHaveValue(dateTimeLabel);
    const set = dialog.getByRole('combobox');
    await set.click();
    await set.fill(values.setName);
    await selectAntOption(this.page, values.setName);
    await dialog.getByPlaceholder('Ví dụ: P.402 - A1').fill(values.room);
    await dialog.getByRole('spinbutton').fill(String(values.duration));
    await dialog.getByRole('checkbox', { name: 'Yêu cầu bật Camera khi thi' }).setChecked(values.camera);
    const [response] = await Promise.all([
      this.page.waitForResponse(res => res.request().method() === 'POST' && new URL(res.url()).pathname.endsWith('/exam-sessions')),
      dialog.getByRole('button', { name: 'Tạo ca thi', exact: true }).click(),
    ]);
    return response;
  }
  async search(code: string) {
    const input = this.page.getByPlaceholder('Tìm mã ca thi...');
    await input.fill(code);
    await input.press('Enter');
  }
  row(code: string) {
    return this.page.getByRole('row').filter({ has: this.page.getByText(code, { exact: true }) });
  }
}
