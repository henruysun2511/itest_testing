import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
import { expect, type Page } from '@playwright/test';

export class AdminResultPage {
  constructor(private readonly page:Page) {}
  private wait(query:Record<string,string|undefined>){
    return this.page.waitForResponse(r=>{
      const u=new URL(r.url());
      return r.request().method()==='GET'&&u.pathname.endsWith('/results/search')&&
        Object.entries(query).every(([k,v])=>v===undefined?!u.searchParams.has(k)||u.searchParams.get(k)==='':u.searchParams.get(k)===v);
    });
  }
  async open(){
    const response=this.wait({});
    await this.page.goto('/admin/result');
    await expect(this.page.getByPlaceholder('Tìm kiếm mã sinh viên...')).toBeVisible();
    return response;
  }
  async filter(studentCode:string,sessionId:string,sessionCode:string){
    const input=this.page.getByPlaceholder('Tìm kiếm mã sinh viên...');
    await input.fill(studentCode);await input.press('Enter');
    const select=this.page.locator('.ant-select').filter({has:this.page.getByText('Tất cả ca thi',{exact:true})});
    const combo=select.getByRole('combobox');
    await combo.click();await combo.fill(sessionCode);
    await selectAntOption(this.page, sessionCode);
    await this.page.getByPlaceholder('Từ',{exact:true}).fill('5');
    const pending=this.wait({studentCode,examSessionId:sessionId,minTotalScore:'5',maxTotalScore:'8'});
    await this.page.getByPlaceholder('Đến',{exact:true}).fill('8');
    return pending;
  }
  async clearAndSearchNone(value:string){
    await this.page.getByPlaceholder('Từ',{exact:true}).fill('');
    await this.page.getByPlaceholder('Đến',{exact:true}).fill('');
    const select=this.page.locator('.ant-select').filter({has:this.page.getByRole('combobox')}).first();
    await select.hover();
    await select.locator('.ant-select-clear').click();
    const pending=this.wait({studentCode:value,examSessionId:undefined,minTotalScore:undefined,maxTotalScore:undefined});
    const search=this.page.getByPlaceholder('Tìm kiếm mã sinh viên...');
    await search.fill(value);await search.press('Enter');
    return pending;
  }
  rows(){return this.page.locator('.ant-table-tbody > tr[data-row-key]');}
  row(id:string){return this.page.locator('.ant-table-tbody > tr[data-row-key="'+id+'"]');}
}
