import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { PerformanceExamFixture } from '../../helpers/performance/exam-fixture';
import { launch,actorPage,enterPrepared,waitMarker,delay,percentile } from '../../helpers/performance/browser';

export async function draftUi(out:string,base:string){
 const f=new PerformanceExamFixture();let created=false;let load:Promise<number>|undefined;
 const browser=await launch();
 try{
  await f.init();const data=await f.create([201],{essay:true,mixed:true});created=true;
  const actor=data.actors[200],{page}=await actorPage(browser,actor);
  const ui=await enterPrepared(page,actor,data.sessions[0],data.examId);
  const draftRequests:any[]=[];
  page.on('response',async r=>{if(r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/exam-attempts/draft')){
   const at=Date.now(),body=r.request().postDataJSON();
   let ok=false;try{ok=r.ok()&&(await r.json()).success===true;}catch{}
   draftRequests.push({at,ok,changes:body?.changes});
  }});
  await page.evaluate(()=>{
    const w=window as any;w.__perfSaveEvents=[];
    let previous='';
    const sample=()=>{const nodes=Array.from(document.querySelectorAll('span,div,p')).filter(el=>el.children.length===0&&/^(Đang lưu|Đã lưu)(\\.\\.\\.)?$/.test((el.textContent||'').trim()));
      const now=nodes.map(el=>(el.textContent||'').trim()).join('|');if(now!==previous){w.__perfSaveEvents.push({at:performance.now(),value:now});previous=now;}};
    new MutationObserver(sample).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});sample();
  });
  const journal=path.join(out,'events.log');
  const env={...process.env,PERF_API_URL:base,PERF_CASE_ID:'PT-PERF003-04',PERF_KIND:'ui-draft',PERF_MODEL:'B',PERF_SECONDS:'300',PERF_DATA_FILE:f.manifest,PERF_RESULT_FILE:path.join(out,'k6-summary.json')};
  load=new Promise<number>(resolve=>{const p=spawn('k6',['run','--log-format','raw','--console-output',journal,'tests/performance/k6/load/exam-workload.js'],{env,stdio:'inherit'});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
  const start=await Promise.race([waitMarker(journal,'PERF_START'),load.then(c=>{throw Error('Background load ended early '+c);})]);
  await delay(start+65000-Date.now());
  const rows:any[]=[];
  for(let i=0;i<20;i++){
    const before=await page.evaluate(()=>performance.now());
    const wall=Date.now();
    if(i%4===3){
      await page.getByRole('tab',{name:/TỰ LUẬN/}).click();
      await page.locator('textarea').first().fill('Synthetic answer '+i);
    }else{
      await page.getByRole('tab',{name:/PHẦN 1/}).click();
      await ui.choose(i%4===2?2:1,['A','B','C','D'][i%4]);
    }
    // Record post-action status transition; a stale label from earlier interaction is not evidence.
    await delay(1050);
    const events=await page.evaluate((t:number)=>(window as any).__perfSaveEvents.filter((v:any)=>v.at>=t&&v.value),before);
    const first=events[0];
    rows.push({action:i+1,beforeBrowserMs:before,wall,events,latencyMs:first?first.at-before:null,within1s:!!first&&first.at-before<=1000});
    await delay(Math.max(0,3000-(Date.now()-wall)));
  }
  await delay(12000);
  const code=await load;
  const values=rows.filter(r=>r.latencyMs!==null).map(r=>r.latencyMs);
  writeFileSync(path.join(out,'draft-ui.json'),JSON.stringify({caseId:'PT-PERF003-04',actions:rows,requests:draftRequests,p95:percentile(values),max:values.length?Math.max(...values):null,missing:rows.filter(r=>!r.within1s).length,backgroundExitCode:code,assessment:'REVIEW_REQUIRED',note:'UI label absence is a failure observation; API cadence is separate. Verify label-to-ack causality for each action.'},null,2));
  return code||rows.some(r=>!r.within1s)?1:2;
 }finally{if(load)await load.catch(()=>2);await browser.close();try{if(created)await f.cleanup();}finally{await f.disconnect();}}
}
