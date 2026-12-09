import { test, expect } from '../../../playwright/fixtures/reg.fixture';
import { AdminExamRegistrationPage } from '../../../playwright/pages/admin/exam-registration.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { registrationWorkbook } from '../../../helpers/browser/registration-excel.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-REG001-02a - Xem trước và lưu ba thí sinh từ Excel hợp lệ',async({page,ses})=>{
  test.setTimeout(120000);
  const set=await ses.set(1),session=await ses.session(set.examSetId,'CT-2026-01',{status:'NOT_STARTED',date:new Date(Date.now()+86400000)});
  const data=ses.students.slice(0,3).map((st,i)=>({studentCode:st.studentCode,fullName:['Nguyễn Văn An','Trần Minh Bình','Lê Thị Chi'][i],dateOfBirth:'0'+(i+1)+'/02/2004',candidateNumber:'00'+(i+1)}));
  const ui=new AdminExamRegistrationPage(page);
  await test.step('Mở chức năng đăng ký từ Excel qua giao diện quản trị',async()=>{
    expect(await ses.db.examRegistration.count({where:{examSessionId:session.examSessionId}})).toBe(0);
    await loginInBrowser(page,SEED_ACCOUNTS.ADMIN,SEED_PASSWORD,'admin');
    await ui.open(session.examSessionCode,session.examSessionId);
  });
  await test.step('Tải tệp XLSX thật và kiểm tra ba dòng xem trước',async()=>{
    const buffer=registrationWorkbook(data);
    await test.info().attach('ds_hop_le.xlsx',{body:buffer,contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    const dialog=await ui.preview(buffer);
    await expect(dialog.getByText('Danh sách chờ đăng ký (3):')).toBeVisible();
    await expect(dialog.getByText('Hợp lệ',{exact:true})).toHaveCount(3);
    for(const [i,row] of data.entries()){
      const preview=dialog.getByRole('row').filter({has:dialog.getByText(row.studentCode,{exact:true})});
      await expect(preview).toHaveCount(1);
      for(const value of [row.fullName,'2004-02-0'+(i+1),row.candidateNumber,'Hợp lệ'])await expect(preview).toContainText(value);
    }
    expect(await ses.db.examRegistration.count({where:{examSessionId:session.examSessionId}})).toBe(0);
  });
  await test.step('Xác nhận đăng ký và đối chiếu dữ liệu thật',async()=>{
    const res=await ui.save(session.examSessionId);
    expect(res.ok()).toBe(true);
    expect((await res.json()).success).toBe(true);
    expect(res.request().postDataJSON()).toEqual(data.map((r,i)=>({...r,dateOfBirth:'2004-02-0'+(i+1)})));
    await expect(page.getByText('Đăng ký thành công!',{exact:true})).toBeVisible();
    await expect(page.getByRole('dialog',{name:/Đăng ký thí sinh hàng loạt/})).toHaveCount(0);
    const rows=await ses.db.examRegistration.findMany({where:{examSessionId:session.examSessionId}});
    expect(rows).toHaveLength(3);
    for(const [i,row] of data.entries()){
      const saved=rows.find(r=>r.studentCode===row.studentCode);
      expect(saved).toMatchObject({fullName:row.fullName,candidateNumber:row.candidateNumber,status:'REGISTERED'});
      expect(saved?.dateOfBirth?.toISOString().slice(0,10)).toBe('2004-02-0'+(i+1));
      await expect(ui.row(row.studentCode)).toContainText(row.fullName);
    }
  });
});
