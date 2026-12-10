import { test, expect } from '../../playwright/fixtures/mon.fixture';
import { MonitorExamPage } from '../../playwright/pages/teacher/monitor-exam.page';
import { loginInBrowser } from '../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../helpers/database/seed.constants';
import { ok, AttFixture } from '../integration/att/att.helper';
import type { Page } from '@playwright/test';

const endpoint=(id:string)=>'/exam-sessions/'+id+'/events';
const listEndpoint=(id:string)=>'/exam-attempts/exam-sessions/'+id;
async function stats(page:Page, f:AttFixture, id:string){
  const rows=await f.db.examAttempt.findMany({where:{examSessionId:id}});
  const counts=[['Tổng số',rows.length],['Đang thi',rows.filter(x=>x.status==='IN_PROGRESS').length],['Có vi phạm',rows.filter(x=>x.warningCount>0).length],['Đã nộp',rows.filter(x=>x.status==='COMPLETED').length]] as const;
  for(const [label,count] of counts){
    const metric=page.locator('.ant-card').filter({has:page.getByText(label,{exact:true})});
    await expect(metric.getByRole('heading',{name:String(count),exact:true})).toBeVisible();
  }
  await expect(page.locator('[data-testid^="exam-attempt-"]')).toHaveCount(rows.length);
  for(const row of rows)await expect(page.getByTestId('exam-attempt-'+row.examAttemptId)).toHaveCount(1);
}
async function fixture(f:AttFixture, count:number){
  const set=await f.set([{codes:['101'],layout:[[1]]}]),exam=set.exams[0];
  const session=await f.session(set.examSetId,{duration:90}),id=session.examSessionId;
  const students=[...f.students,...(count>f.students.length?await f.extraStudents(count-f.students.length):[])].slice(0,count);
  const statuses=['IN_PROGRESS','IN_PROGRESS','IN_PROGRESS','IN_PROGRESS','IN_PROGRESS','PAUSE','PAUSE','DISCONNECTED','DISCONNECTED','COMPLETED','COMPLETED','TRANSFERRED'];
  const warnings=[0,0,2,3,5,0,2,1,3,0,6,2];
  const attempts=[];
  for(let i=0;i<count;i++){
    await f.register(id,students[i]);
    const a=await f.attempt(id,students[i],exam.examId,{status:statuses[i],warningCount:warnings[i],fraudLevel:warnings[i]>=5?'HIGH':warnings[i]>=3?'MEDIUM':warnings[i]>0?'LOW':null});
    attempts.push(a);
  }
  return {id,session,exam,students,attempts};
}
test('IT-MON001-04: reconnect SSE and reload actual API state after 30 seconds offline',async({page,context,att})=>{
  test.setTimeout(120000);
  const x=await fixture(att,2);
  await loginInBrowser(page,SEED_ACCOUNTS.TEACHER_1,SEED_PASSWORD,'teacher');
  const monitor=new MonitorExamPage(page);
  await monitor.open(x.id,x.session.examSessionCode);
  await stats(page,att,x.id);
  // Abort the current browser fetch and force all reconnect attempts offline.
  // No event payload or response is mocked: subsequent data comes from the live Backend.
  await context.setOffline(true);
  const start=Date.now();
  try{
    await expect(page.getByText('Trực tuyến',{exact:true})).toHaveCount(0,{timeout:15000});
    ok(await att.send('post','/exam-attempts/'+x.id+'/submit',x.students[0].username,{answers:[{questionId:x.exam.questionIds[0],answer:'A'}]}));
    ok(await att.send('post','/exam-attempts/'+x.attempts[1].examAttemptId+'/frauds',x.students[1].username,{fraudType:'WINDOW_BLUR'}));
    await new Promise(r=>setTimeout(r,Math.max(0,30000-(Date.now()-start))));
  }catch(error){await context.setOffline(false);throw error;}
  const opened=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith(endpoint(x.id))&&r.ok()&&(r.headers()['content-type']||'').includes('text/event-stream'),{timeout:30000});
  const list=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith(listEndpoint(x.id))&&r.ok(),{timeout:30000});
  const fraud=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/fraud-details')&&new URL(r.url()).searchParams.get('examSessionId')===x.id&&r.ok(),{timeout:30000});
  await context.setOffline(false);
  await Promise.all([opened,list,fraud]);
  await expect(page.getByText('Trực tuyến',{exact:true})).toBeVisible();
  expect(await att.db.examAttempt.count({where:{examSessionId:x.id,status:'COMPLETED'}})).toBe(1);
  expect(await att.db.examAttempt.count({where:{examSessionId:x.id,warningCount:{gt:0}}})).toBe(1);
  await stats(page,att,x.id);
});
test('IT-MON001-05: SSE HTTP 500 does not corrupt metrics and manual reload reconciles DB',async({page,att})=>{
  test.setTimeout(120000);
  const x=await fixture(att,12);
  await loginInBrowser(page,SEED_ACCOUNTS.TEACHER_1,SEED_PASSWORD,'teacher');
  let outages=0;
  await page.route('**/exam-sessions/'+x.id+'/events',async r=>{
    outages++;
    await r.fulfill({status:500,headers:{'Access-Control-Allow-Origin':new URL(page.url()).origin,'Content-Type':'application/json'},body:JSON.stringify({success:false,message:'Controlled SSE failure'})});
  });
  await page.goto('/teacher/examSession/monitorExam/'+x.id);
  await expect.poll(()=>outages).toBeGreaterThan(0);
  await expect(page.getByText('Trực tuyến',{exact:true})).toHaveCount(0);
  await stats(page,att,x.id);
  const before=await att.db.examAttempt.count({where:{examSessionId:x.id,warningCount:{gt:0}}});
  ok(await att.send('post','/exam-attempts/'+x.attempts[0].examAttemptId+'/frauds',x.students[0].username,{fraudType:'WINDOW_BLUR'}));
  await page.reload();
  await expect(page.getByText('Trực tuyến',{exact:true})).toHaveCount(0);
  expect(await att.db.examAttempt.count({where:{examSessionId:x.id,warningCount:{gt:0}}})).toBe(before+1);
  await stats(page,att,x.id);
});
