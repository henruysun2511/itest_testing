import { expect, type Page } from '@playwright/test';
import { StudentExamSessionPage } from './exam-session.page';

export class TakeExamPage {
  constructor(private readonly page:Page) {}
  async join(code:string,sessionId:string) {
    const list=new StudentExamSessionPage(this.page);
    await list.open();
    expect((await list.search(code)).ok()).toBe(true);
    const response=await list.join(code,sessionId);
    expect(response.ok()).toBe(true);expect((await response.json()).success).toBe(true);
    await expect(this.page).toHaveURL(url=>url.pathname==='/student/examSession/takeExam/'+sessionId);
    return response;
  }
  async answerAllA(count:number) {
    // One label A per question, all fixture questions in a single part/group.
    const radios=this.page.locator('input[type=radio][value="A"]');
    await expect(radios).toHaveCount(count);
    for(let i=0;i<count;i++){
      const radio=radios.nth(i);
      await radio.check();await expect(radio).toBeChecked();
    }
  }
  optionA() {return this.page.locator('input[type=radio][value="A"]').first();}
  async assertPaused() {
    await expect(this.page.getByText('BÀI THI ĐANG TẠM DỪNG',{exact:true})).toBeVisible();
    const radio=this.optionA();
    await expect(radio).not.toBeChecked();
    // Actual click, no force: disabled controls or the overlay must prevent selection.
    await expect(radio.click({timeout:1500})).rejects.toThrow(/timeout/i);
    await expect(radio).not.toBeChecked();
  }
  async assertResult(sessionId:string,score:number) {
    await expect(this.page).toHaveURL(url=>url.pathname==='/student/examSession/takeExam/'+sessionId+'/result');
    const card=this.page.locator('.ant-card').filter({hasText:'Tổng điểm của bạn'});
    await expect(card).toBeVisible();
    await expect(card.getByText(String(score),{exact:true})).toBeVisible();
  }
}
