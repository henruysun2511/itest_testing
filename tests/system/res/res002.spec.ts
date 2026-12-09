import { test, expect } from '../../../playwright/fixtures/res.fixture';
import { AdminResultGradingPage } from '../../../playwright/pages/admin/result-grading.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { seedResult } from './res.system.helper';

test('ST-RES002-01 - Phân công hai giảng viên phúc khảo ba bài',async({page,ses})=>{
  test.setTimeout(120000);
  const set=await ses.set(1),exam=set.exams[0],session=await ses.session(set.examSetId,'SES-RES-01',{status:'FINISHED'});
  await ses.db.exam.update({where:{examId:exam.examId},data:{hasEssay:true}});
  const ids:string[]=[];
  for(let i=0;i<3;i++)ids.push((await seedResult(ses,session.examSessionId,exam.examId,i,6,'NOT_GRADED')).r.resultId);
  const teachers=await ses.db.teacher.findMany({where:{teacherId:{in:[ses.teacher,ses.otherTeacher]}},select:{teacherId:true,teacherCode:true}});
  expect(teachers).toHaveLength(2);
  const rows=()=>ses.db.resultGrading.findMany({where:{resultId:{in:ids}}});
  const ui=new AdminResultGradingPage(page);
  await test.step('Quản trị viên mở chức năng phân công',async()=>{
    expect(await rows()).toHaveLength(0);
    await loginInBrowser(page,SEED_ACCOUNTS.ADMIN,SEED_PASSWORD,'admin');
    await ui.open();
  });
  await test.step('Chọn ca, hai giảng viên và vai trò REVIEWER',async()=>{
    const response=await ui.assign(session.examSessionCode,teachers.map(t=>t.teacherCode));
    expect(response.ok()).toBe(true);
    const body=await response.json();expect(body.success).toBe(true);expect(body.data.count).toBe(6);
    expect(response.request().postDataJSON()).toMatchObject({examSessionCode:session.examSessionCode,role:'REVIEWER',teacherIds:expect.arrayContaining([ses.teacher,ses.otherTeacher])});
    expect(response.request().postDataJSON().teacherIds).toHaveLength(2);
    await expect.soft(page.getByText('Phân công người chấm thành công',{exact:true})).toBeVisible({timeout:5000});
  });
  await test.step('Kiểm tra sáu công việc trên UI, API và PostgreSQL',async()=>{
    const response=await ui.searchSession(session.examSessionCode);
    expect(response.ok()).toBe(true);
    const body=await response.json();expect(body.success).toBe(true);expect(body.meta.total).toBe(6);
    expect(body.data).toHaveLength(6);
    const saved=await rows();expect(saved).toHaveLength(6);
    for(const resultId of ids)for(const teacherId of [ses.teacher,ses.otherTeacher]){
      expect(saved.filter(r=>r.resultId===resultId&&r.teacherId===teacherId)).toEqual([expect.objectContaining({role:'REVIEWER',status:'ASSIGNED'})]);
    }
    expect(body.data.map((r:any)=>r.resultGradingId).sort()).toEqual(saved.map(r=>r.resultGradingId).sort());
    await expect(ui.rows()).toHaveCount(6);
    for(const row of await ui.rows().all()){
      await expect(row).toContainText(session.examSessionCode);
      await expect.soft(row).toContainText('Đã phân công');
    }
  });
});
