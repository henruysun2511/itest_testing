import { test, expect } from '../../../playwright/fixtures/res.fixture';
import { StudentResultPage } from '../../../playwright/pages/student/result.page';
import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { seedResult,snapshot,tenQuestionExam } from './res.system.helper';

test.use({timezoneId:'Asia/Ho_Chi_Minh'});
test('ST-RES005-01 - Tra cứu hai kết quả cá nhân theo ngày thi và điểm đạt được',async({page,ses})=>{
  test.setTimeout(90000);
  const set=await ses.set(1),exam=set.exams[0],dates=['2026-11-20T07:00:00+07:00','2026-11-22T07:00:00+07:00'];
  const sessions=[],results=[];
  for(let i=0;i<2;i++){
    const s=await ses.session(set.examSetId,'SES-RES-0'+(i+1),{status:'FINISHED',date:new Date(dates[i])});
    sessions.push(s);results.push((await seedResult(ses,s.examSessionId,exam.examId,0,7+i,'PUBLISHED',new Date(dates[i]))).r);
  }
  const other=await seedResult(ses,sessions[0].examSessionId,exam.examId,1,5);
  const ids=sessions.map(s=>s.examSessionId),before=await snapshot(ses,ids);
  const ui=new StudentResultPage(page);
  await test.step('Đăng nhập sinh viên, mở tab Kết quả thi',async()=>{
    await loginInBrowser(page,SEED_ACCOUNTS.STUDENT_1,SEED_PASSWORD,'student');
    const response=await ui.openHistory();expect(response.ok()).toBe(true);
    const body=await response.json();expect(body.success).toBe(true);
    const owned=body.data.filter((r:any)=>results.some(x=>x.resultId===r.resultId));
    expect(owned.map((r:any)=>r.resultId)).toEqual([results[1].resultId,results[0].resultId]);
    expect(body.data.some((r:any)=>r.resultId===other.r.resultId)).toBe(false);
    for(const [i,r] of results.entries()){
      const item=owned.find((v:any)=>v.resultId===r.resultId);
      expect(item).toMatchObject({examSessionCode:sessions[i].examSessionCode,status:'PUBLISHED',scoreDetail:{totalScore:7+i,maxScore:10}});
      expect.soft(new Date(item.date).toISOString()).toBe(new Date(dates[i]).toISOString());
    }
  });
  await test.step('Đối chiếu ngày, điểm, trạng thái và thứ tự trên giao diện',async()=>{
    for(const [i,r] of results.entries()){
      const row=ui.row(r.resultId);await expect(row).toBeVisible();
      const cells=row.getByRole('cell');
      await expect(cells.nth(0)).toHaveText(sessions[i].examSessionCode);
      await expect.soft(cells.nth(1)).toHaveText(i===0?'20/11/2026':'22/11/2026');
      await expect.soft(cells.nth(2)).toHaveText(String(7+i));
      await expect(cells.nth(3)).toHaveText('Đã công bố');
    }
    const rendered=await page.locator('.ant-table-tbody > tr[data-row-key]').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-row-key')));
    expect(rendered.filter(id=>results.some(r=>r.resultId===id))).toEqual([results[1].resultId,results[0].resultId]);
    await expect(ui.row(other.r.resultId)).toHaveCount(0);
    expect(await snapshot(ses,ids)).toEqual(before);
  });
});

test('ST-RES005-04b - Tải lại kết quả và mở tab mới vẫn đúng 8 điểm, 8/10, 80%',async({page,ses,context})=>{
  test.setTimeout(180000);
  const {set,exam,ids}=await tenQuestionExam(ses);
  const session=await ses.session(set.examSetId,'SES-RES-02',{status:'IN_PROGRESS',isCameraRequired:false,isLocked:false});
  await ses.register(session.examSessionId,1);
  const take=new TakeExamPage(page),ui=new StudentResultPage(page);
  const where={examSessionId:session.examSessionId,studentId:ses.students[1].studentId};
  await test.step('Chuẩn bị tiền điều kiện bằng bài thi thật 8/10 câu đúng',async()=>{
    await loginInBrowser(page,SEED_ACCOUNTS.STUDENT_2,SEED_PASSWORD,'student');
    await take.joinFromSchedule(session.examSessionCode,session.examSessionId);
    for(let n=1;n<=10;n++){
      const label=n<=8?'A':'B';await take.choose(n,label);expect(await take.isChosen(n,label)).toBe(true);
    }
    const pending=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/exam-attempts/'+session.examSessionId+'/submit'));
    await page.getByRole('button',{name:'NỘP BÀI THI',exact:true}).click();
    const dialog=page.getByRole('dialog').filter({hasText:'Xác nhận nộp bài?'});
    await dialog.getByRole('button',{name:/^(OK|Đồng ý|Xác nhận|Có|Nộp bài)$/i}).click();
    const response=await pending;expect(response.ok()).toBe(true);
    const body=await response.json();expect(body.success).toBe(true);expect(body.data).toMatchObject({totalScore:8,totalCorrect:8,totalQuestions:10,percent:80});
    await ui.assertScore(session.examSessionId);
  });
  const attempts=await ses.db.examAttempt.findMany({where,include:{result:true,studentAnswers:true}});
  expect(attempts).toHaveLength(1);expect(attempts[0].status).toBe('COMPLETED');
  expect(attempts[0].result).toMatchObject({status:'PUBLISHED',scoreDetail:{totalScore:8,totalCorrect:8,totalQuestions:10,percent:80}});
  expect(attempts[0].studentAnswers).toHaveLength(10);
  for(const [i,id] of ids.entries())expect(attempts[0].studentAnswers).toEqual(expect.arrayContaining([expect.objectContaining({questionId:id,answerText:i<8?'A':'B'})]));
  const read=()=>ses.db.examAttempt.findMany({where,include:{result:true,studentAnswers:true}});
  const before=await read();
  await test.step('Tải lại trang kết quả bằng F5',async()=>{
    await page.reload();await ui.assertScore(session.examSessionId);
  });
  await test.step('Mở cùng URL trong tab mới cùng browser context',async()=>{
    const other=await context.newPage();
    try{await other.goto(page.url());await new StudentResultPage(other).assertScore(session.examSessionId);}
    finally{await other.close();}
    expect(await read()).toEqual(before);
  });
});
