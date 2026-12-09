import http from 'k6/http';
import exec from 'k6/execution';
import {sleep} from 'k6';
import {Counter,Rate,Trend} from 'k6/metrics';
import {data,token,verifyTokenLifetime,json,login,summary} from '../../../../helpers/performance/k6/common.js';
import {performanceTrendStats} from '../../../../config/k6/thresholds.js';
const id=__ENV.PERF_CASE_ID,base=__ENV.PERF_API_URL;
const streams=id==='PT-PERF005-01',mixed=id==='PT-PERF005-02',interact=id==='PT-PERF005-04';
if(!streams&&!mixed&&!interact)throw Error('Invalid monitor workload');
const n=data.actors.length,duration=streams?1200:900;
const failed=new Counter('perf_source_failed');
const latency=new Trend('perf_source_http_ms',true);
const hb=new Trend('perf_heartbeat_ms',true);
const events=new Counter('perf_source_events');
export const options={scenarios:{monitor:{executor:'per-vu-iterations',vus:n,iterations:1,maxDuration:(duration+120)+'s'}},setupTimeout:'15m',
 summaryTrendStats:performanceTrendStats,thresholds:{perf_source_failed:['count==0'],perf_source_events:['count>0']}};
export function setup(){
 const tokens=[];
 for(let i=0;i<n;i+=20){
  const batch=data.actors.slice(i,i+20);
  const responses=http.batch(batch.map(a=>['POST',base+'/auth/login',JSON.stringify({username:a.username,password:a.password}),{headers:{'Content-Type':'application/json'},tags:{phase:'setup'},redirects:0,timeout:'30s'}]));
  responses.forEach((r,j)=>{const t=token(r,['STUDENT'],batch[j]);if(!t)throw Error('Student login failed');tokens.push(t);});
 }
 verifyTokenLifetime(tokens,duration+120);
 let teacher=null;
 if(streams){teacher=token(login(data.teacher,{phase:'setup'}),['TEACHER'],data.teacher);if(!teacher)throw Error('Teacher login failed');verifyTokenLifetime([teacher],duration+120);}
 return {tokens,teacher};
}
function call(op,a,auth,route,body,seq=0){
 const start=Date.now(),corr=id+'-'+a.studentId+'-'+op+'-'+seq+'-'+start;
 const h={Authorization:'Bearer '+auth,'Content-Type':'application/json','X-Request-ID':corr};
 let payload=body===undefined?null:JSON.stringify(body);
 if(op==='join'){const boundary='itest-perf-monitor';h['Content-Type']='multipart/form-data; boundary='+boundary;payload='--'+boundary+'--\r\n';}
 const r=http.post(base+route,payload,{headers:h,timeout:'30s',redirects:0,tags:{name:op}});
 const end=Date.now(),b=json(r),ok=r.status>=200&&r.status<300&&b?.success===true;
 failed.add(ok?0:1);if(op==='heartbeat')hb.add(r.timings.duration);else{latency.add(r.timings.duration);events.add(1);}
 console.log('PERF_EVENT '+JSON.stringify({op,seq,studentId:a.studentId,sessionId:a.sessionId,attemptId:a.attemptId,start,end,ok,status:r.status,correlationId:corr}));
 return {ok,b,end};
}
export default function(state){
 const i=exec.vu.idInTest-1,a={...data.actors[i]},auth=state.tokens[i],start=exec.scenario.startTime;
 if(i===0)console.log('PERF_START '+start);
 if(mixed){
  sleep(Math.max(0,(start+i*120000/n-Date.now())/1000));
  const r=call('join',a,auth,'/exam-sessions/'+a.sessionId+'/join');
  if(!r.ok||!r.b?.data?.examAttemptId){failed.add(1);return;}
  a.attemptId=r.b.data.examAttemptId;
 }
 let nextHB=Date.now(),nextEvent=streams?start+60000+i*1000:interact?start+i*1000:start+180000+i*1000;
 let emitted=0,resumed=false,stopped=false;
 const submitAt=start+840000+i*60000/n;
 while(Date.now()<start+duration*1000&&(!mixed||Date.now()<submitAt)){
  const now=Date.now();
  const disconnect=mixed&&i<20&&now>=start+600000&&now<start+620000;
  if(disconnect&&!stopped){console.log('PERF_EVENT '+JSON.stringify({op:'stop-heartbeat',studentId:a.studentId,sessionId:a.sessionId,attemptId:a.attemptId,start:now,end:now,ok:true}));stopped=true;}
  if(!disconnect&&now>=nextHB){
   const op=stopped&&!resumed?'reconnect':'heartbeat';
   const r=call(op,a,auth,'/exam-attempts/'+a.attemptId+'/heartbeat');
   if(op==='reconnect')resumed=r.ok;
   nextHB=Math.max(nextHB+5000,r.end);
  }
  if(now>=nextEvent&&emitted<(streams?1:mixed?3:9)){
   emitted++;
   call('fraud',a,auth,'/exam-attempts/'+a.attemptId+'/frauds',{fraudType:'TAB_SWITCHING'},emitted);
   if(streams)call('warning',a,state.teacher,'/exam-session-handlings/'+a.attemptId,{studentId:a.studentId,examSessionId:a.sessionId,type:'WARNING',reason:'Synthetic performance warning '+i},1);
   nextEvent+=mixed?180000:100000;
  }
  sleep(.1);
 }
 if(mixed){
  const answers=data.questions.map(q=>({questionId:q.questionId,answer:'A'}));
  call('submit',a,auth,'/exam-attempts/'+a.sessionId+'/submit',{answers});
 }
}
export function handleSummary(result){return summary(id,result,duration);}
