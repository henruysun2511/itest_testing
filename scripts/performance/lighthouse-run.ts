import path from 'node:path';
import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync,rmSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {chromium} from '@playwright/test';
import {PerformanceExamFixture} from '../../helpers/performance/exam-fixture';
import {frontend,apiLogin,api,delay,median} from '../../helpers/performance/browser';

type PageSpec={key:string;route:(d:any)=>string;role?:'ADMIN'|'STUDENT'|'TEACHER';markers:string[];size:number;camera?:boolean;heartbeat?:boolean};
function run(program:string,args:string[],env:NodeJS.ProcessEnv,cwd:string){
 return new Promise<number>(resolve=>{const p=spawn(program,args,{env,cwd,stdio:'inherit',windowsHide:true});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
}
function reports(dir:string):any[]{
 if(!existsSync(dir))return [];
 const result:any[]=[];
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,entry.name);
  if(entry.isDirectory())result.push(...reports(p));
  else if(entry.name.endsWith('.json')){
   try{const r=JSON.parse(readFileSync(p,'utf8'));if(r.lighthouseVersion&&r.audits&&r.categories?.performance)result.push(r);}catch{}
  }
 }
 return result;
}
function specs(id:string):PageSpec[]{
 if(id==='PT-PERF001-07')return [
  {key:'login',route:()=>'/auth/login',markers:['Đăng nhập'],size:1},
  // Current /admin/overview is a profile, not the statistics page specified by the workbook.
  {key:'admin-overview',route:()=>'/admin/overview',role:'ADMIN',markers:['Tổng số','Ca thi','Kết quả'],size:1}
 ];
 if(id==='PT-PERF002-07')return [
  {key:'student',route:()=>'/student',role:'STUDENT',markers:['Lịch thi của tôi'],size:1},
  {key:'verify-face',route:d=>'/student/examSession/verifyFace/'+d.sessions[0].id,role:'STUDENT',markers:['Xác minh danh tính'],size:1,camera:true},
  {key:'take-exam',route:d=>'/student/examSession/takeExam/'+d.sessions[0].id+'?examId='+d.examId+'&examAttemptId='+d.actors[0].attemptId,role:'STUDENT',markers:['Thời gian còn lại','Câu 40'],size:1}
 ];
 return [{key:'monitor',route:d=>'/teacher/examSession/monitorExam/'+d.sessions[0].id,role:'TEACHER',markers:['Ca thi:','Trực tuyến','Tổng số','Tất cả thí sinh trực tuyến'],size:100,heartbeat:true}];
}
function cameraFixture(){
 const p=process.env.PERF_LH_FACE_FIXTURE_FILE;
 if(!p)throw Error('BLOCKED: PERF_LH_FACE_FIXTURE_FILE must contain one authorized synthetic face record with Y4M video');
 const x=JSON.parse(readFileSync(p,'utf8'));const dir=path.dirname(path.resolve(p));
 if(!x.subjectId||!Array.isArray(x.embedding)||!x.embedding.length||!x.embedding.every(Number.isFinite)||!x.jpeg||!x.camera)throw Error('Invalid face fixture');
 x.jpeg=path.resolve(dir,x.jpeg);x.camera=path.resolve(dir,x.camera);
 if(!existsSync(x.jpeg)||!existsSync(x.camera)||!x.camera.endsWith('.y4m'))throw Error('Missing face media');
 return x;
}
export async function lighthouseRun(id:string,out:string,apiBase:string){
 const npm=process.env.npm_execpath;
 if(!npm||!existsSync(npm))throw Error('Run through npm run test:performance (npm_execpath required)');
 const config=path.resolve('config/lighthouse/performance.cjs'),origin=frontend();
 const rows:any[]=[];
 let errors=0;
 for(const spec of specs(id))for(let repeat=1;repeat<=3;repeat++){
  const dest=path.join(out,spec.key+'-'+repeat);mkdirSync(dest,{recursive:true});
  const f=new PerformanceExamFixture();let created=false,stopping=false,hbJob:Promise<void>|undefined;
  const privateSpec=path.join(f.dir,'lh-spec.json');
  let heartbeatOk=0,heartbeatFailed=0;
  try{
   await f.init();
   const face=spec.camera?cameraFixture():null;
   const data=await f.create([spec.size],{join:spec.camera||spec.key==='student',faces:face?[face]:undefined});created=true;
   const person=spec.role==='ADMIN'?data.admin:spec.role==='TEACHER'?data.teacher:spec.role==='STUDENT'?data.actors[0]:null;
   if(spec.heartbeat){
    const tokens:string[]=[];for(let i=0;i<data.actors.length;i+=20)tokens.push(...await Promise.all(data.actors.slice(i,i+20).map(a=>apiLogin(apiBase,a))));
    hbJob=(async()=>{
     while(!stopping){
      const begin=Date.now();
      await Promise.all(data.actors.map(async(a,i)=>{try{const r=await api(apiBase,tokens[i],'/exam-attempts/'+a.attemptId+'/heartbeat');if(r.ok)heartbeatOk++;else heartbeatFailed++;}catch{heartbeatFailed++;}}));
      await delay(5000-(Date.now()-begin));
     }
    })();
    await delay(1000);
   }
   const url=origin+spec.route(data);
   const output=path.join(dest,'lhci-reports');
   const preflight=path.join(dest,'page-preflight.json');
   writeFileSync(privateSpec,JSON.stringify({url,person,markers:spec.markers,camera:face?.camera,output,preflight}),{mode:0o600,flag:'wx'});
   const chrome=process.env.CHROME_PATH||chromium.executablePath();
   if(!existsSync(chrome))throw Error('Install Chromium or set CHROME_PATH');
   const code=await run(process.execPath,[npm,'exec','--yes','--package=@lhci/cli@0.15.1','--','lhci','autorun','--config='+config],
    {...process.env,CHROME_PATH:chrome,PERF_LH_SPEC:privateSpec},dest);
   const pre=existsSync(preflight)?JSON.parse(readFileSync(preflight,'utf8')):null;
   const candidates=reports(output);
   const audit=candidates[0];
   const observed=audit?.finalDisplayedUrl??audit?.finalUrl;
   const same=observed&&new URL(observed).pathname===new URL(url).pathname&&[...new URL(url).searchParams].every(([k,v])=>new URL(observed).searchParams.get(k)===v);
   const valid=code===0&&candidates.length===1&&pre?.markerOk&&pre?.urlOk&&same&&!audit.runtimeError;
   const result={page:spec.key,repeat,valid,exitCode:code,lighthouseVersion:audit?.lighthouseVersion??null,chromeUserAgent:audit?.environment?.hostUserAgent??null,config:audit?.configSettings??null,
    score:audit?.categories?.performance?.score===undefined?null:100*audit.categories.performance.score,
    lcp:audit?.audits?.['largest-contentful-paint']?.numericValue??null,tbt:audit?.audits?.['total-blocking-time']?.numericValue??null,
    cls:audit?.audits?.['cumulative-layout-shift']?.numericValue??null,preflight:pre,heartbeatOk,heartbeatFailed};
   rows.push(result);writeFileSync(path.join(dest,'measurement.json'),JSON.stringify(result,null,2));
   if(!valid||heartbeatFailed)errors++;
  }catch(e){errors++;rows.push({page:spec.key,repeat,valid:false,error:e instanceof Error?e.message:'Lighthouse failed'});}
  finally{
   stopping=true;if(hbJob)await hbJob.catch(()=>{});
   rmSync(privateSpec,{force:true});
   try{if(created)await f.cleanup();}finally{await f.disconnect();}
  }
  if(existsSync(f.stateFile))throw Error('Fixture cleanup required');
 }
 const pages=specs(id).map(spec=>{
  const r=rows.filter(x=>x.page===spec.key&&x.valid);
  const calc=(key:string)=>median(r.map(x=>x[key]).filter(Number.isFinite));
  const score=calc('score'),lcp=calc('lcp'),tbt=calc('tbt'),cls=calc('cls');
  return {page:spec.key,validRuns:r.length,median:{score,lcp,tbt,cls},proposedTargetsMet:r.length===3&&score!==null&&score>=80&&lcp!==null&&lcp<=2500&&tbt!==null&&tbt<=200&&cls!==null&&cls<=0.1};
 });
 writeFileSync(path.join(out,'lighthouse-summary.json'),JSON.stringify({caseId:id,pages,runs:rows,assessment:'REVIEW_REQUIRED',note:'Three independent LHCI autorun invocations per page with fresh fixtures. Thresholds are proposed, not automatic SRS pass. Protected page content must be verified.'},null,2));
 return errors?1:2;
}
