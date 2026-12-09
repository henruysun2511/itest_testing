import { expect, type Page } from '@playwright/test';

export class TakeExamPage {
  constructor(private readonly page: Page) {}

  async start() {
    const dialog = this.page.getByRole('dialog', { name: 'Yêu cầu chế độ toàn màn hình' });
    await dialog.getByRole('button', { name: 'Xác nhận & Vào thi', exact: true }).click();
    await expect(dialog).toBeHidden();
  }

  async selectAnswer(question: string, option: 'A' | 'B') {
    const card = this.page.getByText(question, { exact: true })
      .locator('xpath=ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-card ")][1]');
    const answer = card.getByRole('radio', { name: new RegExp(`^${option}\\.\\s*Đáp án ${option}$`) });
    await answer.check();
    await expect(answer).toBeChecked();
  }

  async submit(sessionId: string) {
    await this.page.getByRole('button', { name: /NỘP BÀI THI$/i }).click();
    const dialog = this.page.getByRole('dialog').filter({ hasText: 'Xác nhận nộp bài?' });
    const [response] = await Promise.all([
      this.page.waitForResponse(res => res.request().method() === 'POST' &&
        new URL(res.url()).pathname.endsWith(`/exam-attempts/${sessionId}/submit`)),
      dialog.getByRole('button', { name: 'OK', exact: true }).click(),
    ]);
    await expect(this.page).toHaveURL(url => url.pathname === `/student/examSession/takeExam/${sessionId}/result`, { timeout: 30000 });
    return response;
  }
}
