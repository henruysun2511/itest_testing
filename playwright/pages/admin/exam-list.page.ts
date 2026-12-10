import { expect, type Page } from '@playwright/test';
export class AdminExamListPage {
  constructor(private readonly page: Page) {}
  async find(title: string) {
    await this.page.goto('/admin/exam/list');
    const search = this.page.getByPlaceholder('Tìm kiếm đề thi...');
    await expect(search).toBeVisible();
    const pending = this.page.waitForResponse(r => {
      const url = new URL(r.url());
      return r.request().method() === 'GET' && url.pathname.includes('/exams/exam-set/') && url.searchParams.get('search') === title;
    });
    await search.fill(title); await search.press('Enter');
    const response = await pending;
    expect(response.ok()).toBe(true); expect((await response.json()).success).toBe(true);
    return response;
  }
  row(examId: string) { return this.page.locator('.ant-table-tbody > tr[data-row-key="' + examId + '"]'); }
}
