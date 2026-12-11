import path from 'node:path';
import {readFileSync,writeFileSync,mkdirSync,existsSync,rmSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {expect,type Page} from '@playwright/test';
import {PerformanceExamFixture} from '../../helpers/performance/exam-fixture';
import {launch,actorPage,percentile} from '../../helpers/performance/browser';
import {buildAccountsExcel,registrationWorkbook,workbook} from '../../helpers/browser/excel.helper';
import {AdminExamRegistrationPage} from '../../playwright/pages/admin/exam-registration.page';

type Kind='accounts'|'registrations'|'sessions';
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export function importSpec(kind:Kind,data:any,suffix=''){
 if(kind==='accounts'){
  const rows=Array.from({length:500},(_,i)=>({username:data.prefix+'bulk'+suffix+'-'+i,password:data.admin.password,code:data.prefix+'BSV'+suffix+'-'+i}));
  return {kind,route:'/accounts/bulk',body:{roleName:'STUDENT',accounts:rows},buffer:buildAccountsExcel(rows),rows};
 }
 if(kind==='registrations'){
  const rows=data.actors.slice(0,500).map((a:any,i:number)=>({studentCode:a.studentCode,fullName:'Synthetic '+i,dateOfBirth:'2004-02-01',candidateNumber:String(i+1).padStart(3,'0')}));
  return {kind,route:'/exam-registrations/'+data.sessions[0].id,body:rows,buffer:registrationWorkbook(rows.map((r:any)=>({...r,dateOfBirth:'01/02/2004'}))),rows};
 }
 const date=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
 const rows=Array.from({length:500},(_,i)=>({examSessionCode:data.prefix+'bulk'+suffix+'-'+i,date,room:'PERF-'+i,duration:90,examSetId:data.examSetId,isCameraRequired:false}));
 return {kind,route:'/exam-sessions/bulk',body:rows.map(r=>({...r,date:new Date(r.date).toISOString()})),buffer:workbook(['examSessionCode','date','room','duration'],rows.map(r=>[r.examSessionCode,r.date,r.room,String(r.duration)]),'Sessions'),rows};
}
export async function verifyImport(f:PerformanceExamFixture,spec:any){
 if(spec.kind==='accounts'){
  const rows=await f.db.account.findMany({where:{username:{in:spec.rows.map((r:any)=>r.username)}},include:{student:true,role:true}});
  const found=new Map(rows.map(r=>[r.username,r]));
  return spec.rows.filter((r:any)=>{const a=found.get(r.username);return !a||a.role.roleName!=='STUDENT'||a.student?.studentCode!==r.code;}).map((r:any)=>r.username);
 }
 if(spec.kind==='registrations'){
  const rows=await f.db.examRegistration.findMany({where:{examSessionId:spec.route.split('/').pop()}});
  const found=new Map(rows.map(r=>[r.studentCode,r]));
  return spec.rows.filter((r:any)=>{const a=found.get(r.studentCode);return !a||a.fullName!==r.fullName||a.candidateNumber!==r.candidateNumber||a.dateOfBirth?.toISOString().slice(0,10)!==r.dateOfBirth;}).map((r:any)=>r.studentCode);
 }
 const rows=await f.db.examSession.findMany({where:{examSessionCode:{in:spec.rows.map((r:any)=>r.examSessionCode)}}});
 const found=new Map(rows.map(r=>[r.examSessionCode,r]));
 return spec.rows.filter((r:any)=>{const a=found.get(r.examSessionCode);return !a||a.examSetId!==r.examSetId||a.room!==r.room||a.duration!==r.duration||a.isCameraRequired!==false||a.date.toISOString().slice(0,10)!==r.date;}).map((r:any)=>r.examSessionCode);
}
export async function prepareImport(page:Page,kind:Kind,data:any){
 if(kind==='accounts'){
  await page.goto('/admin/account');await page.getByRole('button',{name:'Thêm hàng loạt từ Excel'}).click();
  return page.getByRole('dialog',{name:/Thêm tài khoản hàng loạt/});
 }
 if(kind==='registrations'){
  await new AdminExamRegistrationPage(page).open(data.sessions[0].code,data.sessions[0].id);
  await page.getByRole('button',{name:'Đăng ký từ Excel',exact:true}).click();
  return page.getByRole('dialog',{name:/Đăng ký thí sinh hàng loạt/});
 }
 await page.goto('/admin/examSession');await page.getByRole('button',{name:'Nhập Excel'}).click();
 return page.getByRole('dialog',{name:/Nhập ca thi hàng loạt/});
}
export async function measureImport(page:Page,dialog:ReturnType<Page['getByRole']>,spec:any,data:any){
 const requests:any[]=[];
 await page.evaluate(()=>{
  const w=window as any;w.__perfImportProgress=false;
  const observe=()=>{if(document.querySelector('.ant-spin-spinning,.ant-btn-loading,[aria-busy="true"]'))w.__perfImportProgress=true;};
  new MutationObserver(observe).observe(document.body,{subtree:true,childList:true,attributes:true});observe();
 });
 const start=Date.now();
 await dialog.locator('input[type=file]').setInputFiles({name:spec.kind+'_500.xlsx',mimeType:mime,buffer:spec.buffer});
 let previewAt=0;
 if(spec.kind==='accounts'){
  await expect(dialog.getByRole('button',{name:/Xác nhận thêm.*500 tài khoản/})).toBeEnabled();
  previewAt=Date.now();
 }else if(spec.kind==='registrations'){
  await expect(dialog.getByText('Danh sách chờ đăng ký (500):')).toBeVisible();
  previewAt=Date.now();
 }else{
  await expect(dialog.getByText(/Tổng cộng 500 ca thi được tìm thấy/)).toBeVisible();
  previewAt=Date.now();
  // Actual FE requires each row's exam set selection. Do not bypass UI by injecting the JSON payload.
  for(let p=0;p<100;p++){
   const rows=dialog.locator('.ant-table-tbody tr[data-row-key]');
   await expect(rows).toHaveCount(5);
   for(let i=0;i<5;i++){
    await rows.nth(i).getByRole('combobox').click();
    await page.locator('.ant-select-dropdown:visible .ant-select-item-option',{hasText:data.examSetName}).first().click();
   }
   if(p<99)await dialog.locator('.ant-pagination-next').click();
  }
 }
 const button=spec.kind==='accounts'?dialog.getByRole('button',{name:/Xác nhận thêm.*500 tài khoản/}):
  spec.kind==='registrations'?dialog.getByRole('button',{name:'Xác nhận đăng ký',exact:true}):dialog.getByRole('button',{name:'Xác nhận tạo 500 ca thi',exact:true});
 const pending=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith(spec.route),{timeout:180000});
 const apiStart=Date.now();
 await button.click();
 const response=await pending,apiEnd=Date.now(),body=await response.json().catch(()=>null);
 const successText=spec.kind==='accounts'?/Đã thêm thành công 500 tài khoản/:spec.kind==='registrations'?/Đăng ký thành công!/:/Tạo ca thi hàng loạt thành công/;
 let finalVisible=false;try{await expect(page.getByText(successText).first()).toBeVisible({timeout:15000});finalVisible=true;}catch{}
 const end=Date.now(),progress=await page.evaluate(()=>(window as any).__perfImportProgress===true);
 return {start,end,ms:end-start,parsePreviewMs:previewAt-start,apiMs:apiEnd-apiStart,status:response.status(),ok:response.ok()&&body?.success===true,finalVisible,progressObserved:progress,payloadCount:spec.kind==='accounts'?response.request().postDataJSON()?.accounts?.length:response.request().postDataJSON()?.length};
}
function exec(cmd:string,args:string[],env:NodeJS.ProcessEnv){
 return new Promise<number>(resolve=>{const p=spawn(cmd,args,{env,stdio:'inherit',windowsHide:true});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
}
export async function importRun(out:string,base:string){
 const results:any[]=[];
 for(const kind of ['accounts','registrations','sessions'] as Kind[])for(const method of ['ui','api'])for(let repeat=1;repeat<=5;repeat++){
  const dest=path.join(out,kind+'-'+method+'-'+repeat);mkdirSync(dest,{recursive:true});
  const f=new PerformanceExamFixture();let created=false;
  let browser:Awaited<ReturnType<typeof launch>>|undefined;
  const specFile=path.join(f.dir,'import-spec.json');
  try{
   await f.init();const data=await f.create([kind==='registrations'?500:1],{join:true});created=true;
   if(kind==='registrations'){
    await f.db.examRegistration.deleteMany({where:{examSessionId:data.sessions[0].id}});
    await f.db.examSession.update({where:{examSessionId:data.sessions[0].id},data:{status:'NOT_STARTED',date:new Date(Date.now()+86400000)}});
   }
   const spec=importSpec(kind,data);
   let row:any;
   if(method==='ui'){
    browser=await launch();const {page}=await actorPage(browser,data.admin);
    const dialog=await prepareImport(page,kind,data);await expect(dialog).toBeVisible();
    row=await measureImport(page,dialog,spec,data);
   }else{
    writeFileSync(specFile,JSON.stringify({kind,route:spec.route,body:spec.body}),{mode:0o600,flag:'wx'});
    const code=await exec('k6',['run','--log-format','raw','--console-output',path.join(dest,'events.log'),'tests/performance/k6/load/import-workload.js'],
     {...process.env,PERF_API_URL:base,PERF_DATA_FILE:f.manifest,PERF_IMPORT_SPEC:specFile,PERF_RESULT_FILE:path.join(dest,'k6-summary.json')});
    const log=existsSync(path.join(dest,'events.log'))?readFileSync(path.join(dest,'events.log'),'utf8'):'';
    const event=log.split(/\r?\n/).find(l=>l.includes('PERF_EVENT '));
    const result=event?JSON.parse(event.slice(event.indexOf('PERF_EVENT ')+11)):null;
    row={exitCode:code,apiMs:result?result.end-result.start:null,ok:code===0&&result?.ok===true,status:result?.status??null};
   }
   const mismatches=await verifyImport(f,spec);
   const result={kind,method,repeat,...row,mismatches,verifiedRows:500-mismatches.length};
   results.push(result);writeFileSync(path.join(dest,'measurement.json'),JSON.stringify(result,null,2));
  }catch(e){results.push({kind,method,repeat,ok:false,error:e instanceof Error?e.message:'Import failed'});}
  finally{
   rmSync(specFile,{force:true});if(browser)await browser.close();
   try{if(created)await f.cleanup();}finally{await f.disconnect();}
  }
  if(existsSync(f.stateFile))throw Error('Fixture cleanup required');
 }
 const summary=Object.fromEntries(['accounts','registrations','sessions'].map(kind=>{
  const ui=results.filter(r=>r.kind===kind&&r.method==='ui'),api=results.filter(r=>r.kind===kind&&r.method==='api');
  return [kind,{uiRuns:ui.length,uiP95Ms:percentile(ui.filter(r=>Number.isFinite(r.ms)).map(r=>r.ms)),apiP95Ms:percentile(api.filter(r=>Number.isFinite(r.apiMs)).map(r=>r.apiMs)),uiFailures:ui.filter(r=>!r.ok||!r.finalVisible||!r.progressObserved||r.ms>60000||r.verifiedRows!==500||r.payloadCount!==500).length,apiFailures:api.filter(r=>!r.ok||r.verifiedRows!==500).length}];
 }));
 writeFileSync(path.join(out,'import-summary.json'),JSON.stringify({caseId:'PT-PERF001-05',summary,results,assessment:'REVIEW_REQUIRED',note:'API p95 30s is proposed; UI 60s includes file parse, all actual required row selections, confirmation and final visible result.'},null,2));
 return Object.values(summary).some(x=>x.uiFailures||x.apiFailures)?1:2;
}
