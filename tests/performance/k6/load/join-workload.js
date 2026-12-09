import http from 'k6/http';
import {SharedArray} from 'k6/data';
import encoding from 'k6/encoding';
import exec from 'k6/execution';
import { sleep,check } from 'k6';
import { Counter,Rate,Trend } from 'k6/metrics';
import { data,token,verifyTokenLifetime,json,summary } from '../../../../helpers/performance/k6/common.js';
import { performanceTrendStats } from '../../../../config/k6/thresholds.js';
const id=__ENV.PERF_CASE_ID,mode=__ENV.PERF_MODEL||'A',base=__ENV.PERF_API_URL;
const face=id==='PT-PERF002-03',full=id==='PT-PERF002-04';
const reserved=JSON.parse(__ENV.PERF_BROWSER_INDICES||'[]');
const entries=data.actors.map((a,i)=>({a,i})).filter(x=>!reserved.includes(x.i));
const files=face?new SharedArray('perf-face-jpeg',()=>entries.map(({a})=>{const b=open(a.facePath,'b');if(b.byteLength<200000||b.byteLength>400*1024)throw Error('Face JPEG outside 200–400 KB fixture range');return encoding.b64encode(b);})):[];
const windowSeconds=face?10:120;
const totalSeconds=face?120:full?1320:300;
const m={};
for(const op of ['join','heartbeat','draft','submit']){
 m[op]={latency:new Trend('perf_'+op+'_http_ms',true),failed:new Rate('perf_'+op+'_failed'),requests:new Counter('perf_'+op+'_requests'),server:new Trend('perf_'+op+'_server_ms',true),serverCount:new Counter('perf_'+op+'_server_count')};
}
const bad=new Counter('perf_eligible_overload'),missed=new Counter('perf_missed_schedule'),joinValid=new Counter('perf_valid_join');
const heartbeatGap=new Trend('perf_heartbeat_gap_ms',true);
const ai=new Trend('perf_ai_server_ms',true),aiSamples=new Counter('perf_ai_server_samples');
export const options={scenarios:{join:{executor:'per-vu-iterations',vus:entries.length,iterations:1,maxDuration:(totalSeconds+120)+'s'}},setupTimeout:'25m',summaryTrendStats:performanceTrendStats,
 thresholds:{perf_join_requests:['count=='+entries.length],perf_valid_join:['count=='+entries.length],perf_eligible_overload:['count==0'],...(full?{perf_submit_requests:['count=='+entries.length],perf_submit_failed:['rate==0']}: {})}};
export function setup(){
 const tokens=[];
 for(let i=0;i<entries.length;i+=20){
   const batch=entries.slice(i,i+20);
   const responses=http.batch(batch.map(({a})=>['POST',base+'/auth/login',JSON.stringify({username:a.username,password:a.password}),{headers:{'Content-Type':'application/json'},tags:{phase:'setup'},timeout:'30s',redirects:0}]));
   responses.forEach((r,j)=>{const t=token(r,['STUDENT'],batch[j].a);if(!t)throw Error('Invalid student login');tokens.push(t);});
 }
 verifyTokenLifetime(tokens,totalSeconds+120);return {tokens};
}
function call(op,a,auth,route,payload,multipart=false){
 const start=Date.now(),corr=id+'-'+a.studentId+'-'+op+'-'+start;
 const headers={Authorization:'Bearer '+auth,'X-Request-ID':corr};
 let body=payload;
 if(multipart&&!face){const boundary='itest-perf-empty';headers['Content-Type']='multipart/form-data; boundary='+boundary;body='--'+boundary+'--\r\n';}
 if(!multipart){headers['Content-Type']='application/json';body=payload===undefined?null:JSON.stringify(payload);}
 const r=http.post(base+route,body,{headers,tags:{name:op,operation:op},redirects:0,timeout:face&&op==='join'?'120s':'30s'});
 const end=Date.now(),b=json(r),ok=r.status>=200&&r.status<300&&b?.success===true;
 const v=__ENV.PERF_SERVER_TIMING_HEADER?r.headers[__ENV.PERF_SERVER_TIMING_HEADER]:undefined;
 const aiValue=__ENV.PERF_AI_TIMING_HEADER?r.headers[__ENV.PERF_AI_TIMING_HEADER]:undefined;
 const serverMs=v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
 const aiMs=aiValue!==undefined&&aiValue!==''&&Number.isFinite(Number(aiValue))&&Number(aiValue)>=0?Number(aiValue):null;
 if(serverMs!==null){m[op].server.add(serverMs);m[op].serverCount.add(1);}
 if(face&&op==='join'&&aiMs!==null){ai.add(aiMs);aiSamples.add(1);}
 m[op].latency.add(r.timings.duration);m[op].failed.add(!ok);m[op].requests.add(1);
 bad.add(r.status===0||r.status>=500?1:0);
 console.log('PERF_EVENT '+JSON.stringify({op,studentId:a.studentId,sessionId:a.sessionId,attemptId:a.attemptId,start,end,ok,status:r.status,correlationId:corr,serverMs,aiMs,...(op==='draft'?{changes:payload.changes}:op==='submit'?{answers:payload.answers}:{})}));
 return {r,b,ok,start,end};
}
function ids(value,out=new Set()){
 if(Array.isArray(value))value.forEach(x=>ids(x,out));
 else if(value&&typeof value==='object'){if(typeof value.questionId==='string'&&value.questionType)out.add(value.questionId);Object.values(value).forEach(x=>ids(x,out));}
 return out;
}
export default function(state){
 const j=exec.vu.idInTest-1,{a:original,i}=entries[j],a={...original},auth=state.tokens[j];
 const start=exec.scenario.startTime;
 if(j===0)console.log('PERF_START '+start);
 const planned=start+Math.floor(i/data.actors.length*windowSeconds*1000);
 sleep(Math.max(0,(planned-Date.now())/1000));
 if(Date.now()-planned>1000)missed.add(1);
 const joined=call('join',a,auth,'/exam-sessions/'+a.sessionId+'/join',face?{face:http.file(encoding.b64decode(files[j]),'face.jpg','image/jpeg')}:null,true);
 const d=joined.b?.data;
 const observed=ids(d?.examDetail);
 const valid=joined.ok&&typeof d?.examAttemptId==='string'&&d?.randomExamId===data.examId&&observed.size===40&&data.questions.every(q=>observed.has(q.questionId));
 check(joined.r,{'valid 40-question exam and attempt':()=>valid});joinValid.add(valid?1:0);
 if(!valid)return;
 a.attemptId=d.examAttemptId;
 if(face)return;
 let nextHB=Date.now(),nextDraft=Date.now()+1000*(j%10),lastHB=0,seq=0,answers={};
 const period=mode==='B'?10000:15000;
 const submitAt=start+1200000+Math.floor(i/data.actors.length*120000);
 const end=full?submitAt:start+300000;
 while(Date.now()<end){
   if(Date.now()>=nextHB){const h=call('heartbeat',a,auth,'/exam-attempts/'+a.attemptId+'/heartbeat');if(h.ok){if(lastHB)heartbeatGap.add(h.end-lastHB);lastHB=h.end;}nextHB=Math.max(nextHB+5000,h.end);}
   if(full&&Date.now()>=nextDraft){
     const at=Date.now(),q=data.questions[seq%40],value=['A','B','C','D'][seq%4];
     const change={questionId:q.questionId,answer:value,updatedAtTs:at};answers[q.questionId]=change;seq++;
     const dr=call('draft',a,auth,'/exam-attempts/draft',{examSessionId:a.sessionId,changes:mode==='B'?Object.values(answers):[change]});
     nextDraft=Math.max(nextDraft+period,dr.end);
   }
   sleep(.1);
 }
 if(full){
   const final=data.questions.map(q=>({questionId:q.questionId,answer:answers[q.questionId]?.answer??'A'}));
   call('submit',a,auth,'/exam-attempts/'+a.sessionId+'/submit',{answers:final});
 }
}
export function handleSummary(result){return summary(id,result,totalSeconds);}
