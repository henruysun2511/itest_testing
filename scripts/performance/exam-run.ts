import * as dotenv from 'dotenv';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { PerformanceExamFixture } from '../../helpers/performance/exam-fixture';
import { verifyIntegrationEvidence } from './integration-evidence';

dotenv.config({path:path.resolve('.env.test')});
const {validateEnvironment}=require('../../config/performance/environment.cjs');
const cases=require('../../config/performance/exam-cases.cjs') as Record<string,{groups:number[];kind:string;seconds:number;models?:boolean;essay?:boolean;join?:boolean;repeat?:number}>;
const env=validateEnvironment();
const root=path.resolve('fixtures/performance/.local');
const active=path.join(root,'active-run.json');
const id=process.argv[2];
const write=(p:string,v:unknown)=>writeFileSync(p,JSON.stringify(v,(_,x)=>typeof x==='bigint'?String(x):x,2));
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
function execute(cmd:string,args:string[],e:NodeJS.ProcessEnv):Promise<number>{
  return new Promise(resolve=>{const p=spawn(cmd,args,{env:e,stdio:'inherit',windowsHide:true});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
}
type Event={op:string;attemptId:string|null;studentId:string;sessionId:string;start:number;end:number;ok:boolean;changes?:Array<{questionId:string;answer:any;updatedAtTs?:number}>;answers?:Array<{questionId:string;answer:any}>;serverMs?:number;status?:number;committedAt?:number|null;submitAcknowledgedAt?:number};
async function evaluate(f:PerformanceExamFixture,manifest:any,journal:string,out:string,kind:string){
  const latest=new Map<string,Map<string,any>>();
  const submissions=new Map<string,Event>();
  const heartbeat=new Map<string,{last:number;max:number;first:number}>();
  const serverSamples:Record<string,number[]>={draft:[],submit:[]};
  const operations:Record<string,{count:number;ok:number;failed:number;first:number;last:number}>={};
  const gradeEvents:Event[]=[];
  let first=Infinity;
  if(existsSync(journal)){
    for await(const line of createInterface({input:createReadStream(journal),crlfDelay:Infinity})){
      // k6 --log-format raw emits raw console text.
      const p=line.indexOf('PERF_EVENT ');if(p<0)continue;
      let e:Event;try{e=JSON.parse(line.slice(p+11));}catch{continue;}
      if(!Number.isFinite(e.start)||!Number.isFinite(e.end))continue;
      first=Math.min(first,e.start);
      const op=operations[e.op]??={count:0,ok:0,failed:0,first:e.start,last:e.end};op.count++;if(e.ok)op.ok++;else op.failed++;
      op.first=Math.min(op.first,e.start);op.last=Math.max(op.last,e.end);
      if(e.ok&&serverSamples[e.op]&&typeof e.serverMs==='number'&&Number.isFinite(e.serverMs)&&e.serverMs>=0)serverSamples[e.op].push(e.serverMs);
      if(e.ok&&e.op==='draft'&&e.changes){
        const key=e.sessionId+'/'+e.studentId;const row=latest.get(key)??new Map();
        for(const c of e.changes){const prev=row.get(c.questionId);if(!prev||Number(c.updatedAtTs??0)>=Number(prev.updatedAtTs??0))row.set(c.questionId,c);}
        latest.set(key,row);
      }
      if(e.ok&&e.op==='submit')submissions.set(e.studentId,e);
      if(e.op==='grade-visible')gradeEvents.push(e);
      if(e.ok&&e.op==='heartbeat'&&e.attemptId){const h=heartbeat.get(e.attemptId);heartbeat.set(e.attemptId,{first:h?.first??e.end,last:e.end,max:Math.max(h?.max??0,h?e.end-h.last:0)});}
    }
  }
  const sessionIds=manifest.sessions.map((s:any)=>s.id);
  const expectedSubmit=kind==='close'?manifest.actors.length:kind==='mixed'?500:['submit','sequential'].includes(kind)?manifest.actors.length:0;
  const submitIds=kind==='mixed'?[sessionIds[1]]:sessionIds;
  const submitStart=operations[kind==='close'?'close':'submit']?.first;
  let completedAt:number|null=null;
  let attempts:any[]=[];
  const read=()=>f.db.examAttempt.findMany({where:{examSessionId:{in:sessionIds}},include:{result:true,studentAnswers:true}});
  if(expectedSubmit&&submitStart){
    const deadline=submitStart+(kind==='close'||kind==='submit'?300000:120000);
    do{
      attempts=await read();
      const completed=attempts.filter(a=>submitIds.includes(a.examSessionId)&&a.status==='COMPLETED'&&a.result);
      const sessions=await f.db.examSession.findMany({where:{examSessionId:{in:submitIds}}});
      if(completed.length===expectedSubmit&&(kind!=='close'||sessions.every(s=>s.status==='FINISHED'))){completedAt=Date.now();break;}
      if(Date.now()>=deadline)break;await sleep(200);
    }while(true);
  }else attempts=await read();
  const mismatches:any[]=[];
  let checkedAnswers=0;
  for(const [key,expected] of latest){
    const [sessionId,studentId]=key.split('/');
    const hash=await f.redis.hgetall('exam:draft:'+sessionId+':'+studentId);
    for(const [qid,c] of expected){checkedAnswers++;let actual:any;try{actual=JSON.parse(hash['qid:'+qid]);}catch{}
      if(JSON.stringify(actual?.answer)!==JSON.stringify(c.answer))mismatches.push({studentId,sessionId,questionId:qid,reason:'Redis value differs from acknowledged answer'});
    }
  }
  let checkedSubmissions=0;
  for(const a of attempts.filter(a=>submitIds.includes(a.examSessionId))){
    if(!expectedSubmit)break;
    const expected=kind==='close'?manifest.questions.map((q:any)=>({questionId:q.questionId,answer:'A'})):submissions.get(a.studentId)?.answers;
    if(!expected||a.status!=='COMPLETED'||!a.result){mismatches.push({attemptId:a.examAttemptId,reason:'Missing submission or result'});continue;}
    checkedSubmissions++;
    const actual=new Map(a.studentAnswers.map((x:any)=>[x.questionId,x.answerText]));
    for(const answer of expected)if(actual.get(answer.questionId)!==answer.answer)mismatches.push({attemptId:a.examAttemptId,questionId:answer.questionId,reason:'Persisted answer differs'});
    const score=expected.filter((x:any)=>x.answer==='A').length*0.25;
    if(Number(a.result.scoreDetail?.totalScore)!==score||a.result.status!=='PUBLISHED')mismatches.push({attemptId:a.examAttemptId,reason:'Score or published status differs',expected:score,actual:a.result.scoreDetail?.totalScore,status:a.result.status});
  }
  const frauds=await f.db.fraudDetail.findMany({where:{examAttempt:{examSessionId:{in:sessionIds}},fraudType:'NETWORK_DISRUPTION'},select:{examAttemptId:true,occurredAt:true}});
  // A final expiration after an actor stops is not evidence of a false disconnect during its workload.
  const unexpected=frauds.filter(x=>{const h=heartbeat.get(x.examAttemptId);return h&&h.max<=10000&&x.occurredAt.getTime()>=h.first&&x.occurredAt.getTime()<=h.last;});
  const p95=(v:number[])=>v.length?v.sort((a,b)=>a-b)[Math.ceil(v.length*.95)-1]:null;
  const server=Object.fromEntries(Object.entries(serverSamples).map(([name,v])=>[name,{count:v.length,p95:p95(v),complete:v.length===(operations[name]?.ok??0)&&v.length>0}]));
  const gradeDurations:number[]=[];
  const gradeVisibility:number[]=[];
  for(const e of gradeEvents){
    if(!e.ok||typeof e.submitAcknowledgedAt!=='number'||e.submitAcknowledgedAt<e.start||e.submitAcknowledgedAt>e.end)continue;
    gradeVisibility.push(e.end-e.submitAcknowledgedAt);
    if(typeof e.committedAt==='number'&&e.committedAt>=e.start&&e.committedAt<=e.submitAcknowledgedAt){
      gradeDurations.push(e.committedAt-e.start);
    }
  }
  const gradeTiming=kind==='sequential'?{
    committed:{samples:gradeDurations.length,p95:p95(gradeDurations),max:gradeDurations.length?Math.max(...gradeDurations):null},
    visibleAfterAcknowledgment:{samples:gradeVisibility.length,p95:p95(gradeVisibility),max:gradeVisibility.length?Math.max(...gradeVisibility):null}
  }:undefined;
  const mandatoryFailures=[];
  if(mismatches.length)mandatoryFailures.push('Data integrity mismatch');
  if(expectedSubmit&&checkedSubmissions!==expectedSubmit)mandatoryFailures.push('Incomplete submissions');
  if((kind==='close'&&manifest.actors.length===500||kind==='submit'&&manifest.actors.length===500)&&(!completedAt||completedAt-submitStart>300000))mandatoryFailures.push('500-result completion not observed within 300s (polling upper bound)');
  if(kind==='sequential'&&gradeEvents.filter(e=>e.ok).length!==expectedSubmit)mandatoryFailures.push('Published results with the expected score were not observed for all submissions');
  if(gradeDurations.some(ms=>ms>5000))mandatoryFailures.push('Committed grade exceeded 5s from submission');
  if(['draft','soak','rapid','mixed'].includes(kind)&&server.draft.complete&&server.draft.p95!>500)mandatoryFailures.push('Server draft p95 >500ms');
  if(['submit','mixed','sequential'].includes(kind)&&server.submit.complete&&server.submit.p95!>3000)mandatoryFailures.push('Server submit p95 >3000ms');
  if(['soak','mixed'].includes(kind)&&unexpected.length)mandatoryFailures.push('Unexpected NETWORK_DISRUPTION during regular heartbeat');
  const missing=[];
  if(['draft','soak','rapid','mixed'].includes(kind)&&!server.draft.complete)missing.push('Correlated server draft processing metric');
  if(['submit','mixed','sequential'].includes(kind)&&!server.submit.complete)missing.push('Correlated server submit processing metric');
  if(['draft','soak','rapid','mixed','overload'].includes(kind))missing.push('Recovered-draft API/browser evidence, not merely Redis comparison');
  if(kind==='overload')missing.push('Service restart/health evidence across overload and rejected response review');
  if(kind==='heartbeat')missing.push('False disconnect per load step and resource/limit review');
  if(kind==='soak')missing.push('Redis used_memory and stable RSS comparison across first/last 10 minutes');
  if(kind==='sequential'&&gradeDurations.length!==expectedSubmit)missing.push('Correlated server commit timestamps bounded by client submission and acknowledgment; verify clock synchronization');
  write(path.join(out,'integrity.json'),{assessment:mandatoryFailures.length?'FAILURE_EVIDENCE':missing.length?'BLOCKED_EVIDENCE':'REVIEW_REQUIRED',operations,checkedAnswers,checkedSubmissions,expectedSubmit,mismatches,unexpectedFrauds:unexpected,heartbeatMaxGapMs:Math.max(0,...[...heartbeat.values()].map(x=>x.max)),server,submitStart,completedAt,completionUpperBoundMs:completedAt&&submitStart?completedAt-submitStart:null,gradeTiming,gradeEvents,mandatoryFailures,missing});
  return mandatoryFailures.length?1:missing.length?2:0;
}
async function main(){
  mkdirSync(root,{recursive:true});
  if(id==='cleanup'){
    if(existsSync(active))throw Error('Active or stale run lock: verify no runner is active before cleanup');
    const f=new PerformanceExamFixture();try{await f.init();await f.cleanup();}finally{await f.disconnect();}return;
  }
  const cfg=cases[id];if(!cfg)throw Error('Unsupported exam case '+id);
  const integrationEvidence=process.argv.includes('--integration-evidence');
  if(integrationEvidence&&!['PT-PERF002-06','PT-PERF004-02'].includes(id))throw Error('Integration evidence requires the prescribed 750/500 student workloads');
  if(existsSync(path.join(root,'seed-state.json')))throw Error('Cleanup previous lookup/login seed first');
  const modeArg=process.argv.indexOf('--model');
  const mode=modeArg>=0?process.argv[modeArg+1]:null;
  if(mode&&!['A','B'].includes(mode))throw Error('Use --model A or B');
  const modes=cfg.models?(mode?[mode]:['A','B']):['A'];
  const rootOut=path.resolve('reports/performance',new Date().toISOString().replace(/[:.]/g,'-')+'-'+id);
  mkdirSync(rootOut,{recursive:true});
  writeFileSync(active,JSON.stringify({id,pid:process.pid}),{flag:'wx',mode:0o600});
  let exit=0;
  try{
    for(const model of modes)for(const groups of (cfg.kind==='close'?cfg.groups.map(n=>[n]):[cfg.groups]))for(let repeat=1;repeat<=(cfg.repeat??1);repeat++){
      const f=new PerformanceExamFixture();
      const out=path.join(rootOut,model+'-'+groups.join('_')+'-'+repeat);mkdirSync(out,{recursive:true});
      let created=false,collector:Promise<number>|undefined;
      const stop=path.join(out,'.metrics-stop'),journal=path.join(out,'events.log');
      try{
        await f.init();
        const fixture=await f.create(groups,{join:cfg.join,essay:cfg.essay,close:cfg.kind==='close'});created=true;
        const e={...process.env,PERF_API_URL:env.url,PERF_CASE_ID:id,PERF_KIND:cfg.kind,PERF_MODEL:model,PERF_SECONDS:String(cfg.seconds),PERF_DATA_FILE:f.manifest,
          PERF_SERVER_TIMING_HEADER:process.env.PERF_SERVER_TIMING_HEADER??'X-Exam-Processing-Ms',
          PERF_RESULT_FILE:path.join(out,'k6-summary.json'),PERF_METRICS_FILE:path.join(out,'resource-metrics.jsonl'),PERF_METRICS_STOP_FILE:stop,PERF_METRICS_DURATION_SECONDS:'4200'};
        const probe=await execute(process.execPath,['--import','tsx','scripts/performance/preflight.ts'],{...e,PERF_DATA_FILE:''});
        if(probe)throw Error('Test service preflight failed');
        write(path.join(out,'environment.json'),{caseId:id,model,groups,repeat,api:env.url,startedAt:new Date().toISOString(),assessment:'REVIEW_REQUIRED'});
        collector=execute(process.execPath,['--import','tsx','scripts/performance/metrics.ts'],e);
        const code=await execute('k6',['run','--log-format','raw','--console-output',journal,'tests/performance/k6/load/exam-workload.js'],e);
        const result=await evaluate(f,fixture,journal,out,cfg.kind);
        const integrationExit=integrationEvidence?await verifyIntegrationEvidence(id,fixture,journal,out):undefined;
        write(path.join(out,'execution.json'),{k6ExitCode:code,integrityExitCode:result,integrationEvidenceExitCode:integrationExit,assessment:'REVIEW_REQUIRED'});
        exit=Math.max(exit,code?1:0,result,integrationExit??0);
      }catch(err){write(path.join(out,'execution.json'),{assessment:'BLOCKED',error:err instanceof Error?err.message:'unknown'});exit=Math.max(exit,2);}
      finally{
        writeFileSync(stop,'stop');if(collector)await collector;
        try{if(created)await f.cleanup();}finally{await f.disconnect();}
      }
      // Failed partial seed state must be explicitly cleaned before proceeding.
      if(existsSync(path.join(root,'exam-state.json')))throw Error('Exam fixture cleanup required; do not continue');
    }
  }finally{rmSync(active,{force:true});}
  console.log('Evidence:',rootOut);process.exitCode=exit;
}
main().catch(e=>{console.error(e.message);process.exitCode=2;});
