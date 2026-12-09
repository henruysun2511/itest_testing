import http from 'k6/http';
import {SharedArray} from 'k6/data';
import encoding from 'k6/encoding';
import exec from 'k6/execution';
import {check,sleep} from 'k6';
import {Counter,Rate,Trend} from 'k6/metrics';
import {performanceTrendStats} from '../../../../config/k6/thresholds.js';
import {accounts,data,login,token,verifyTokenLifetime,get,page,lookupMetrics,recordLookup,random,delay,json} from '../../../../helpers/performance/k6/common.js';

if(__ENV.PERF_ALLOW_TEST_STORAGE!=='YES')throw Error('Dedicated test storage required');
if(data.profile!=='lookup-5000'||!/^PERFEX-[a-f0-9]{12}-$/.test(data.taskPrefix))throw Error('Mixed workload manifest required');
const staff=accounts('staff',200),tasks=accounts('taskUsers',5);
const api=__ENV.PERF_API_URL, ids={accounts:'accountId',sessions:'examSessionId',results:'resultId',registrations:'studentCode',exams:'examId'};
const routes={accounts:'/accounts',sessions:'/exam-sessions',results:'/results/search',registrations:'/exam-registrations/'+encodeURIComponent(data.examSessionId),exams:'/exams/exam-set/'+encodeURIComponent(data.examSetId)};
const names=Object.keys(routes),keys=names.flatMap(n=>[n+'_baseline',n+'_mixed']);
const {metrics,thresholds}=lookupMetrics(keys);
for(const n of keys)thresholds['perf_'+n+'_timeouts']=['count==0'];
const transport=new Counter('perf_lookup_transport_error');
const bulkMs=new Trend('perf_bulk_duration',true),mediaMs=new Trend('perf_media_duration',true);
const bulkErrors=new Rate('perf_bulk_error'),mediaErrors=new Rate('perf_media_error');
const bulkCount=new Counter('perf_bulk_requests'),mediaCount=new Counter('perf_media_requests'),cleanupErrors=new Counter('perf_media_cleanup_error');
const png=new SharedArray('mixed-png',()=>{const b=open(data.pngPath,'b');if(b.byteLength!==10*1024*1024)throw Error('Expected 10 MiB PNG');return [encoding.b64encode(b)];});
export const options={scenarios:{
 lookup:{executor:'ramping-vus',startVUs:0,stages:[{duration:'120s',target:200},{duration:'900s',target:200},{duration:'60s',target:0}],exec:'lookup',gracefulRampDown:'30s',gracefulStop:'30s'},
 bulk:{executor:'constant-vus',vus:2,startTime:'420s',duration:'600s',exec:'bulk',gracefulStop:'120s'},
 media:{executor:'constant-vus',vus:3,startTime:'420s',duration:'600s',exec:'media',gracefulStop:'120s'}
},setupTimeout:'15m',summaryTrendStats:performanceTrendStats,thresholds:{...thresholds,perf_lookup_transport_error:['count==0'],perf_bulk_requests:['count>0'],perf_media_requests:['count>0'],perf_bulk_error:['rate==0'],perf_media_error:['rate==0'],perf_media_cleanup_error:['count==0']}};
export function setup(){
 const tokens=[],pages={};
 for(const u of staff){
  const t=token(login(u,{phase:'setup'}),['ADMIN','TEACHER'],u);if(!t)throw Error('Staff login failed');tokens.push(t);
  for(const n of names){
   const p=page(get(routes[n],t,{page:1,limit:20},{phase:'setup',name:n}),20,ids[n]);
   if(!p||p.meta.total<({accounts:100000,sessions:5000,results:100000,registrations:1,exams:1}[n]))throw Error('Lookup dataset or access missing: '+n);
   const max=Math.max(1,Math.floor(p.meta.total/20));pages[n]=Math.min(pages[n]||max,max,n==='accounts'?500:max);
  }
 }
 const taskTokens=tasks.map(u=>{const t=token(login(u,{phase:'setup'}),['ADMIN'],u);if(!t)throw Error('Task admin login failed');return t;});
 verifyTokenLifetime([...tokens,...taskTokens],1200);
 return {tokens,pages,taskTokens};
}
export function lookup(s){
 const elapsed=(Date.now()-exec.scenario.startTime)/1000;
 const stage=elapsed<120?'ramp':elapsed<420?'baseline':elapsed<1020?'mixed':'down';
 const roll=Math.random(),n=roll<.4?'accounts':roll<.6?'sessions':roll<.8?'results':roll<.9?'registrations':'exams';
 const pnum=random(1,s.pages[n]),auth=s.tokens[(exec.vu.idInTest-1)%200];
 const r=get(routes[n],auth,{page:pnum,limit:20},{name:n,api:n,phase:stage});
 const p=page(r,20,ids[n],pnum);
 if(stage==='baseline'||stage==='mixed'){
  const k=n+'_'+stage;recordLookup(metrics[k],r,!!p&&p.items.length>0,k,'steady');transport.add(r.status===0?1:0);
 }
 delay(2,5);
}
function begin(){if(exec.scenario.iterationInTest===0)console.log('PERF_MIX_START '+exec.scenario.startTime);}
function taskToken(s,start,count){return s.taskTokens[start+(exec.vu.idInTest-1)%count];}
export function bulk(s){
 begin();
 const prefix=data.taskPrefix+'mix-'+exec.vu.idInTest+'-'+exec.vu.iterationInScenario+'-';
 const rows=Array.from({length:500},(_,i)=>({username:prefix+i,password:tasks[0].password,code:prefix+'SV'+i}));
 const start=Date.now(),r=http.post(api+'/accounts/bulk',JSON.stringify({roleName:'STUDENT',accounts:rows}),{headers:{Authorization:'Bearer '+taskToken(s,0,2),'Content-Type':'application/json'},tags:{name:'bulk-account',phase:'mixed'},timeout:'120s',redirects:0});
 const ok=r.status>=200&&r.status<300&&json(r)?.success===true;
 bulkCount.add(1);bulkMs.add(r.timings.duration);bulkErrors.add(!ok);check(r,{'bulk import accepted':()=>ok});
 console.log('PERF_BULK '+JSON.stringify({prefix,start,end:Date.now(),count:500,ok,status:r.status,ms:r.timings.duration}));
 sleep(2);
}
export function media(s){
 begin();
 const auth=taskToken(s,2,3),start=Date.now();
 const r=http.post(api+'/cloudinaries/media',{file:http.file(encoding.b64decode(png[0]),'media.png','image/png'),folder:data.taskPrefix+'mixed-media'},{headers:{Authorization:'Bearer '+auth},tags:{name:'media-upload',phase:'mixed'},timeout:'120s',redirects:0});
 const id=json(r)?.data?.public_id,ok=r.status>=200&&r.status<300&&json(r)?.success===true&&typeof id==='string';
 mediaCount.add(1);mediaMs.add(r.timings.duration);mediaErrors.add(!ok);check(r,{'upload accepted':()=>ok});
 // Journal the ID before cleanup so an interrupted run retains recovery evidence.
 console.log('PERF_MEDIA '+JSON.stringify({id:typeof id==='string'?id:null,start,end:Date.now(),ok,status:r.status,ms:r.timings.duration}));
 if(typeof id==='string'){
  const d=http.del(api+'/cloudinaries/media',JSON.stringify({publicId:id,resourceType:'image'}),{headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},tags:{name:'media-cleanup'},timeout:'30s',redirects:0});
  const cleaned=d.status>=200&&d.status<300&&json(d)?.success===true;
  cleanupErrors.add(cleaned?0:1);console.log('PERF_MEDIA_CLEANUP '+JSON.stringify({id,cleaned,status:d.status}));
 }
 sleep(2);
}
export function handleSummary(result){
 const comparison=Object.fromEntries(names.map(n=>{
  const b=result.metrics['perf_'+n+'_baseline_duration']?.values?.['p(95)'],m=result.metrics['perf_'+n+'_mixed_duration']?.values?.['p(95)'];
  return [n,{baselineP95:b??null,mixedP95:m??null,growthPercent:b>0&&Number.isFinite(m)?(m-b)/b*100:null}];
 }));
 return {stdout:'PT-PERF001-06: review baseline/mixed JSON and UI/DB evidence\n',[__ENV.PERF_RESULT_FILE]:JSON.stringify({caseId:'PT-PERF001-06',phaseSeconds:{baseline:300,mixed:600},comparison,metrics:result.metrics},null,2)};
}
