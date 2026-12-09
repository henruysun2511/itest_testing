import { expect, type Page } from '@playwright/test';

export class StudentExamSessionPage {
  constructor(private readonly page: Page) {}
  async open() {
    await this.page.goto('/student');
    await expect(this.page.getByRole('heading', { name: 'Lịch thi của tôi' })).toBeVisible();
  }
  async search(prefix: string) {
    const [response] = await Promise.all([
      this.page.waitForResponse(res => {
        const url = new URL(res.url());
        return res.request().method() === 'GET' && url.pathname.endsWith('/exam-sessions/my-sessions')
          && url.searchParams.get('search') === prefix;
      }),
      this.page.getByPlaceholder('Tìm theo mã, phòng...').fill(prefix),
    ]);
    return response;
  }
  card(code: string) {
    return this.page.locator('.ant-card').filter({ has: this.page.getByRole('heading', { name: code, exact: true }) });
  }
  async join(code: string, sessionId: string) {
    const button = this.card(code).getByRole('button', { name: /Vào thi ngay$/ });
    await expect(button).toHaveText('Vào thi ngay');
    await expect(button).toBeEnabled();
    const [response] = await Promise.all([
      this.page.waitForResponse(res => res.request().method() === 'POST'
        && new URL(res.url()).pathname.endsWith('/exam-sessions/' + sessionId + '/join')),
      button.click(),
    ]);
    return response;
  }
}
