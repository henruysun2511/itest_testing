import { expect, type Page, type Response } from '@playwright/test';
import { environment } from '../../../config/environment';

export class StudentResultPage {
  constructor(private readonly page: Page) {}

  async openHistory() {
    const pending = this.page.waitForResponse(response => response.request().method() === 'GET' &&
      new URL(response.url()).pathname.endsWith('/results/me'));
    await this.page.goto('/student/profile');
    await this.page.getByRole('tab').filter({ hasText: 'Kết quả thi' }).click();
    return pending;
  }

  rows() {
    return this.page.getByRole('tabpanel', { name: /Kết quả thi$/ }).locator('tbody tr[data-row-key]');
  }

  row(code: string) {
    return this.rows().filter({ has: this.page.getByRole('cell', { name: code, exact: true }) });
  }

  async openDetail(code: string, resultId: string) {
    const [response] = await Promise.all([
      this.page.waitForResponse(res => res.request().method() === 'GET' &&
        new URL(res.url()).pathname.endsWith('/results/' + resultId)),
      this.row(code).getByRole('button').click(),
    ]);
    await expect(this.page).toHaveURL(url => url.pathname === '/student/result/' + resultId);
    return response;
  }

  async requestHistory(browserResponse: Response) {
    const authorization = await browserResponse.request().headerValue('authorization');
    return this.page.request.get(environment.backendUrl + '/results/me', {
      headers: authorization ? { Authorization: authorization } : undefined,
    });
  }

  async expectScore(total: number, correct: number, questions: number, percent: number) {
    await expect(this.scoreCard().getByText(String(total), { exact: true })).toBeVisible();
    const statistic = (title: string) => this.page.locator('.ant-statistic').filter({
      has: this.page.getByText(title, { exact: true }),
    });
    await expect(statistic('Số câu trả lời đúng')).toHaveText(new RegExp(`Số câu trả lời đúng\\s*${correct}\\s*/\\s*${questions}`));
    await expect(statistic('Tỉ lệ chính xác')).toHaveText(new RegExp(`Tỉ lệ chính xác\\s*${percent}\\s*%`));
  }

  scoreCard() {
    return this.page.locator('.ant-card').filter({
      has: this.page.getByRole('heading', { name: 'Tổng điểm của bạn', exact: true }),
    });
  }
}
