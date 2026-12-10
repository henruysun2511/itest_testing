import http from 'k6/http';
import exec from 'k6/execution';
import { sleep, check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { data, login, token, verifyTokenLifetime, json, summary, stages } from '../../../../helpers/performance/k6/common.js';
import { performanceTrendStats } from '../../../../config/k6/thresholds.js';
const kind=__ENV.PERF_KIND;
const id=__ENV.PERF_CASE_ID;
const model=__ENV.PERF_MODEL||'A';
const base=__ENV.PERF_API_URL;
const actors=data.actors;
const n=actors.length;
if(data.profile!=='exam'||!Array.isArray(actors)||!n||data.questions.length!==40)throw Error('Exam fixture required');
const kinds=['heartbeat','overload','draft','soak','rapid','submit','close','mixed','sequential','ui-draft'];
if(!kinds.includes(kind))throw Error('Unknown exam workload');
const seconds=Number(__ENV.PERF_SECONDS);
const metrics={};
for(const op of ['join','heartbeat','draft','submit','close','result']){
  metrics[op]={time:new Trend('perf_'+op+'_http_ms',true),waiting:new Trend('perf_'+op+'_waiting_ms',true),failed:new Rate('perf_'+op+'_failed'),count:new Counter('perf_'+op+'_requests'),server:new Trend('perf_'+op+'_server_ms',true),serverSamples:new Counter('perf_'+op+'_server_samples')};
}
const gaps=new Trend('perf_heartbeat_gap_ms',true), missed=new Counter('perf_schedule_missed'), overload=new Counter('perf_overload_transport_errors');
const sequentialGrade=new Trend('perf_grade_visible_ms',true), sequentialCount=new Counter('perf_grade_visible_count');
const scopes={};
for(const name of ['first10','last10','baseline','submitWindow'])scopes[name]=new Trend('perf_draft_'+name+'_http_ms',true);
const heartbeatSteps={};
for(const size of [200,400,600,800,1000])heartbeatSteps[size]={time:new Trend('perf_heartbeat_'+size+'_ms',true),failed:new Rate('perf_heartbeat_'+size+'_failed')};
const scenarios={};
const thresholds={};
function single(name,vus,duration,fn,startTime='0s'){
  return {executor:'constant-arrival-rate',rate:vus,timeUnit:duration+'s',duration:duration+'s',preAllocatedVUs:vus,maxVUs:vus,exec:fn,startTime,gracefulStop:'600s'};
}
if(kind==='heartbeat')scenarios.main={executor:'ramping-vus',startVUs:200,stages:[{duration:'3m',target:200},{duration:'0s',target:400},{duration:'3m',target:400},{duration:'0s',target:600},{duration:'3m',target:600},{duration:'0s',target:800},{duration:'3m',target:800},{duration:'0s',target:1000},{duration:'3m',target:1000},{duration:'1m',target:0}],exec:'active',gracefulRampDown:'5s'};
if(kind==='draft')scenarios.main={...stages(500,120,600,60),exec:'active',gracefulRampDown:'30s',gracefulStop:'30s'};
if(kind==='soak')scenarios.main={...stages(200,60,1800,60),exec:'active',gracefulRampDown:'30s',gracefulStop:'30s'};
if(kind==='ui-draft')scenarios.main={...stages(200,60,180,60),exec:'active',gracefulRampDown:'30s',gracefulStop:'30s'};
if(kind==='rapid')scenarios.main={...stages(200,30,300,1),exec:'active',gracefulRampDown:'30s',gracefulStop:'30s'};
if(kind==='overload')scenarios.main={executor:'per-vu-iterations',vus:750,iterations:1,maxDuration:'13m',exec:'overloaded'};
if(kind==='submit')scenarios.main=single('submit',n,seconds,'oneSubmit');
if(kind==='close')scenarios.main={executor:'shared-iterations',vus:1,iterations:1,maxDuration:'11m',exec:'closeSession'};
if(kind==='mixed'){
  scenarios.active={...stages(200,60,600,60),exec:'active',gracefulRampDown:'30s',gracefulStop:'30s'};
  scenarios.submit=single('submit',500,60,'oneSubmit','360s');
}
if(kind==='sequential')scenarios.main={executor:'shared-iterations',vus:1,iterations:50,maxDuration:'12m',exec:'sequentialSubmit'};
if(['submit','mixed'].includes(kind)){thresholds.perf_submit_requests=['count=='+(kind==='mixed'?500:n)];thresholds.perf_submit_failed=['rate==0'];thresholds.dropped_iterations=['count==0'];}
if(kind==='close')thresholds.perf_close_failed=['rate==0'];
if(kind==='sequential'){thresholds.perf_submit_requests=['count==50'];thresholds.perf_submit_failed=['rate==0'];thresholds.perf_grade_visible_count=['count==50'];}
if(kind==='overload')thresholds.perf_overload_transport_errors=['count==0'];
export const options={scenarios,thresholds,setupTimeout:'20m',summaryTrendStats:performanceTrendStats};
export function setup(){
  const tokens=[];
  // Separate setup from workload metrics; every actor has a distinct verified JWT.
  for(let i=0;i<actors.length;i+=20){
    const batch=actors.slice(i,i+20);
    const responses=http.batch(batch.map(a=>['POST',base+'/auth/login',JSON.stringify({username:a.username,password:a.password}),{headers:{'Content-Type':'application/json'},tags:{phase:'setup',name:'auth/login'},timeout:'30s',redirects:0}]));
    for(let j=0;j<batch.length;j++){
      const t=token(responses[j],['STUDENT'],batch[j]);if(!t)throw Error('Student fixture authentication failed');
      tokens.push(t);
    }
  }
  verifyTokenLifetime(tokens,seconds+120);
  let admin=null;
  if(kind==='close'){admin=token(login(data.admin,{phase:'setup'}),['ADMIN'],data.admin);if(!admin)throw Error('Admin auth failed');verifyTokenLifetime([admin],seconds);}
  return {tokens,admin};
}
function journal(op,a,extra){
  // Only synthetic identifiers/answers; no credentials, no response bodies.
  console.log('PERF_EVENT '+JSON.stringify({op,caseId:id,attemptId:a.attemptId,studentId:a.studentId,sessionId:a.sessionId,...extra}));
}
function request(op,a,auth,route,body,timeout='30s'){
  const corr=id+'-'+a.studentId+'-'+op+'-'+Date.now()+'-'+exec.vu.idInTest+'-'+exec.vu.iterationInScenario;
  const start=Date.now();
  const r=http.request(op==='result'?'GET':'POST',base+route,body===undefined?null:JSON.stringify(body),
    {headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json','X-Request-ID':corr},tags:{name:op,operation:op},timeout,redirects:0});
  const end=Date.now(),b=json(r),valid=r.status>=200&&r.status<300&&b?.success===true;
  const m=metrics[op];m.time.add(r.timings.duration);m.waiting.add(r.timings.waiting);m.failed.add(!valid);m.count.add(1);
  // Accept only explicitly configured server timing instrumentation, never HTTP waiting as a substitute.
  const header=__ENV.PERF_SERVER_TIMING_HEADER;
  const headers=Object.fromEntries(Object.entries(r.headers).map(([name,value])=>[name.toLowerCase(),value]));
  const elapsed=header?headers[header.toLowerCase()]:undefined;
  const correlated=valid&&headers['x-request-id']===corr;
  const serverMs=correlated&&elapsed!==undefined&&elapsed.trim()!==''&&
    Number.isFinite(Number(elapsed))&&Number(elapsed)>=0?Number(elapsed):null;
  const committedAt=correlated&&op==='submit'?Number(headers['x-exam-result-committed-at']):NaN;
  if(serverMs!==null){m.server.add(serverMs);m.serverSamples.add(1);}
  check(r,{[op+' response valid']:()=>valid});
  const transport=r.status===0||r.error_code===1050;
  if(kind==='overload')overload.add(transport||(!valid&&typeof b?.message!=='string')?1:0);
  journal(op,a,{start,end,status:r.status,ok:valid,correlationId:corr,serverMs,...(op==='draft'?{changes:body.changes}:op==='submit'?{answers:body.answers}:{})});
  return {r,b,valid,start,end,committedAt:Number.isSafeInteger(committedAt)&&committedAt>0?committedAt:null};
}
let nextHB=0,nextDraft=0,lastHB=0,seq=0,answers={},initialized=false;
function runActive(a,auth,period,rapid=false){
  if(!initialized){const now=Date.now();nextHB=now;nextDraft=now+(exec.vu.idInTest%Math.max(1,period))*1000;initialized=true;}
  const now=Date.now();
  if(now>=nextHB){
    if(now-nextHB>1000)missed.add(Math.floor((now-nextHB)/5000)+1);
    const r=request('heartbeat',a,auth,'/exam-attempts/'+a.attemptId+'/heartbeat');
    if(r.valid){if(lastHB)gaps.add(r.end-lastHB);lastHB=r.end;}
    if(kind==='heartbeat'){
      const step=Math.min(1000,200*(1+Math.floor((now-exec.scenario.startTime)/180000)));
      heartbeatSteps[step].time.add(r.r.timings.duration);heartbeatSteps[step].failed.add(!r.valid);
    }
    nextHB+=5000;if(nextHB<r.end)nextHB=r.end;
  }
  if(period&&Date.now()>=nextDraft){
    const at=Date.now();if(at-nextDraft>period*1000)missed.add(Math.floor((at-nextDraft)/(period*1000)));
    seq++;
    const changes=[];
    const count=rapid?1+seq%3:1;
    for(let i=0;i<count-(rapid&&seq%10===0?1:0);i++){
      const q=data.questions[(seq+i)%39];
      const change={questionId:q.questionId,answer:['A','B','C','D'][seq%4],updatedAtTs:at+i};answers[q.questionId]=change;changes.push(change);
    }
    if(rapid&&seq%10===0){const q=data.questions[39];const change={questionId:q.questionId,answer:{content:'x'.repeat(2000),fileUrls:[]},updatedAtTs:at+count};answers[q.questionId]=change;changes.push(change);}
    const payload=model==='B'?Object.values(answers):changes;
    const result=request('draft',a,auth,'/exam-attempts/draft',{examSessionId:a.sessionId,changes:payload});
    const elapsed=(at-exec.scenario.startTime)/1000;
    if(kind==='soak'){if(elapsed>=60&&elapsed<660)scopes.first10.add(result.r.timings.duration);if(elapsed>=1260&&elapsed<1860)scopes.last10.add(result.r.timings.duration);}
    if(kind==='mixed'){if(elapsed>=60&&elapsed<360)scopes.baseline.add(result.r.timings.duration);if(elapsed>=360&&elapsed<420)scopes.submitWindow.add(result.r.timings.duration);}
    nextDraft+=period*1000;if(nextDraft<result.end)nextDraft=result.end;
  }
  sleep(Math.max(0.02,Math.min(0.25,(Math.min(nextHB,period?nextDraft:Infinity)-Date.now())/1000)));
}
export function active(state){
  const index=exec.vu.idInTest-1;
  if(index===0&&exec.vu.iterationInScenario===0)console.log('PERF_START '+exec.scenario.startTime);
  if(index>=actors.length||(kind==='mixed'&&index>=200))throw Error('Invalid VU mapping');
  runActive(actors[index],state.tokens[index],kind==='heartbeat'?0:kind==='rapid'?1:model==='B'?10:15,kind==='rapid');
}
export function overloaded(state){
  const i=exec.vu.idInTest-1,a={...actors[i]},auth=state.tokens[i];
  sleep(i*60/750);
  const joined=request('join',a,auth,'/exam-sessions/'+a.sessionId+'/join');
  if(!joined.valid)return;
  const me=http.get(base+'/exam-attempts/exam-sessions/'+a.sessionId+'/me',{headers:{Authorization:'Bearer '+auth},tags:{name:'attempt/me'},redirects:0});
  const body=json(me);a.attemptId=joined.b?.data?.examAttemptId??body?.data?.examAttemptId;
  if(!a.attemptId){journal('join-missing-attempt',a,{ok:false,start:joined.start,end:Date.now()});return;}
  const end=exec.scenario.startTime+660000;
  while(Date.now()<end)runActive(a,auth,5);
}
function submitAt(i,state){
  const a=actors[i],auth=state.tokens[i];
  if(!a||!auth)throw Error('Invalid submit index');
  const answers=data.questions.map((q,j)=>({questionId:q.questionId,answer:['A','B','C','D'][(i+j)%4]}));
  return {a,auth,...request('submit',a,auth,'/exam-attempts/'+a.sessionId+'/submit',{answers})};
}
export function oneSubmit(state){
  const i=exec.scenario.iterationInTest+(kind==='mixed'?200:0);
  // Constant-arrival-rate can schedule one boundary iteration at t=duration.
  // Do not index past the exact actor set when all expected submissions ran.
  if(i>=actors.length)return;
  submitAt(i,state);
}
export function closeSession(state){
  const a=actors[0];
  request('close',a,state.admin,'/exam-sessions/'+a.sessionId+'/close',undefined,'600s');
}
export function sequentialSubmit(state){
  const i=exec.scenario.iterationInTest;
  const {a,auth,valid,start,end:submitAcknowledgedAt,committedAt}=submitAt(i,state);
  if(!valid)return;
  const expected=data.questions.reduce((sum,q,j)=>sum+((i+j)%4===0?0.25:0),0);
  const deadline=start+15000;
  while(Date.now()<deadline){
    const r=request('result',a,auth,'/results/me');
    const row=r.b?.data?.find?.(x=>x.examSessionId===a.sessionId);
    if(row?.status==='PUBLISHED'&&Number(row.scoreDetail?.totalScore)===expected){
      sequentialGrade.add(r.end-start);sequentialCount.add(1);
      journal('grade-visible',a,{ok:true,start,end:r.end,expected,submitAcknowledgedAt,committedAt});return;
    }
    sleep(0.2);
  }
  journal('grade-visible',a,{ok:false,start,end:Date.now(),expected});
}
export function handleSummary(result){return summary(id,result,seconds);}
