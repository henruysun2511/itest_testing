import { chromium,type Browser,type BrowserContext,type Page } from '@playwright/test';
import path from 'node:path';
import { existsSync,readFileSync,writeFileSync,mkdirSync,appendFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { PerformanceExamFixture } from '../../helpers/performance/exam-fixture';
import { actorPage,launch,prepareJoin,measuredJoin,delay,waitMarker,percentile } from '../../helpers/performance/browser';
import { TakeExamPage } from '../../playwright/pages/student/take-exam.page';

type F={subjectId:string;embedding:number[];jpeg:string;camera?:string};
export function faceFixtures(count:number,browserIndices:number[]):F[]{
  const file=process.env.PERF_FACE_FIXTURES_FILE;if(!file)throw Error('BLOCKED: supply consented synthetic face fixtures via PERF_FACE_FIXTURES_FILE');
  const rows=JSON.parse(readFileSync(file,'utf8')) as F[];
  if(!Array.isArray(rows)||rows.length!==count||new Set(rows.map(x=>x.subjectId)).size!==count)throw Error('One independent synthetic face identity per actor required');
  const dir=path.dirname(path.resolve(file));
  for(const [i,x] of rows.entries()){
    x.jpeg=path.resolve(dir,x.jpeg);if(x.camera)x.camera=path.resolve(dir,x.camera);
    if(!x.subjectId||!Array.isArray(x.embedding)||!x.embedding.length||!x.embedding.every(Number.isFinite)||!existsSync(x.jpeg))throw Error('Invalid face fixture '+i);
    const b=readFileSync(x.jpeg);if(b.length<200000||b.length>400*1024||b[0]!==255||b[1]!==216)throw Error('Invalid 200–400 KB JPEG at row '+i);
    if(browserIndices.includes(i)&&(!x.camera||!existsSync(x.camera)||!x.camera.endsWith('.y4m')))throw Error('Browser actor requires matching liveness Y4M at row '+i);
  }
  return rows;
}
function execute(program:string,args:string[],env:NodeJS.ProcessEnv){
  return new Promise<number>(resolve=>{const p=spawn(program,args,{env,stdio:'inherit',windowsHide:true});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
}
export async function joinUi(id:string,out:string,base:string,model='A'){
  const face=id==='PT-PERF002-03',full=id==='PT-PERF002-04';
  const n=face?200:full?1000:500;
  const indices=Array.from({length:10},(_,i)=>Math.floor((i+.5)*n/10));
  const f=new PerformanceExamFixture();
  const browsers:Browser[]=[];const contexts:BrowserContext[]=[];
  let created=false;let job:Promise<number>|undefined;let metrics:Promise<number>|undefined;
  const stop=path.join(out,'.metrics-stop');
  try{
    await f.init();
    const data=await f.create(full?[500,500]:[n],{join:true,faces:face?faceFixtures(n,indices):undefined});created=true;
    const shared=face?null:await launch();if(shared)browsers.push(shared);
    const samples=await Promise.all(indices.map(async i=>{
      const a=data.actors[i],session=data.sessions.find(s=>s.id===a.sessionId)!;
      const browser=shared??await launch(a.cameraPath);if(!shared)browsers.push(browser);
      const {context,page}=await actorPage(browser,a);contexts.push(context);
      const ui=await prepareJoin(page,session,face);
      return {a,session,page,ui,i};
    }));
    const journal=path.join(out,'events.log');
    const env={...process.env,PERF_API_URL:base,PERF_CASE_ID:id,PERF_MODEL:model,PERF_BROWSER_INDICES:JSON.stringify(indices),PERF_DATA_FILE:f.manifest,PERF_RESULT_FILE:path.join(out,'k6-summary.json'),
      PERF_METRICS_FILE:path.join(out,'resource-metrics.jsonl'),PERF_METRICS_STOP_FILE:stop,PERF_METRICS_DURATION_SECONDS:'4200'};
    metrics=execute(process.execPath,['--import','tsx','scripts/performance/metrics.ts'],env);
    job=execute('k6',['run','--log-format','raw','--console-output',journal,'tests/performance/k6/load/join-workload.js'],env);
    const start=await Promise.race([waitMarker(journal,'PERF_START'),job.then(c=>{throw Error('Load ended before browser synchronization, code '+c);})]);
    const uiResults=await Promise.all(samples.map(async x=>{
      const target=start+Math.floor(x.i/n*(face?10000:120000));
      await delay(target-Date.now());
      try{
        const r=await measuredJoin(x.page,x.ui,x.session,face,40);
        const entry={studentId:x.a.studentId,sessionId:x.a.sessionId,scheduled:target,scheduleLagMs:r.start-target,...r,ok:true};
        if(full){
          const submitted:any={};
          const end=start+1200000+Math.floor(x.i/n*120000);
          let q=1;
          while(Date.now()<end-3000){
            const label=['A','B','C','D'][q%4];await x.ui.choose(q,label);q=q%40+1;
            await delay(Math.min(model==='A'?15000:10000,Math.max(0,end-3000-Date.now())));
          }
          await delay(end-Date.now());
          const t=Date.now(),res=await x.ui.submit(x.session.id);
          submitted.start=t;submitted.end=Date.now();submitted.ok=res.ok();submitted.answers=res.request().postDataJSON()?.answers;
          appendFileSync(path.join(out,'ui-submissions.jsonl'),JSON.stringify({studentId:x.a.studentId,sessionId:x.a.sessionId,...submitted})+'\n');
        }
        return entry;
      }catch(e){return {studentId:x.a.studentId,sessionId:x.a.sessionId,scheduled:target,ok:false,ms:null,error:e instanceof Error?e.message:'browser failure'};}
    }));
    const code=await job;
    const attempts=await f.db.examAttempt.findMany({where:{examSessionId:{in:data.sessions.map(s=>s.id)}},include:{result:true,studentAnswers:true}});
    const perSession=data.sessions.map(s=>({sessionId:s.id,actual:attempts.filter(a=>a.examSessionId===s.id).length,completed:attempts.filter(a=>a.examSessionId===s.id&&a.status==='COMPLETED'&&a.result).length}));
    const good=uiResults.filter(x=>x.ok&&typeof x.ms==='number').map(x=>x.ms!);
    const p95=percentile(good);
    const failures=[];
    if(code)failures.push('k6 nonzero exit');
    if(good.length!==indices.length||p95===null||p95>5000)failures.push('Missing/slow end-to-end exam display');
    if(uiResults.some(x=>x.ok&&('scheduleLagMs' in x)&&x.scheduleLagMs!>1000))failures.push('Browser join scheduled outside tolerance');
    if(attempts.length!==n)failures.push('Attempt count mismatch');
    if(full&&attempts.some(a=>a.status!=='COMPLETED'||!a.result||!a.studentAnswers.length))failures.push('Incomplete final submission');
    if(face){
      const count=await f.db.examRegistration.count({where:{examSessionId:data.sessions[0].id,faceVerificationResult:'PASSED'}});
      if(count!==n)failures.push('Face verification PASSED count mismatch');
    }
    writeFileSync(path.join(out,'join-ui.json'),JSON.stringify({caseId:id,model,totalActors:n,k6Actors:n-indices.length,browserActors:indices.length,p95Ms:p95,uiResults,perSession,failures,assessment:'REVIEW_REQUIRED',
      missingEvidence:full?['Correlate every accepted draft/submit to server metrics and final stored answers; browser uses actual FE 10s model, technical k6 uses selected A/B']:face?['Correlate AI server timing to each request; actual liveness recording required']:[]},null,2));
    return failures.length?1:full||face?2:0;
  }finally{
    // Never delete fixture while load is active.
    if(job)await job.catch(()=>2);
    writeFileSync(stop,'stop');if(metrics)await metrics.catch(()=>2);
    await Promise.allSettled(contexts.map(c=>c.close()));await Promise.allSettled(browsers.map(b=>b.close()));
    try{if(created)await f.cleanup();}finally{await f.disconnect();}
  }
}
