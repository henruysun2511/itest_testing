import { expect, type Page } from '@playwright/test';

/** Màn "Lịch thi của tôi" + màn làm bài của sinh viên (ATT). */
export class TakeExamPage {
  constructor(private readonly page: Page) {}

  async openSchedule() {
    await this.page.goto('/student');
    await expect(this.page.getByRole('heading', { name: 'Lịch thi của tôi' })).toBeVisible();
  }

  async search(text: string) {
    const [response] = await Promise.all([
      this.page.waitForResponse((res) => res.request().method() === 'GET'
        && new URL(res.url()).pathname.endsWith('/exam-sessions/my-sessions') && new URL(res.url()).searchParams.get('search') === text),
      this.page.getByPlaceholder('Tìm theo mã, phòng...').fill(text),
    ]);
    return response;
  }

  card(code: string) {
    return this.page.locator('.ant-card').filter({ has: this.page.getByRole('heading', { name: code, exact: true }) });
  }

  /** Nhấn "Vào thi ngay" (tên trợ năng thật: "login Vào thi ngay"). */
  async join(code: string, sessionId: string) {
    const button = this.card(code).getByRole('button', { name: /Vào thi ngay/ });
    await expect(button).toBeEnabled();
    const [response] = await Promise.all([
      this.page.waitForResponse((res) => res.request().method() === 'POST'
        && new URL(res.url()).pathname.endsWith('/exam-sessions/' + sessionId + '/join')),
      button.click(),
    ]);
    return response;
  }

  /** Hộp thoại "Yêu cầu chế độ toàn màn hình" xuất hiện khi vào / tải lại trang làm bài. */
  async acceptFullscreen() {
    const button = this.page.getByRole('button', { name: 'Xác nhận & Vào thi' });
    await button.waitFor({ state: 'visible', timeout: 15000 });
    await button.click();
    await expect(button).toBeHidden();
  }

  /** F5 rồi xác nhận lại chế độ toàn màn hình. */
  async reload() {
    await this.page.reload();
    await expect(this.page.getByText(/Lựa chọn A câu \d+$/).first()).toBeVisible({ timeout: 20000 });
    await this.acceptFullscreen();
  }

  /** Chọn lựa chọn theo nhãn của câu (đề tạo bằng richOptions: "Lựa chọn X câu N"). */
  async choose(questionNumber: number, label: string) {
    await this.page.locator('label').filter({ hasText: new RegExp(`Lựa chọn ${label} câu ${questionNumber}$`) }).click();
  }

  async isChosen(questionNumber: number, label: string) {
    const input = this.page.locator('label').filter({ hasText: new RegExp(`Lựa chọn ${label} câu ${questionNumber}$`) }).locator('input');
    return input.isChecked();
  }

  async remainingSeconds() {
    const text = (await this.page.locator('.ant-statistic-content').first().innerText()).trim();
    const m = text.match(/(\d{2}):(\d{2}):(\d{2})/);
    if (!m) throw new Error('Không đọc được đồng hồ: ' + text);
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }

  /** Thứ tự câu hiển thị trong phần đang mở. */
  async visibleQuestionOrder() {
    return this.page.locator('.ant-tabs-tabpane-active').getByText(/Lựa chọn A câu \d+$/).allInnerTexts();
  }

  waitDraftSaved() {
    return this.page.waitForResponse((res) => res.request().method() === 'POST' && new URL(res.url()).pathname.endsWith('/exam-attempts/draft'), { timeout: 20000 });
  }
}
