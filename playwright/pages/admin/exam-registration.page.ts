import { expect, type Page } from '@playwright/test';
import { AdminExamSessionPage } from './exam-session.page';

export class AdminExamRegistrationPage {
  constructor(private readonly page: Page) {}
  private match(sessionId:string,method:string,suffix='') {
    return (res: import('@playwright/test').Response) =>
      res.request().method() === method && new URL(res.url()).pathname.endsWith('/exam-registrations/'+sessionId+suffix);
  }
  async open(code:string,sessionId:string) {
    const sessions = new AdminExamSessionPage(this.page);
    await sessions.open();
    await sessions.search(code);
    await expect(sessions.row(code)).toBeVisible();
    const pending=this.page.waitForResponse(this.match(sessionId,'GET'));
    await sessions.row(code).getByRole('button',{name:'Đăng ký sinh viên',exact:true}).click();
    const response=await pending;
    await expect(this.page).toHaveURL(url=>url.pathname==='/admin/examRegistration'&&url.searchParams.get('examSessionId')===sessionId);
    await expect(this.page.getByText('Đang quản lý thí sinh',{exact:true})).toBeVisible();
    await expect(this.page.getByRole('button',{name:'Đăng ký từ Excel',exact:true})).toBeEnabled({timeout:20000});
    expect(response.ok()).toBe(true);
    expect((await response.json()).success).toBe(true);
    return response;
  }
  row(code:string) {
    return this.page.getByRole('row').filter({hasText:code});
  }
  dataRows() {return this.page.locator('.ant-table-tbody > tr[data-row-key]');}
  async preview(buffer:Buffer) {
    await this.page.getByRole('button',{name:'Đăng ký từ Excel',exact:true}).click();
    const dialog=this.page.getByRole('dialog',{name:/Đăng ký thí sinh hàng loạt/});
    await expect(dialog).toBeVisible();
    await dialog.locator('input[type=file]').setInputFiles({name:'ds_hop_le.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer});
    await expect(dialog.locator('.ant-table-tbody > tr[data-row-key]').first()).toBeVisible();
    return dialog;
  }
  async save(sessionId:string) {
    const pending=this.page.waitForResponse(this.match(sessionId,'POST'));
    await this.page.getByRole('dialog',{name:/Đăng ký thí sinh hàng loạt/}).getByRole('button',{name:'Xác nhận đăng ký',exact:true}).click();
    return pending;
  }
  async search(sessionId:string,value:string) {
    const pending=this.page.waitForResponse(res=>this.match(sessionId,'GET')(res)&&new URL(res.url()).searchParams.get('search')===value);
    const input=this.page.getByPlaceholder('Tìm mã SV hoặc họ tên thí sinh...');
    await input.fill(value);await input.press('Enter');
    return pending;
  }
  async grantAll(sessionId:string) {
    const toggle=this.page.locator('.ant-card').filter({hasText:'Quyền truy cập ca thi'}).getByRole('switch');
    await expect(toggle).toHaveAttribute('aria-checked','false');
    const pending=this.page.waitForResponse(this.match(sessionId,'PATCH','/state'));
    await toggle.click();
    return pending;
  }
  async goPage(sessionId:string,pageNumber:number) {
    const pending=this.page.waitForResponse(res=>this.match(sessionId,'GET')(res)&&Number(new URL(res.url()).searchParams.get('page'))===pageNumber);
    await this.page.locator('.ant-pagination-item').filter({hasText:new RegExp('^'+pageNumber+'$')}).click();
    return pending;
  }
}
