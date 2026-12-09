import { expect, type Page } from '@playwright/test';

export class StudentResultPage {
  constructor(private readonly page:Page){}
  async openHistory(){
    const pending=this.page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname.endsWith('/results/me'));
    await this.page.goto('/student/profile');
    const tab=this.page.getByRole('tab',{name:/Kết quả thi/});
    await expect(tab).toBeVisible();
    if(await tab.getAttribute('aria-selected')!=='true')await tab.click();
    return pending;
  }
  row(resultId:string){return this.page.locator('.ant-table-tbody > tr[data-row-key="'+resultId+'"]');}
  async openDetail(id:string){
    const pending=this.page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname.endsWith('/results/'+id));
    await this.row(id).getByRole('button').click();
    await expect(this.page).toHaveURL(url=>url.pathname==='/student/result/'+id);
    return pending;
  }
  async assertScore(sessionId:string){
    await expect(this.page).toHaveURL(url=>url.pathname==='/student/examSession/takeExam/'+sessionId+'/result');
    const card=(label:string)=>this.page.locator('.ant-card').filter({hasText:label});
    await expect(card('Tổng điểm của bạn').getByText('8',{exact:true})).toBeVisible();
    await expect(card('Số câu trả lời đúng').locator('.ant-statistic-content')).toHaveText(/8\s*\/\s*10/);
    await expect(card('Tỉ lệ chính xác').locator('.ant-statistic-content')).toHaveText(/80\s*%/);
  }
}
