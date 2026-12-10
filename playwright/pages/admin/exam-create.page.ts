import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
import { expect, type Page } from '@playwright/test';

export class AdminExamCreatePage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('/admin/exam/create');
    await expect(this.page.getByRole('heading', { name: 'Tạo đề thi mới' })).toBeVisible();
  }

  async fillBasics(values: { title: string; codes: string[]; examSetName: string }) {
    await this.page.locator('.ant-form-item').filter({ hasText: 'Tiêu đề đề thi' }).locator('input').fill(values.title);
    const codes = this.page.locator('.ant-form-item')
      .filter({ hasText: 'Mã đề (Nhiều mã)' })
      .getByRole('combobox');
    for (const code of values.codes) {
      await codes.fill(code);
      await codes.press('Enter');
    }
    const set = this.page.locator('.ant-form-item').filter({ hasText: 'Bộ đề thi' }).locator('.ant-select');
    await set.click();
    await selectAntOption(this.page, values.examSetName);
  }

  async uploadPdf(file: string | { name: string; mimeType: string; buffer: Buffer }) {
    const uploadResponse = this.page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/storage/exam-pdf-exams'));
    await this.page.locator('input[type="file"]').first().setInputFiles(file);
    const response = await uploadResponse;
    expect(response.ok()).toBe(true);
    // The upload produces both an Ant message and an inline success message.
    await expect(this.page.getByText('Upload thành công', { exact: true }).first()).toBeVisible();
    return response.json();
  }

  async analyzePdf() {
    const response = this.page.waitForResponse(res => res.request().method() === 'POST'
      && new URL(res.url()).pathname.endsWith('/gemini/parse-exam'));
    await this.page.getByRole('button', { name: /Phân tích bằng AI/ }).click();
    const result = await response;
    expect(result.ok()).toBe(true);
    return result.json();
  }

  questionBlocks() {
    return this.page.locator('div.relative.group');
  }

  async fillAnswerAndPoints(answer = 'A', points = '2') {
    const blocks = this.questionBlocks();
    const count = await blocks.count();
    if (!count) throw new Error('AI/editor draft contains no question blocks');
    for (let i = 0; i < count; i++) {
      const block = blocks.nth(i);
      const controls = block.locator('.ant-select');
      if (await controls.count() > 1) {
        const answerSelect = controls.nth(1);
        await answerSelect.click();
        await selectAntOption(this.page, new RegExp('^'+answer+'\\.'));
      } else {
        const answerInput = block.getByPlaceholder('Nhập nội dung đáp án...');
        await answerInput.fill(answer);
      }
      await block.locator('input[type="number"]').fill(points);
    }
  }

  async save() {
    const response = this.page.waitForResponse(res => res.request().method() === 'POST'
      && new URL(res.url()).pathname.endsWith('/exams'));
    // Ant Design includes the icon's accessible name ("save") in the button name.
    await this.page.getByRole('button', { name: /Lưu toàn bộ đề thi/ }).click();
    return response;
  }
}
