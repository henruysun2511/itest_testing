import { test, expect } from '../../../playwright/fixtures/res.fixture';
import { StudentResultPage } from '../../../playwright/pages/student/result.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { seedResult,snapshot } from './res.system.helper';

function assertNoScore(value:any){
  // Publication rule: no achieved score or per-question/part score details in student responses.
  expect.soft(value?.totalScore??null).toBeNull();
  expect.soft(value?.scoreDetail?.totalScore??null).toBeNull();
  expect.soft(value?.scoreDetail?.parts??null).toBeNull();
  expect.soft(value?.scoreDetail?.essayScores??null).toBeNull();
  for (const key of ['score','totalCorrect','percent','reviewerComment']) {
    expect.soft(value?.[key]??null).toBeNull();
    expect.soft(value?.scoreDetail?.[key]??null).toBeNull();
  }
}
test('ST-RES003-08a - Không tiết lộ điểm chưa công bố',async({page,ses})=>{
  test.setTimeout(90000);
  const set=await ses.set(1),session=await ses.session(set.examSetId,'SES-RES-01',{status:'FINISHED'});
  await ses.db.exam.update({where:{examId:set.exams[0].examId},data:{hasEssay:true}});
  const {r}=await seedResult(ses,session.examSessionId,set.exams[0].examId,0,6,'NOT_GRADED');
  const before=await snapshot(ses,[session.examSessionId]);
  const ui=new StudentResultPage(page);
  await test.step('Sinh viên xem kết quả chưa chấm trong hồ sơ',async()=>{
    await loginInBrowser(page,SEED_ACCOUNTS.STUDENT_1,SEED_PASSWORD,'student');
    const response=await ui.openHistory();expect(response.ok()).toBe(true);
    const body=await response.json();expect(body.success).toBe(true);
    const item=body.data.find((x:any)=>x.resultId===r.resultId);
    expect(item).toBeDefined();expect(item.status).toBe('NOT_GRADED');assertNoScore(item);
    const row=ui.row(r.resultId);
    await expect(row).toBeVisible();await expect(row).toContainText(/Chưa chấm|Chưa công bố/);
    await expect.soft(row.getByRole('cell').nth(2)).toHaveText(/^(?:-|—|Chưa công bố)$/);
    // Direct GET with the actual browser's authenticated request headers, not an admin token.
    const authorization=(await response.request().allHeaders()).authorization;
    expect(authorization).toMatch(/^Bearer /);
    const direct=await page.request.get(response.url(),{headers:{authorization}});
    expect(direct.ok()).toBe(true);
    const payload=await direct.json();expect(payload.success).toBe(true);
    const own=payload.data.find((x:any)=>x.resultId===r.resultId);
    expect(own).toBeDefined();assertNoScore(own);
    const detailUrl=new URL(response.url());detailUrl.pathname=detailUrl.pathname.replace(/\/me$/, '/'+r.resultId);
    const detail=await page.request.get(detailUrl.href,{headers:{authorization}});
    if(detail.ok()) { const body=await detail.json();expect(body.success).toBe(true);assertNoScore(body.data); }
    else expect([403,404]).toContain(detail.status());
  });
  await test.step('Mở chi tiết, không được hiển thị hoặc trả điểm chưa công bố',async()=>{
    const button=ui.row(r.resultId).getByRole('button');
    // If details are disabled before publication, verify no detail navigation is available.
    if(await button.count()&&await button.isEnabled()){
      const response=await ui.openDetail(r.resultId);
      if(response.ok()){
        const payload=await response.json();assertNoScore(payload.data);
      }else expect([403,404]).toContain(response.status());
      await expect.soft(page.getByText('Tổng điểm của bạn',{exact:true})).toHaveCount(0);
    }else{
      await expect(page).toHaveURL(url=>url.pathname==='/student/profile');
    }
    expect(await snapshot(ses,[session.examSessionId])).toEqual(before);
  });
});
