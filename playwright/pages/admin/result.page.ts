import { expect, type Page } from '@playwright/test';

export class AdminResultPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('/admin/result');
    await expect(this.page.getByRole('columnheader', { name: 'Tổng điểm', exact: true })).toBeVisible();
  }

  private searchInput() {
    return this.page.getByPlaceholder('Tìm kiếm mã sinh viên...', { exact: true });
  }

  private sessionSelect() {
    return this.page.locator('.ant-select').filter({ hasText: 'Tất cả ca thi' });
  }

  private waitForSearch(params: Record<string, string>, absent: string[] = []) {
    return this.page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/results/search') &&
        Object.entries(params).every(([key, value]) => url.searchParams.get(key) === value) &&
        absent.every(key => !url.searchParams.has(key));
    });
  }

  async filter(studentCode: string, session: { examSessionId: string; examSessionCode: string }, min: number, max: number) {
    const search = this.searchInput();
    await search.fill(studentCode);
    await search.press('Enter');
    await this.sessionSelect().getByRole('combobox').click();
    await this.page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
      .getByText(session.examSessionCode, { exact: true }).click();
    await this.page.getByPlaceholder('Từ', { exact: true }).fill(String(min));
    const [response] = await Promise.all([
      this.waitForSearch({
        studentCode, examSessionId: session.examSessionId, minTotalScore: String(min), maxTotalScore: String(max),
      }),
      this.page.getByPlaceholder('Đến', { exact: true }).fill(String(max)),
    ]);
    return response;
  }

  async clearAndSearch(studentCode: string, previousSessionCode: string) {
    await this.page.getByPlaceholder('Từ', { exact: true }).clear();
    await this.page.getByPlaceholder('Đến', { exact: true }).clear();
    const selected = this.page.locator('.ant-select').filter({ has: this.page.getByText(previousSessionCode, { exact: true }) });
    await selected.hover();
    await selected.locator('.ant-select-clear').click();
    const search = this.searchInput();
    await search.fill(studentCode);
    const [response] = await Promise.all([
      this.waitForSearch({ studentCode }, ['examSessionId', 'minTotalScore', 'maxTotalScore']),
      search.press('Enter'),
    ]);
    return response;
  }

  rows() {
    return this.page.locator('tbody tr[data-row-key]');
  }
}
