import { test, expect } from '../../../playwright/fixtures/res.fixture';
import { AdminResultPage } from '../../../playwright/pages/admin/result.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { seedResult,snapshot } from './res.system.helper';

test('ST-RES004-02d - Kết hợp mã sinh viên, ca thi, khoảng điểm và không có kết quả',async({page,ses})=>{
  test.setTimeout(120000);
  const set=await ses.set(1),exam=set.exams[0];
  const sessions=[];
  for(let i=1;i<=3;i++)sessions.push(await ses.session(set.examSetId,'SES-RES-0'+i,{status:'FINISHED'}));
  // 12 owned results; unrelated existing seed data are never deleted.
  const scores=[[4,5,8,9],[6,7,8,9],[5,6,7,8]],expected:string[]=[];
  // Use actual seed identifiers, retain a shared prefix (26A404 on official dataset).
  const codes=ses.students.map(s=>s.studentCode);
  let prefix=codes[0];while(prefix&&!codes.every(c=>c.startsWith(prefix)))prefix=prefix.slice(0,-1);
  expect(prefix.length,'Seed students must have a common student code prefix').toBeGreaterThan(0);
  for(const [j,s] of sessions.entries())for(let i=0;i<4;i++){
    const {r}=await seedResult(ses,s.examSessionId,exam.examId,i,scores[j][i]);
    if(j===0&&scores[j][i]>=5&&scores[j][i]<=8)expected.push(r.resultId);
  }
  const ids=sessions.map(s=>s.examSessionId),before=await snapshot(ses,ids);expect(before).toHaveLength(12);
  const ui=new AdminResultPage(page);
  await test.step('Mở danh sách và đối chiếu tổng số bản ghi',async()=>{
    await loginInBrowser(page,SEED_ACCOUNTS.ADMIN,SEED_PASSWORD,'admin');
    const res=await ui.open();expect(res.ok()).toBe(true);
    const body=await res.json();expect(body.success).toBe(true);expect(body.meta.total).toBe(await ses.db.result.count());expect(body.data).toHaveLength(10);
  });
  await test.step('Kết hợp ba bộ lọc và kiểm tra đúng hai biên 5–8',async()=>{
    const response=await ui.filter(prefix,sessions[0].examSessionId,sessions[0].examSessionCode);
    expect(response.ok()).toBe(true);const body=await response.json();expect(body.success).toBe(true);
    expect(body.meta.total).toBe(2);expect(body.data.map((r:any)=>r.resultId).sort()).toEqual(expected.sort());
    expect(body.data.map((r:any)=>r.totalScore).sort()).toEqual([5,8]);
    await expect(ui.rows()).toHaveCount(2);
    for(const item of body.data){
      const row=ui.row(item.resultId);await expect(row).toBeVisible();
      await expect(row.getByRole('cell').nth(0)).toHaveText(sessions[0].examSessionCode);
      await expect(row.getByRole('cell').nth(1)).toHaveText(item.studentCode);
      await expect(row.getByRole('cell').nth(3)).toHaveText(String(item.totalScore));
    }
  });
  await test.step('Xóa bộ lọc, tìm KHONGCO và kiểm tra không có dữ liệu',async()=>{
    const response=await ui.clearAndSearchNone('KHONGCO');
    expect(response.ok()).toBe(true);const body=await response.json();expect(body.success).toBe(true);
    expect(body.data).toEqual([]);expect(body.meta.total).toBe(0);
    await expect(ui.rows()).toHaveCount(0);await expect(page.locator('.ant-table-placeholder')).toBeVisible();
    expect(await snapshot(ses,ids)).toEqual(before);
  });
});
