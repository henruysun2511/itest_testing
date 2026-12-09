import { test, expect } from '../../../playwright/fixtures/reg.fixture';
import { AdminExamRegistrationPage } from '../../../playwright/pages/admin/exam-registration.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { withStudents } from '../../integration/reg/reg.helper';

test('ST-REG004-03a - Cấp quyền toàn ca trên cả ba trang',async({page,ses})=>{
  test.setTimeout(150000);
  const set=await ses.set(1),session=await ses.session(set.examSetId,'CT-2026-06',{status:'NOT_STARTED'});
  await withStudents(ses,26,async students=>{
    const codes=students.map(st=>st.studentCode),blocked=codes[25];
    await ses.db.examRegistration.createMany({data:students.map((st,i)=>({examSessionId:session.examSessionId,studentCode:st.studentCode,fullName:'System REG '+i,candidateNumber:'C'+String(i).padStart(2,'0'),status:i===25?'BLOCKED':'REGISTERED',isAccessGranted:false}))});
    const read=()=>ses.db.examRegistration.findMany({where:{examSessionId:session.examSessionId},orderBy:{studentCode:'asc'}});
    const ui=new AdminExamRegistrationPage(page);
    let refreshedFirstPage: import('@playwright/test').Response;
    await test.step('Mở danh sách 26 thí sinh, tất cả chưa có quyền',async()=>{
      expect(await ses.db.examRegistration.count({where:{examSessionId:session.examSessionId,isAccessGranted:false}})).toBe(26);
      await loginInBrowser(page,SEED_ACCOUNTS.ADMIN,SEED_PASSWORD,'admin');
      const response=await ui.open(session.examSessionCode,session.examSessionId);
      expect((await response.json()).meta.total).toBe(26);
    });
    await test.step('Bật công tắc quyền truy cập toàn ca',async()=>{
      const firstPageRefresh=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/exam-registrations/'+session.examSessionId)
        && response.request().method()==='GET' && new URL(response.url()).searchParams.get('page')==='1');
      const response=await ui.grantAll(session.examSessionId);
      expect(response.ok()).toBe(true);expect((await response.json()).success).toBe(true);
      expect(response.request().postDataJSON()).toEqual({isAccessGranted:true});
      refreshedFirstPage=await firstPageRefresh;
      await expect(page.getByText('Đã mở quyền truy cập toàn ca thi',{exact:true})).toBeVisible();
    });
    await test.step('Đối chiếu đủ 26 thí sinh trên ba trang và PostgreSQL',async()=>{
      // Navigate to page 2, then page 1 to capture real refetched list after mutation.
      const seen:string[]=[];
      for(const pageNumber of [1,2,3]){
        const response=pageNumber===1 ? refreshedFirstPage : await ui.goPage(session.examSessionId,pageNumber);
        expect(response.ok()).toBe(true);
        const body=await response.json();expect(body.success).toBe(true);expect(body.meta.total).toBe(26);
        expect(body.data).toHaveLength(pageNumber===3?6:10);
        await expect(ui.dataRows()).toHaveCount(body.data.length);
        const renderedRows = await ui.dataRows().evaluateAll(rows => rows.map(row => ({
          text: row.textContent ?? '',
          isAccessGranted: row.querySelector('[role="switch"]')?.getAttribute('aria-checked') === 'true'
        })));
        for(const item of body.data){
          seen.push(item.studentCode);
          const allowed=item.studentCode!==blocked;
          expect.soft(item.isAccessGranted,'Quyền API '+item.studentCode).toBe(allowed);
          const rendered = renderedRows.find(row => row.text.includes(item.studentCode));
          expect.soft(rendered, 'Dòng UI '+item.studentCode).toBeDefined();
          expect.soft(rendered?.isAccessGranted, 'Quyền UI '+item.studentCode).toBe(allowed);
        }
      }
      expect(seen.sort()).toEqual([...codes].sort());
      const after=await read();expect(after).toHaveLength(26);
      expect(after.filter(r=>r.status==='REGISTERED'&&r.isAccessGranted)).toHaveLength(25);
      // Proposed rule in Sheet: retain BLOCKED access=false. Soft failure still fails the case.
      expect.soft(after.find(r=>r.studentCode===blocked)).toMatchObject({status:'BLOCKED',isAccessGranted:false});
    });
  });
});
