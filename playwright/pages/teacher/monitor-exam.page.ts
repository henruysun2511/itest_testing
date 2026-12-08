import { expect, type Page } from '@playwright/test';

export class MonitorExamPage {
  constructor(private readonly page: Page) {}
  async open(sessionId: string, code: string) {
    const pending = this.page.waitForResponse(res => res.request().method() === 'GET'
      && new URL(res.url()).pathname.endsWith('/exam-sessions/' + sessionId + '/events')
      && (res.headers()['content-type'] || '').includes('text/event-stream'));
    await this.page.goto('/teacher/examSession/monitorExam/' + sessionId);
    const response = await pending;
    await expect(this.page.getByRole('heading', { name: new RegExp('Ca thi: ' + code) })).toBeVisible();
    await expect(this.page.getByText('Trực tuyến', { exact: true })).toBeVisible({ timeout: 20000 });
    return response;
  }
  async close(sessionId: string) {
    await this.page.getByRole('button', { name: 'Kết thúc & Thu bài', exact: true }).click();
    const [response] = await Promise.all([
      this.page.waitForResponse(res => res.request().method() === 'POST'
        && new URL(res.url()).pathname.endsWith('/exam-sessions/' + sessionId + '/close')),
      this.page.getByRole('button', { name: 'Xác nhận kết thúc', exact: true }).click(),
    ]);
    return response;
  }
  async exportResults(sessionId: string) {
    const [response] = await Promise.all([
      this.page.waitForResponse(res => {
        const url = new URL(res.url());
        return res.request().method() === 'GET' && url.pathname.endsWith('/results/search')
          && url.searchParams.get('examSessionId') === sessionId;
      }),
      this.page.getByRole('button', { name: 'Xuất bảng điểm', exact: true }).click(),
    ]);
    return response;
  }
}
