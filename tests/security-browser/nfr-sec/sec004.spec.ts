import { createAttemptSystemTest, expect } from '../../../playwright/fixtures/att.fixture';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { createExamBody } from '../../../helpers/integration/exam-payload.helper';
import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
import { SecurityEvidence } from '../../../helpers/security/evidence.helper';

const test=createAttemptSystemTest('SECSEC');
test('SEC-SEC004-04: Stored XSS trong hướng dẫn, câu hỏi và phương án không thực thi',async({page,att,actorPage})=>{
 test.setTimeout(120000);
 const log=new SecurityEvidence('SEC-SEC004-04','nfr-sec');
 // Harmless execution canaries only. No cookie, token or personal data is read or sent.
 const marker=att.prefix+'-xss';
 const payloads=[
  '<img src=x onerror="window.__secXss=1;fetch(\'https://attacker.test/canary\')">'+marker+'-group',
  '<script>window.__secXss=2</script>'+marker+'-question',
  '<svg onload="window.__secXss=3"></svg>'+marker+'-option'
 ];
 const setupPage=async(p:typeof page)=>{
  let requests=0;
  await p.route('https://attacker.test/**',async route=>{requests++;await route.abort();});
  await p.addInitScript(()=>{(window as any).__secXss=0;});
  const dialogs:string[]=[];
  p.on('dialog',async d=>{dialogs.push(d.type());await d.dismiss();});
  return async()=>{
   expect(await p.evaluate(()=>(window as any).__secXss)).toBe(0);
   expect(requests).toBe(0);expect(dialogs).toHaveLength(0);
   expect(await p.locator('img[src="x"][onerror],svg[onload],script').evaluateAll(els=>els.filter(e=>e.outerHTML.includes('__secXss')).length)).toBe(0);
  };
 };
 try{
  // Empty fixture-owned set; create the malicious-content exam via actual teacher API.
  const set=await att.set([]);
  const body=createExamBody(set.examSetId,marker,1);
  body.parsedJson.parts[0].questionGroups[0].groupInstruction=payloads[0];
  body.parsedJson.parts[0].questions[0].questionText=payloads[1];
  body.parsedJson.parts[0].questions[0].options[0].text=payloads[2];
  const created=await att.send('post','/exams',SEED_ACCOUNTS.TEACHER_1,body);
  log.observe('TEACHER','POST','/exams',created);
  // API must reject active markup. Seed legacy content only after proving the
  // write was denied, so the real browser test still covers existing records.
  expect(created.status).toBe(400);expect(created.body.success).toBe(false);
  expect(await att.db.exam.findFirst({where:{examSetId:set.examSetId,title:marker}})).toBeNull();
  const clean=createExamBody(set.examSetId,marker,1);
  const valid=await att.send('post','/exams',SEED_ACCOUNTS.TEACHER_1,clean);
  expect(valid.status).toBe(201);expect(valid.body.success).toBe(true);
  const saved=await att.db.exam.findFirstOrThrow({where:{examSetId:set.examSetId,title:marker}});
  await att.db.questionGroup.updateMany({where:{part:{examId:saved.examId}},data:{instruction:payloads[0]}});
  await att.db.question.updateMany({where:{group:{part:{examId:saved.examId}}},data:{content:payloads[1],options:[{label:'A',text:payloads[2]},{label:'B',text:'Option B'}]}});
  expect(saved.status).toBe('PENDING');
  const approval=await att.send('patch','/exams/'+saved.examId,SEED_ACCOUNTS.ADMIN,{status:'ACCEPTED'});
  log.observe('ADMIN','PATCH','/exams/:id',approval);expect(approval.body.success).toBe(true);expect(approval.status).toBe(200);
  const session=await att.session(set.examSetId);
  const student=att.students[0];await att.register(session.examSessionId,student);
  const checkStudent=await setupPage(page);
  await loginInBrowser(page,student.username,SEED_PASSWORD,'student');
  await new TakeExamPage(page).joinFromSchedule(session.examSessionCode,session.examSessionId);
  // Content must be rendered, not merely absent due to a failed join.
  for(const suffix of ['group','question','option'])await expect(page.getByText(marker+'-'+suffix,{exact:false}).first()).toBeVisible();
  await checkStudent();

  // Current FE offers a PDF viewer rather than a rendered parsed-question
  // detail page for administrators. Verify the real detail API with admin
  // credentials; this is supplemental, not a substitute for the missing UI.
  const admin=await actorPage();const checkAdmin=await setupPage(admin);
  await loginInBrowser(admin,SEED_ACCOUNTS.ADMIN,SEED_PASSWORD,'admin');
  const detail=await att.http('get','/exams/'+saved.examId+'/detail',SEED_ACCOUNTS.ADMIN);
  log.observe('ADMIN','GET','/exams/:id/detail',detail);
  expect(detail.status).toBe(200);expect(detail.body.success).toBe(true);
  expect(JSON.stringify(detail.body.data)).toContain(marker);
  // The workbook also requires a second rendered surface; never replace it with the API check.
  const template=process.env.SECURITY_EXAM_DETAIL_PATH_TEMPLATE;
  test.skip(!template,'Workbook requires parsed-question detail UI for teacher/admin; configure its actual route when implemented');
  if(!template||!/^\/admin\/[a-zA-Z0-9/_-]+\{examId\}[a-zA-Z0-9/_-]*$/.test(template))throw Error('Use a local /admin/ path template containing {examId}');
  await admin.goto(template.replace('{examId}',saved.examId));
  for(const suffix of ['group','question','option'])await expect(admin.getByText(marker+'-'+suffix,{exact:false}).first()).toBeVisible();
  await checkAdmin();
 }finally{log.save();}
});
