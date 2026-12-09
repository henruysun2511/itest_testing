import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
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
  studentCard(code: string) {
    return this.page.locator('[data-testid^="exam-attempt-"]').filter({ has: this.page.getByText(code, { exact: true }) });
  }
  async fraudLog() {
    await this.page.getByRole('tab', { name: /Nhật ký vi phạm/ }).click();
    await expect(this.page.getByPlaceholder('Tìm kiếm theo MSSV...')).toBeVisible();
  }
  fraudCards(code: string, label: string) {
    return this.page.locator('.ant-card').filter({ has: this.page.getByText(code, { exact: true }) }).filter({ hasText: label });
  }
  async warningDecision(code: string, attemptId: string, reason: string) {
    const card = this.studentCard(code);
    await expect(card).toHaveCount(1);
    await card.getByRole('img', { name: 'alert', exact: true }).click();
    const modal = this.page.getByRole('dialog', { name: /Xử lý vi phạm:/ });
    await expect(modal).toBeVisible();
    await modal.getByRole('combobox').click();
    await selectAntOption(this.page, 'Cảnh báo');
    await modal.getByPlaceholder('Ví dụ: Sinh viên sử dụng tài liệu, trao đổi trong giờ thi...').fill(reason);
    const [response] = await Promise.all([
      this.page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/exam-session-handlings/' + attemptId)),
      modal.getByRole('button', { name: 'Xác nhận xử lý', exact: true }).click(),
    ]);
    return response;
  }
  async detailTable() {
    await this.page.getByRole('tab',{name:/Danh sách chi tiết/}).click();
    await expect(this.page.getByRole('columnheader',{name:'IP',exact:true})).toBeVisible();
  }
  row(studentCode:string) {
    return this.page.getByRole('row').filter({has:this.page.getByText(studentCode,{exact:true})});
  }
  async pauseSession(sessionId:string) {
    const pending=this.page.waitForResponse(res=>res.request().method()==='PATCH'&&new URL(res.url()).pathname.endsWith('/exam-sessions/'+sessionId+'/pause-state'));
    await this.page.getByRole('button',{name:'Tạm dừng',exact:true}).click();
    return pending;
  }
  async collectSelected(sessionId:string,studentCodes:string[]) {
    await this.detailTable();
    // Sheet explicitly requires selecting two students and a single bulk operation.
    // Current FE lacks these controls: fail visibly rather than substitute per-row collection.
    for(const code of studentCodes){
      const checkbox=this.row(code).getByRole('checkbox');
      await expect(checkbox,'Thiếu checkbox chọn thí sinh '+code+' để thu bài hàng loạt').toBeVisible({timeout:10000});
      await checkbox.check();
    }
    const pending=this.page.waitForResponse(res=>res.request().method()==='POST'&&new URL(res.url()).pathname.endsWith('/exam-attempts/'+sessionId+'/force-submit/selected'));
    await this.page.getByRole('button',{name:'Thu bài',exact:true}).click();
    // A future bulk dialog must provide a dedicated confirmation action.
    await this.page.getByRole('dialog').getByRole('button',{name:/Xác nhận|Thu bài/}).click();
    return pending;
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
