import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
import { expect, type Page } from '@playwright/test';

export class AdminResultGradingPage {
  constructor(private readonly page:Page) {}
  async open(){
    await this.page.goto('/admin/resultGrading');
    await expect(this.page.getByRole('button',{name:/Phân công chấm thi/})).toBeVisible();
  }
  async assign(code:string,teacherCodes:string[]){
    await this.page.getByRole('button',{name:/Phân công chấm thi/}).click();
    const dialog=this.page.getByRole('dialog',{name:'Khởi tạo Phân công Chấm thi'});
    await expect(dialog).toBeVisible();
    const session=dialog.getByRole('combobox').nth(0);
    await session.click();await session.fill(code);
    await selectAntOption(this.page, code+' - Phòng: P.A101');
    await dialog.getByRole('combobox').nth(1).click();
    await selectAntOption(this.page, 'REVIEWER');
    const teachers=dialog.getByRole('combobox').nth(2);
    for(const teacherCode of teacherCodes){
      await teachers.click();await teachers.fill(teacherCode);
      await selectAntOption(this.page, new RegExp('\\(' + teacherCode.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&') + '\\)$'));
    }
    await teachers.press('Escape');
    const [response]=await Promise.all([
      this.page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/result-gradings/assign')),
      dialog.getByRole('button',{name:'Xác nhận phân công',exact:true}).click()
    ]);
    return response;
  }
  async searchSession(code:string){
    const [response]=await Promise.all([
      this.page.waitForResponse(r=>{const u=new URL(r.url());return r.request().method()==='GET'&&u.pathname.endsWith('/result-gradings')&&u.searchParams.get('examSessionCode')===code;}),
      (async()=>{const input=this.page.getByPlaceholder('Mã ca thi',{exact:true});await input.fill(code);await input.press('Enter');})()
    ]);
    return response;
  }
  rows(){return this.page.locator('.ant-table-tbody > tr[data-row-key]');}
}
