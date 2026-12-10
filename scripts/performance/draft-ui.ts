import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { PerformanceExamFixture } from '../../helpers/performance/exam-fixture';
import { launch,actorPage,enterPrepared,waitMarker,delay,percentile } from '../../helpers/performance/browser';
import type { Request } from '@playwright/test';

export async function draftUi(out:string,base:string){
 const f=new PerformanceExamFixture();let created=false;let load:Promise<number>|undefined;
 const browser=await launch();
 try{
  await f.init();const data=await f.create([201],{essay:true,mixed:true});created=true;
  const actor=data.actors[200],{page}=await actorPage(browser,actor);
  const ui=await enterPrepared(page,actor,data.sessions[0],data.examId);
  const draftRequests:any[]=[];
  const draftStarts=new WeakMap<Request,number>();
  page.on('request',request=>{
   if(request.method()==='POST'&&new URL(request.url()).pathname.endsWith('/exam-attempts/draft'))draftStarts.set(request,Date.now());
  });
  page.on('response',async r=>{if(r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/exam-attempts/draft')){
   const at=Date.now(),body=r.request().postDataJSON();
   let ok=false;try{ok=r.ok()&&(await r.json()).success===true;}catch{}
   draftRequests.push({sentAt:draftStarts.get(r.request())??null,respondedAt:at,ok,changes:body?.changes});
  }});
  await page.locator('[data-draft-save-status]').evaluate(element=>{
    const w=window as any;w.__perfSaveEvents=[];w.__perfAnswerEdits=[];
    document.addEventListener('input',event=>{
      const target=event.target;
      if(target instanceof HTMLTextAreaElement||target instanceof HTMLInputElement&&['checkbox','radio'].includes(target.type)){
        w.__perfAnswerEdits.push(performance.now());
      }
    },true);
    let previous=element.getAttribute('data-draft-save-status');
    new MutationObserver(()=>{
      const now=element.getAttribute('data-draft-save-status')??'';
      if(now===previous)return;
      previous=now;
      if(now==='saving'||now==='saved')w.__perfSaveEvents.push({at:performance.now(),value:(element.textContent??'').trim()});
    }).observe(element,{attributes:true,attributeFilter:['data-draft-save-status']});
  });
  const journal=path.join(out,'events.log');
  const env={...process.env,PERF_API_URL:base,PERF_CASE_ID:'PT-PERF003-04',PERF_KIND:'ui-draft',PERF_MODEL:'B',PERF_SECONDS:'300',PERF_DATA_FILE:f.manifest,PERF_RESULT_FILE:path.join(out,'k6-summary.json'),
   PERF_SERVER_TIMING_HEADER:process.env.PERF_SERVER_TIMING_HEADER??'X-Exam-Processing-Ms'};
  load=new Promise<number>(resolve=>{const p=spawn('k6',['run','--log-format','raw','--console-output',journal,'tests/performance/k6/load/exam-workload.js'],{env,stdio:'inherit'});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
  const start=await Promise.race([waitMarker(journal,'PERF_START'),load.then(c=>{throw Error('Background load ended early '+c);})]);
  await delay(start+65000-Date.now());
  const rows:any[]=[];
  for(let i=0;i<20;i++){
    await page.getByRole('tab',{name:i%4===3?/TỰ LUẬN/:/PHẦN 1/}).click();
    const editIndex=await page.evaluate(()=>(window as any).__perfAnswerEdits.length);
    const wall=Date.now();
    if(i%4===3){
      await page.locator('textarea').first().fill('Synthetic answer '+i);
    }else{
      if(i%4===2){
       await page.getByRole('checkbox',{name:i===2?/Lựa chọn A câu 2$/:/Lựa chọn B câu 2$/}).click();
      }else{
       await ui.choose(1,i%4===0?'A':'B');
      }
    }
    // Record post-action status transition; a stale label from earlier interaction is not evidence.
    await delay(1050);
    const {edits,events}=await page.evaluate((index:number)=>{
      const w=window as any;
      const edits:number[]=w.__perfAnswerEdits.slice(index);
      return {edits,events:w.__perfSaveEvents.filter((v:any)=>v.at>=edits[0]&&v.value)};
    },editIndex);
    const before=edits.length===1?edits[0]:null;
    const first=events[0];
    const latencyMs=first&&before!==null?first.at-before:null;
    rows.push({action:i+1,beforeBrowserMs:before,editCount:edits.length,wall,events,latencyMs,within1s:latencyMs!==null&&latencyMs<=1000});
    await delay(Math.max(0,3000-(Date.now()-wall)));
  }
  await delay(12000);
  const code=await load;
  const values=rows.filter(r=>r.latencyMs!==null).map(r=>r.latencyMs);
  writeFileSync(path.join(out,'draft-ui.json'),JSON.stringify({caseId:'PT-PERF003-04',actions:rows,requests:draftRequests,p95:percentile(values),max:values.length?Math.max(...values):null,missing:rows.filter(r=>!r.within1s).length,backgroundExitCode:code,assessment:'REVIEW_REQUIRED',note:'UI label absence is a failure observation; API cadence is separate. Verify label-to-ack causality for each action.'},null,2));
  return code!==0?code:rows.some(r=>!r.within1s)?1:2;
 }finally{if(load)await load.catch(()=>2);await browser.close();try{if(created)await f.cleanup();}finally{await f.disconnect();}}
}
