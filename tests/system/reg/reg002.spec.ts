import { test, expect } from '../../../playwright/fixtures/reg.fixture';
import { AdminExamRegistrationPage } from '../../../playwright/pages/admin/exam-registration.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-REG002-02a - Tìm họ tên NGUYỄN không phân biệt hoa thường',async({page,ses})=>{
  test.setTimeout(90000);
  const set=await ses.set(1),session=await ses.session(set.examSetId,'CT-2026-01',{status:'NOT_STARTED'});
  const names=['Nguyễn Văn An','Nguyễn Minh Bình','nguyễn Thị Chi','Trần Văn Dũng'];
  for(const [i,st] of ses.students.entries()){
    await ses.db.examRegistration.create({data:{examSessionId:session.examSessionId,studentCode:st.studentCode,fullName:names[i],candidateNumber:'C'+i,status:'REGISTERED',isAccessGranted:false}});
  }
  const read=()=>ses.db.examRegistration.findMany({where:{examSessionId:session.examSessionId},orderBy:{studentCode:'asc'}});
  const before=await read();
  const ui=new AdminExamRegistrationPage(page);
  await test.step('Mở danh sách bốn thí sinh',async()=>{
    await loginInBrowser(page,SEED_ACCOUNTS.ADMIN,SEED_PASSWORD,'admin');
    const response=await ui.open(session.examSessionCode,session.examSessionId);
    expect((await response.json()).meta.total).toBe(4);
    await expect(ui.dataRows()).toHaveCount(4);
  });
  await test.step('Tìm NGUYỄN và xác minh ba kết quả',async()=>{
    const res=await ui.search(session.examSessionId,'NGUYỄN');
    expect(res.ok()).toBe(true);
    const body=await res.json();expect(body.success).toBe(true);expect(body.meta.total).toBe(3);
    const expected=ses.students.slice(0,3).map(st=>st.studentCode).sort();
    expect(body.data.map((r:{studentCode:string})=>r.studentCode).sort()).toEqual(expected);
    await expect(ui.dataRows()).toHaveCount(3);
    for(const st of ses.students.slice(0,3))await expect(ui.row(st.studentCode)).toBeVisible();
    await expect(ui.row(ses.students[3].studentCode)).toHaveCount(0);
    expect(await read()).toEqual(before);
  });
});
