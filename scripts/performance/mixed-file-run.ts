import * as dotenv from 'dotenv';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {PerformanceExamFixture} from '../../helpers/performance/exam-fixture';
import {launch,actorPage,waitMarker,apiLogin,api} from '../../helpers/performance/browser';
import {png10MiB,validatePng} from '../../helpers/performance/files';
import {importSpec,prepareImport,measureImport,verifyImport} from './import-run';
dotenv.config({path:path.resolve('.env.test')});
const {validateEnvironment}=require('../../config/performance/environment.cjs');
function execute(cmd:string,args:string[],env:NodeJS.ProcessEnv){
 return new Promise<number>(resolve=>{const p=spawn(cmd,args,{env,stdio:'inherit',windowsHide:true});p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));});
}
function events(log:string,marker:string):any[]{
 return log.split(/\r?\n/).filter(l=>l.includes(marker+' ')).flatMap(l=>{try{return [JSON.parse(l.slice(l.indexOf(marker+' ')+marker.length+1))];}catch{return [];}});
}
async function main(){
 const {url}=validateEnvironment();
 if(process.env.PERF_ALLOW_TEST_STORAGE!=='YES')throw Error('Confirm dedicated test storage with PERF_ALLOW_TEST_STORAGE=YES');
 const dir=path.resolve('fixtures/performance/.local'),seed=path.join(dir,'data.json'),active=path.join(dir,'active-run.json');
 if(!existsSync(seed))throw Error('Seed lookup-5000 first');
 const lookup=JSON.parse(readFileSync(seed,'utf8'));
 if(lookup.profile!=='lookup-5000'||lookup.schemaVersion!==2)throw Error('Use lookup-5000 seed');
 const out=path.resolve('reports/performance',new Date().toISOString().replace(/[:.]/g,'-')+'-PT-PERF001-06');
 mkdirSync(out,{recursive:true});writeFileSync(active,JSON.stringify({id:'PT-PERF001-06',pid:process.pid}),{flag:'wx',mode:0o600});
 const fixture=new PerformanceExamFixture(),mixed=path.join(dir,'mixed-data.json'),png=path.join(dir,'mixed-media.png'),stop=path.join(out,'.metrics-stop'),journal=path.join(out,'events.log');
 let created=false,browser:Awaited<ReturnType<typeof launch>>|undefined,job:Promise<number>|undefined,collector:Promise<number>|undefined;
 let ui:any=null,error:string|null=null,code=2,bulk:any[]=[],media:any[]=[],cleanup:any[]=[],recovery:any[]=[],data:any=null;
 try{
  const initial=await execute(process.execPath,['--import','tsx','scripts/performance/preflight.ts'],{...process.env,PERF_API_URL:url,PERF_DATA_FILE:seed});
  if(initial)throw Error('Lookup preflight failed');
  await fixture.init();data=await fixture.create([1],{join:true});created=true;
  const a=await fixture.db.account.findUniqueOrThrow({where:{accountId:data.admin.accountId}});
  const taskUsers=Array.from({length:5},(_,i)=>({accountId:randomUUID(),username:data.prefix+'task-admin-'+i,password:data.admin.password,role:'ADMIN'}));
  await fixture.db.$transaction([
   fixture.db.account.createMany({data:taskUsers.map(u=>({accountId:u.accountId,username:u.username,password:a.password,type:'LOCAL',status:'ACTIVE',roleId:a.roleId}))}),
   fixture.db.profile.createMany({data:taskUsers.map(u=>({accountId:u.accountId,fullName:u.username,faceEmbedding:[]}))})
  ]);
  writeFileSync(png,png10MiB());validatePng(png);
  writeFileSync(mixed,JSON.stringify({...lookup,taskUsers,taskPrefix:data.prefix,pngPath:png}),{mode:0o600,flag:'wx'});
  browser=await launch();const {page}=await actorPage(browser,data.admin),spec=importSpec('accounts',data,'ui');
  const dialog=await prepareImport(page,'accounts',data);
  const env={...process.env,PERF_API_URL:url,PERF_DATA_FILE:mixed,PERF_RESULT_FILE:path.join(out,'k6-summary.json'),PERF_METRICS_FILE:path.join(out,'resource-metrics.jsonl'),PERF_METRICS_STOP_FILE:stop,PERF_METRICS_DURATION_SECONDS:'2700'};
  collector=execute(process.execPath,['--import','tsx','scripts/performance/metrics.ts'],env);
  job=execute('k6',['run','--log-format','raw','--console-output',journal,'tests/performance/k6/load/mixed-file-workload.js'],env);
  try{
   const start=await Promise.race([waitMarker(journal,'PERF_MIX_START'),job.then(()=>{throw Error('Workload ended before mixed UI synchronization');})]);
   const row=await measureImport(page,dialog,spec,data),mismatches=await verifyImport(fixture,spec);
   ui={...row,mismatches,verifiedRows:500-mismatches.length,mixedStart:start,withinMixedWindow:row.start>=start&&row.end<=start+600000};
  }catch(e){ui={ok:false,error:e instanceof Error?e.message:'UI import failed'};}
  code=await job;
  const log=existsSync(journal)?readFileSync(journal,'utf8'):'';
  bulk=events(log,'PERF_BULK');media=events(log,'PERF_MEDIA');cleanup=events(log,'PERF_MEDIA_CLEANUP');
  for(const row of bulk){
   if(typeof row.prefix!=='string'||!row.prefix.startsWith(data.prefix+'mix-'))throw Error('Invalid bulk journal namespace');
   const spec={kind:'accounts',rows:Array.from({length:500},(_,i)=>({username:row.prefix+i,code:row.prefix+'SV'+i}))};
   row.mismatches=await verifyImport(fixture,spec);row.verifiedRows=500-row.mismatches.length;
  }
  const cleaned=new Set(cleanup.filter(x=>x.cleaned).map(x=>x.id));
  const auth=await apiLogin(url,data.admin);
  for(const row of media)if(typeof row.id==='string'&&!cleaned.has(row.id)){
   try{const r=await api(url,auth,'/cloudinaries/media','DELETE',{publicId:row.id,resourceType:'image'});recovery.push({id:row.id,ok:r.ok,status:r.status});}catch{recovery.push({id:row.id,ok:false});}
  }
 }catch(e){error=e instanceof Error?e.message:'Mixed workload failed';}
 finally{
  if(job)code=await job;
  writeFileSync(stop,'stop');if(collector)await collector;
  rmSync(stop,{force:true});
  if(browser)await browser.close();
  const log=existsSync(journal)?readFileSync(journal,'utf8'):'';
  if(!bulk.length)bulk=events(log,'PERF_BULK');if(!media.length)media=events(log,'PERF_MEDIA');if(!cleanup.length)cleanup=events(log,'PERF_MEDIA_CLEANUP');
  const cleaned=new Set([...cleanup.filter(x=>x.cleaned),...recovery.filter(x=>x.ok)].map(x=>x.id));
  const cleanupPending=media.filter(x=>x.id&&!cleaned.has(x.id)).map(x=>x.id);
  const validUi=!!ui?.ok&&ui.finalVisible&&ui.progressObserved&&ui.ms<=60000&&ui.payloadCount===500&&ui.verifiedRows===500&&ui.withinMixedWindow;
  writeFileSync(path.join(out,'mixed-summary.json'),JSON.stringify({caseId:'PT-PERF001-06',k6ExitCode:code,error,ui,validUi,bulk,media,cleanup,recovery,cleanupPending,assessment:'REVIEW_REQUIRED',proposed:'Mixed p95 increase <=30%; see k6-summary.json'},null,2));
  try{if(created)await fixture.cleanup();}finally{await fixture.disconnect();rmSync(mixed,{force:true});rmSync(png,{force:true});rmSync(active,{force:true});}
  console.log('Evidence:',out);
  process.exitCode=error?2:code||!validUi||!bulk.length||!media.length||bulk.some(r=>!r.ok||r.verifiedRows!==500)||media.some(r=>!r.ok)||cleanupPending.length?1:2;
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=2;});
