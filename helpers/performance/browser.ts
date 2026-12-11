import { chromium,expect,type Browser,type Page } from '@playwright/test';
import { loginInBrowser } from '../browser/login.helper';
import { TakeExamPage } from '../../playwright/pages/student/take-exam.page';
import { MonitorExamPage } from '../../playwright/pages/teacher/monitor-exam.page';
import { readFileSync,existsSync } from 'node:fs';
import path from 'node:path';

export type Person={username:string;password:string;accountId:string;studentId?:string;teacherId?:string;role:string;studentCode?:string;sessionId?:string;attemptId?:string|null;cameraPath?:string;facePath?:string};
export type Session={id:string;code:string};
export const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,Math.max(0,ms)));
export const percentile=(values:number[],p=.95)=>values.length?[...values].sort((a,b)=>a-b)[Math.ceil(values.length*p)-1]:null;
export const median=(v:number[])=>{const a=[...v].sort((x,y)=>x-y);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;};
export function frontend(){
  const u=new URL(process.env.FRONTEND_URL||'http://localhost:3001');
  if(!['http:','https:'].includes(u.protocol)||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash||!['/',''].includes(u.pathname))
    throw Error('Use dedicated local FE or a local tunnel; FRONTEND_URL must be the test frontend origin');
  return u.origin;
}
export async function launch(camera?:string){
  const args:string[]=[];
  if(camera){
    if(!existsSync(camera)||!camera.toLowerCase().endsWith('.y4m'))throw Error('Real consented/synthetic Y4M test recording required');
    args.push('--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+path.resolve(camera));
  }
  return chromium.launch({headless:process.env.PERF_HEADED!=='YES',args});
}
export async function actorPage(browser:Browser,person:Person){
  const context=await browser.newContext({baseURL:frontend(),timezoneId:'Asia/Ho_Chi_Minh',permissions:person.cameraPath?['camera','microphone']:[],viewport:{width:1440,height:900}});
  await context.addInitScript('globalThis.__name=globalThis.__name||(f=>f)'); // tsx/esbuild keepNames emits __name() inside page.evaluate callbacks
  const page=await context.newPage();page.setDefaultTimeout(30000);
  await loginInBrowser(page,person.username,person.password,person.role.toLowerCase() as 'admin'|'teacher'|'student');
  return {context,page};
}
export async function apiLogin(base:string,p:Person){
  const r=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:p.username,password:p.password}),redirect:'manual',signal:AbortSignal.timeout(30000)});
  const b:any=await r.json();if(r.status!==200||b.success!==true||!b.data?.accessToken)throw Error('Test actor login failed');
  const t:string=b.data.accessToken,claims=JSON.parse(Buffer.from(t.split('.')[1],'base64url').toString());
  if(claims.sub!==p.accountId||claims.roleName!==p.role||(p.studentId&&claims.numberCode!==p.studentId)||claims.exp*1000<=Date.now())throw Error('Test actor token identity mismatch');
  return t;
}
export async function api(base:string,token:string,route:string,method='POST',body?:unknown,timeout=30000){
  const start=Date.now();
  const r=await fetch(base+route,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(timeout)});
  const raw=await r.text();let b:any;try{b=JSON.parse(raw);}catch{b=null;}
  const end=Date.now();return {status:r.status,ok:r.ok&&b?.success===true,start,end,data:b?.data,message:b?.message};
}
export async function enterPrepared(page:Page,actor:Person,session:Session,examId:string){
  if(!actor.attemptId)throw Error('Attempt fixture missing');
  await page.goto('/student/examSession/takeExam/'+session.id+'?examId='+examId+'&examAttemptId='+actor.attemptId);
  await expect(page.getByText('Thời gian còn lại',{exact:true})).toBeVisible();
  await expect(page.getByText(/Lựa chọn A câu \d+$/).first()).toBeVisible();
  const ui=new TakeExamPage(page);await ui.acceptFullscreen();
  return ui;
}
export async function prepareJoin(page:Page,session:Session,camera:boolean){
  const ui=new TakeExamPage(page);await ui.openSchedule();
  expect((await ui.search(session.code)).ok()).toBe(true);
  const card=ui.card(session.code);
  await expect(card.getByRole('button',{name:/Vào thi ngay/})).toBeEnabled();
  if(camera){
    await card.getByRole('button',{name:/Vào thi ngay/}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/student/examSession/verifyFace/'+session.id);
    await expect(page.getByRole('button',{name:'XÁC NHẬN & VÀO THI',exact:true})).toBeEnabled({timeout:90000});
  }
  return ui;
}
export async function measuredJoin(page:Page,ui:TakeExamPage,session:Session,camera:boolean,questions=40){
  const start=Date.now();
  const pending=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/exam-sessions/'+session.id+'/join'),{timeout:120000});
  if(camera)await page.getByRole('button',{name:'XÁC NHẬN & VÀO THI',exact:true}).click();
  else await ui.card(session.code).getByRole('button',{name:/Vào thi ngay/}).click();
  const response=await pending;
  expect(response.ok()).toBe(true);const b=await response.json();expect(b.success).toBe(true);
  await expect(page).toHaveURL(url=>url.pathname==='/student/examSession/takeExam/'+session.id);
  await expect(page.getByText('Thời gian còn lại',{exact:true})).toBeVisible({timeout:120000});
  await expect(page.getByText(/Lựa chọn A câu \d+$/)).toHaveCount(questions,{timeout:120000});
  const shown=Date.now();
  await ui.acceptFullscreen();
  return {start,end:shown,ms:shown-start,httpMs:response.request().timing().responseEnd,attemptId:b.data.examAttemptId,examId:b.data.randomExamId};
}
export async function openMonitor(page:Page,session:Session){
  const monitor=new MonitorExamPage(page);await monitor.open(session.id,session.code);return monitor;
}
export async function waitMarker(file:string,marker:string,timeout=20*60000):Promise<number>{
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline){
    if(existsSync(file)){
      const m=readFileSync(file,'utf8').match(new RegExp(marker+' (\\d+)'));
      if(m)return Number(m[1]);
    }
    await delay(200);
  }
  throw Error('Workload synchronization marker absent: '+marker);
}
