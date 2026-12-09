import path from 'node:path';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {expect,type Page,type BrowserContext} from '@playwright/test';
import {PerformanceExamFixture} from '../../helpers/performance/exam-fixture';
import {launch,actorPage,apiLogin,api,openMonitor,delay,waitMarker,percentile} from '../../helpers/performance/browser';
import {openStream,eventStudent,type Stream,type StreamEvent} from '../../helpers/performance/sse';

type Transition={code:string;at:number;status:string;warnings:number};
type Actor={studentId:string;studentCode:string;sessionId:string;attemptId:string|null;username:string;password:string;accountId:string;role:string};
type Source={op:string;seq?:number;studentId:string;sessionId:string;attemptId:string;start:number;end:number;ok:boolean;status?:number};
function exec(program:string,args:string[],env:NodeJS.ProcessEnv){
 return new Promise<number>(resolve=>{const p=spawn(program,args,{env,stdio:'inherit',windowsHide:true});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
}
function journal(file:string):Source[]{
 if(!existsSync(file))return [];
 const rows:Source[]=[];
 for(const line of readFileSync(file,'utf8').split(/\r?\n/)){
  const i=line.indexOf('PERF_EVENT ');if(i<0)continue;try{const e=JSON.parse(line.slice(i+11));if(Number.isFinite(e.start))rows.push(e);}catch{}
 }
 return rows;
}
async function watch(page:Page,codes:string[]){
 await page.evaluate((codes:string[])=>{
  const w=window as any;w.__perfTransitions=[];w.__perfLongTasks=[];w.__perfFrame=[];w.__perfEventTiming=[];
  const set=new Set(codes),last=new Map<string,string>();
  const sample=()=>{
   const current=new Map<string,{status:string;warnings:number}>();
   for(const card of Array.from(document.querySelectorAll('.ant-card'))){
    const children=Array.from(card.querySelectorAll('span'));
    const code=children.map(n=>(n.textContent||'').trim()).find(t=>set.has(t));if(!code)continue;
    const tags=Array.from(card.querySelectorAll('.ant-tag')).map(n=>(n.textContent||'').trim());
    const status=tags.find(t=>['Đang làm bài','Đã hoàn thành','Đang tạm dừng','Mất kết nối','Chưa bắt đầu'].includes(t))||'';
    const warnings=Number(tags.join(' ').match(/Vi phạm:\s*(\d+)\s*lần/)?.[1]||0);
    if(status)current.set(code,{status,warnings});
   }
   for(const [code,v] of current){const value=JSON.stringify(v);if(last.get(code)!==value){w.__perfTransitions.push({code,at:Date.now(),...v});last.set(code,value);}}
  };
  new MutationObserver(sample).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true});sample();
  if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(l=>{for(const e of l.getEntries())w.__perfLongTasks.push({at:performance.timeOrigin+e.startTime,duration:e.duration});}).observe({type:'longtask',buffered:true});
  if(PerformanceObserver.supportedEntryTypes.includes('event'))new PerformanceObserver(l=>{for(const e of l.getEntries() as any[])w.__perfEventTiming.push({at:performance.timeOrigin+e.startTime,duration:e.duration,interactionId:e.interactionId});}).observe({type:'event',buffered:true,durationThreshold:16} as any);
  let previous=performance.now(),bucket={at:Date.now(),frames:0,slow:0,maxGap:0};
  const raf=(now:number)=>{const gap=now-previous;previous=now;bucket.frames++;bucket.slow+=gap>50?1:0;bucket.maxGap=Math.max(bucket.maxGap,gap);
   if(Date.now()-bucket.at>=1000){w.__perfFrame.push(bucket);bucket={at:Date.now(),frames:0,slow:0,maxGap:0};}requestAnimationFrame(raf);};
  requestAnimationFrame(raf);
 },codes);
}
async function readWatch(page:Page){return await page.evaluate(()=>{const w=window as any;return {transitions:w.__perfTransitions as Transition[],longTasks:w.__perfLongTasks,frames:w.__perfFrame,eventTiming:w.__perfEventTiming};});}
async function openAll<T,R>(items:T[],fn:(x:T,i:number)=>Promise<R>,batch=20){
 const out:R[]=[];for(let i=0;i<items.length;i+=batch)out.push(...await Promise.all(items.slice(i,i+batch).map((x,j)=>fn(x,i+j))));return out;
}
function matchSource(source:Source,actor:Actor,received:StreamEvent[],transitions:Transition[]){
 const eventType:Record<string,string>={join:'STUDENT_JOINED',fraud:'STUDENT_VIOLATION',submit:'STUDENT_SUBMITTED',reconnect:'ATTEMPT_RESUMED',warning:'WARNING'};
 const expected=eventType[source.op];
 const sse=received.find(e=>e.at>=source.start&&e.at<=source.end+15000&&e.type===expected&&(source.op==='warning'||eventStudent(e)===actor.studentId)&&(source.op!=='fraud'||e.data?.violationType==='TAB_SWITCHING'));
 const state:Record<string,string>={join:'Đang làm bài',submit:'Đã hoàn thành',reconnect:'Đang làm bài'};
 const ui=source.op==='warning'?null:transitions.find(t=>t.code===actor.studentCode&&t.at>=source.start&&t.at<=source.end+15000&&
  (source.op==='fraud'?t.warnings>=(source.seq??1):t.status===state[source.op]));
 return {studentId:actor.studentId,sessionId:actor.sessionId,op:source.op,seq:source.seq??0,sourceOk:source.ok,sourceStart:source.start,sseAt:sse?.at??null,uiAt:ui?.at??null,
  sseLatencyMs:sse?sse.at-source.start:null,displayLatencyMs:ui?ui.at-source.start:null};
}
async function disconnectTest(f:PerformanceExamFixture,data:any,base:string,page:Page,stream:Stream,out:string){
 const actors=data.actors as Actor[];
 const tokens=await openAll(actors,a=>apiLogin(base,a));
 const last=new Map<string,number>(),ttls=new Map<string,number>(),expired=new Map<string,number>();
 const sub=f.redis.duplicate();await sub.connect().catch(()=>{});
 const config=await f.redis.config('GET','notify-keyspace-events');
 const setting=String(config[1]??'');
 if(!setting.includes('E')||!(setting.includes('x')||setting.includes('A'))){sub.disconnect();throw Error('Redis keyevent expired listener not enabled in dedicated environment');}
 await sub.subscribe('__keyevent@0__:expired');
 sub.on('message',(_ch:string,key:string)=>{if(key.startsWith('exam:presence:'))expired.set(key.slice('exam:presence:'.length),Date.now());});
 let stop=false,cut=false;
 const heartbeat=async()=>{
  while(!stop){
   const begin=Date.now();
   await Promise.all(actors.map(async(a,i)=>{
    if(cut&&i<50)return;
    const r=await api(base,tokens[i],'/exam-attempts/'+a.attemptId+'/heartbeat');
    if(r.ok){last.set(a.attemptId!,r.end);if(!cut)ttls.set(a.attemptId!,await f.redis.pttl('exam:presence:'+a.attemptId));}
   }));
   await delay(5000-(Date.now()-begin));
  }
 };
 const job=heartbeat();
 try{
  await delay(12000);cut=true;
  const cutoff=Date.now();
  await delay(20000);
  const states=await f.db.examAttempt.findMany({where:{examSessionId:data.sessions[0].id},select:{examAttemptId:true,status:true}});
  const frauds=await f.db.fraudDetail.findMany({where:{examAttempt:{examSessionId:data.sessions[0].id},fraudType:'NETWORK_DISRUPTION'}});
  const watched=await readWatch(page);
  const samples=actors.slice(0,50).map(a=>{
   const key=a.attemptId!,e=expired.get(key),hb=last.get(key);
   const fraud=frauds.find(r=>r.examAttemptId===key&&r.occurredAt.getTime()>=(hb??cutoff));
   const sse=stream.events.find(ev=>ev.type==='ATTEMPT_DISCONNECTED'&&eventStudent(ev)===a.studentId&&ev.at>=(hb??cutoff));
   const ui=watched.transitions.find(t=>t.code===a.studentCode&&t.status==='Mất kết nối'&&t.at>=(hb??cutoff));
   return {studentId:a.studentId,attemptId:key,lastHeartbeat:hb??null,observedPttl:ttls.get(key)??null,expiredAt:e??null,detectedAt:fraud?.occurredAt.getTime()??null,sseAt:sse?.at??null,uiAt:ui?.at??null,
    expiryToUiMs:e&&ui?ui.at-e:null,heartbeatToExpiryMs:e&&hb?e-hb:null,status:states.find(s=>s.examAttemptId===key)?.status};
  });
  const control=actors.slice(50).map(a=>({studentId:a.studentId,status:states.find(s=>s.examAttemptId===a.attemptId)?.status,wrongUi:watched.transitions.some(t=>t.code===a.studentCode&&t.status==='Mất kết nối')}));
  const valid=samples.filter(s=>s.expiryToUiMs!==null).map(s=>s.expiryToUiMs!);
  const p95=percentile(valid);
  writeFileSync(path.join(out,'disconnect.json'),JSON.stringify({caseId:'PT-PERF005-03',cutoff,samples,control,p95ExpiryToUiMs:p95,redisNotificationSetting:setting,assessment:'REVIEW_REQUIRED'},null,2));
  const failures=samples.some(s=>s.status!=='DISCONNECTED'||s.expiredAt===null||s.sseAt===null||s.detectedAt===null||s.uiAt===null||s.observedPttl===null||s.observedPttl<8000||s.observedPttl>10500)||control.some(c=>c.status!=='IN_PROGRESS'||c.wrongUi);
  return failures||valid.length!==50||p95===null||p95>3000?1:0;
 }finally{stop=true;await job.catch(()=>{});await sub.unsubscribe('__keyevent@0__:expired').catch(()=>{});sub.disconnect();}
}
export async function monitorUi(id:string,out:string,base:string){
 const streams=id==='PT-PERF005-01',mixed=id==='PT-PERF005-02',disconnect=id==='PT-PERF005-03',interact=id==='PT-PERF005-04';
 const f=new PerformanceExamFixture();let created=false,load:Promise<number>|undefined,metrics:Promise<number>|undefined;
 const browser=await launch(),raw:Stream[]=[],contexts:BrowserContext[]=[];
 const stop=path.join(out,'.metrics-stop');
 try{
  await f.init();const data=await f.create(streams?[100,100]:[100],{join:mixed,teacherCount:streams?5:1});created=true;
  const teachers=data.teachers;
  const pages=await Promise.all(data.sessions.map(async(session,i)=>{
   const {context,page}=await actorPage(browser,teachers[i%teachers.length]);contexts.push(context);
   const requests:any[]=[],navigations:number[]=[];
   page.on('response',r=>{if(r.request().method()==='GET'&&new URL(r.url()).pathname.endsWith('/exam-attempts/exam-sessions/'+session.id))requests.push({at:Date.now(),status:r.status()});});
   page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations.push(Date.now());});
   if(interact)await context.tracing.start({screenshots:false,snapshots:true,sources:false});
   const monitor=await openMonitor(page,session);
   await watch(page,data.actors.filter(a=>a.sessionId===session.id).map(a=>a.studentCode));
   return {page,context,session,monitor,requests,navigations};
  }));
  const teacherTokens=await openAll(teachers,t=>apiLogin(base,t));
  const teacherStreams=await openAll(teachers,async(t,i)=>{const stream=await openStream(base,'/exam-sessions/'+data.sessions[i%data.sessions.length].id+'/events',teacherTokens[i],'teacher:'+i+':'+data.sessions[i%data.sessions.length].id);raw.push(stream);return stream;});
  if(streams){
   const actors=data.actors;
   const tokens=await openAll(actors,a=>apiLogin(base,a));
   // Add each stream immediately to cleanup list even if another one fails opening.
   await openAll(actors,async(a,i)=>{const s=await openStream(base,'/exam-sessions/'+a.sessionId+'/student-events/'+a.studentId,tokens[i],'student:'+a.studentId);raw.push(s);return s;});
  }
  if(disconnect)return await disconnectTest(f,data,base,pages[0].page,teacherStreams[0],out);
  const eventsFile=path.join(out,'events.log');
  const env={...process.env,PERF_API_URL:base,PERF_CASE_ID:id,PERF_DATA_FILE:f.manifest,PERF_RESULT_FILE:path.join(out,'k6-summary.json'),PERF_METRICS_FILE:path.join(out,'resource-metrics.jsonl'),PERF_METRICS_STOP_FILE:stop,PERF_METRICS_DURATION_SECONDS:'3000'};
  metrics=exec(process.execPath,['--import','tsx','scripts/performance/metrics.ts'],env);
  load=exec('k6',['run','--log-format','raw','--console-output',eventsFile,'tests/performance/k6/load/monitor-workload.js'],env);
  const started=await Promise.race([waitMarker(eventsFile,'PERF_START'),load.then(c=>{throw Error('Monitor workload ended early '+c);})]);
  const heap:any[]=[],details:any[]=[];
  if(interact){
   const item=pages[0];
   for(let minute=0;minute<15;minute++){
    await delay(started+minute*60000-Date.now());
    const sample=await item.page.evaluate(()=>{const m=(performance as any).memory;return {at:Date.now(),usedHeap:m?.usedJSHeapSize??null,totalHeap:m?.totalJSHeapSize??null};});heap.push(sample);
    const begin=Date.now();try{
     await item.monitor.detailTable();
     await expect(item.monitor.row(data.actors[minute].studentCode)).toBeVisible({timeout:15000});
     details.push({at:begin,ms:Date.now()-begin,ok:true});
     await item.page.getByRole('tab',{name:/Giám sát trực tiếp|Giám sát|Tổng quan/}).first().click({timeout:10000});
    }catch(e){details.push({at:begin,ok:false,error:e instanceof Error?e.message:'detail action failed'});}
   }
  }
  const k6Code=await load;
  await delay(3000);
  const sources=journal(eventsFile);
  const pageEvidence=await Promise.all(pages.map(async p=>({sessionId:p.session.id,...await readWatch(p.page),requests:p.requests,navigations:p.navigations})));
  if(interact){
   await pages[0].context.tracing.stop({path:path.join(out,'monitor-trace.zip')});
   const actual=pageEvidence[0],long=actual.longTasks.filter((v:any)=>v.at>=started&&v.at<=started+900000&&v.duration>200);
   const frames=actual.frames.filter((v:any)=>v.at>=started&&v.at<=started+900000);
   const frameRate=frames.length?frames.reduce((n:number,x:any)=>n+x.frames,0)/frames.length:null;
   writeFileSync(path.join(out,'monitor-ui.json'),JSON.stringify({caseId:id,k6Code,events:sources.filter(s=>s.op==='fraud').length,longTasksOver200:long,frames,averageSampledFps:frameRate,heap,details,requests:actual.requests,navigations:actual.navigations,rawEventTiming:actual.eventTiming,assessment:'REVIEW_REQUIRED',note:'rAF sampling and raw Event Timing; no fabricated INP. Review memory trend and UI trace.'},null,2));
   return k6Code||sources.filter(s=>s.op==='fraud'&&s.ok).length!==900||details.some(x=>!x.ok)?1:2;
  }
  const correlations=[];
  for(const source of sources.filter(s=>['join','fraud','submit','reconnect','warning'].includes(s.op))){
   const actor=data.actors.find(a=>a.studentId===source.studentId);if(!actor)continue;
   const transitions=pageEvidence.find(p=>p.sessionId===source.sessionId)?.transitions??[];
   const matching=source.op==='warning'?raw.filter(s=>s.id==='student:'+source.studentId):teacherStreams.filter(s=>s.id.endsWith(':'+source.sessionId));
   for(const stream of matching)correlations.push({...matchSource(source,actor,stream.events,transitions),stream:stream.id});
  }
  let closeStart:number|null=null;
  if(streams){
   closeStart=Date.now();
   const admin=await apiLogin(base,data.admin);
   const closed=await Promise.all(data.sessions.map(s=>api(base,admin,'/exam-sessions/'+s.id+'/close','POST',undefined,600000)));
   if(closed.some(r=>!r.ok))throw Error('Session close failed');
   await Promise.race([Promise.all(raw.map(s=>s.done)),delay(20000)]);
  }
  const stats=Object.fromEntries(['join','fraud','submit','reconnect','warning'].map(op=>{
   const rows=correlations.filter(x=>x.op===op);
   const sse=rows.map(x=>x.sseLatencyMs).filter((x):x is number=>x!==null);
   const ui=rows.map(x=>x.displayLatencyMs).filter((x):x is number=>x!==null);
   return [op,{expected:rows.length,sseSamples:sse.length,uiSamples:ui.length,p95Sse:percentile(sse),p95Ui:percentile(ui)}];
  }));
  const ended=raw.map(s=>({id:s.id,openedAt:s.openedAt,closedAt:s.closedAt,error:s.error,events:s.events.length}));
  const failures=[];
  const expected=streams?{fraud:200,warning:200}:{join:100,fraud:300,reconnect:20,submit:100};
  for(const [op,count] of Object.entries(expected))if(sources.filter(s=>s.op===op&&s.ok).length!==count)failures.push('Wrong source count: '+op);
  for(const [op,v] of Object.entries(stats)){
   if(!v.expected)continue;
   if(v.sseSamples!==v.expected||v.p95Sse===null||v.p95Sse>3000)failures.push('SSE missing/slow: '+op);
   if(op!=='warning'&&(v.uiSamples!==v.expected||v.p95Ui===null||v.p95Ui>3000))failures.push('UI missing/slow: '+op);
  }
  if(streams&&(!closeStart||ended.some(s=>s.closedAt===null||s.closedAt<closeStart||s.error)))failures.push('Dropped or unclosed streams');
  writeFileSync(path.join(out,'monitor-events.json'),JSON.stringify({caseId:id,k6Code,stats,correlations,streams:ended,closeStart,failures,assessment:'REVIEW_REQUIRED',note:'Teacher and targeted student channels use different event types. Browser observers add separate streams. Inspect repeated event matching and UI refresh latency.'},null,2));
  return k6Code||failures.length?1:2;
 }finally{
  if(load)await load.catch(()=>2);
  writeFileSync(stop,'stop');if(metrics)await metrics.catch(()=>2);
  raw.forEach(s=>s.abort());await Promise.allSettled(raw.map(s=>s.done));
  await Promise.allSettled(contexts.map(c=>c.close()));await browser.close();
  try{if(created)await f.cleanup();}finally{await f.disconnect();}
 }
}
