const fs=require('node:fs');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const dotenv=require('dotenv');
dotenv.config({path:path.resolve('.env.test')});
const {validateEnvironment}=require('../../config/performance/environment.cjs');
const examCases=require('../../config/performance/exam-cases.cjs');
const uiCases=require('../../config/performance/ui-cases.cjs');
const supported=require('../../config/performance/base-cases.cjs');
const mixedCases=require('../../config/performance/mixed-cases.cjs');
const all=Array.from([7,7,4,5,5],(n,i)=>Array.from({length:n},(_,j)=>'PT-PERF00'+(i+1)+'-'+String(j+1).padStart(2,'0'))).flat();
const args=process.argv.slice(2);
if(args.includes('--list')){
  for(const id of all)console.log(id,supported[id]?'script available; runtime not verified':examCases[id]?'exam workload available; evidence review required':uiCases[id]?'browser workload available; evidence review required':mixedCases[id]?'mixed workload available; evidence review required':'NOT IMPLEMENTED');
  process.exit(0);
}
const pos=args.indexOf('--case');
const id=pos>=0?args[pos+1]:null;
if(id&&mixedCases[id]){
  const r=spawnSync(process.execPath,['--import','tsx','scripts/performance/mixed-file-run.ts'],{stdio:'inherit',env:process.env});
  process.exit(r.status??2);
}
if(id&&uiCases[id]){
  const r=spawnSync(process.execPath,['--import','tsx','scripts/performance/ui-run.ts',id,...args.slice(pos+2)],{stdio:'inherit',env:process.env});
  process.exit(r.status??2);
}
if(id&&examCases[id]){
  const r=spawnSync(process.execPath,['--import','tsx','scripts/performance/exam-run.ts',id,...args.slice(pos+2)],{stdio:'inherit',env:process.env});
  process.exit(r.status??2);
}
if(!id||!supported[id]){
  console.error('Select one case: --case PT-PERFxxx-xx. Use --list for all 28 registered workloads.');
  console.error('Run cases sequentially with the required isolated fixture profile.');
  process.exit(2);
}
const selected=supported[id];
function execute(program,args,env){
  return new Promise(resolve=>{
    const p=spawn(program,args,{env,stdio:'inherit',windowsHide:true});
    p.once('error',e=>resolve({code:2,error:e.message}));
    p.once('close',(code,signal)=>resolve({code:code??2,signal}));
  });
}
async function main(){
  const {url,remote}=validateEnvironment();
  const dataFile=path.resolve('fixtures/performance/.local/data.json');
  if(!fs.existsSync(dataFile))throw new Error('Run performance:seed first');
  const fixture=JSON.parse(fs.readFileSync(dataFile,'utf8'));
  if(fixture.schemaVersion!==2||!selected.profiles.includes(fixture.profile))
    throw new Error('Wrong or outdated seed. Cleanup and seed one of: '+selected.profiles.join(', '));
  const runId=new Date().toISOString().replace(/[:.]/g,'-')+'-'+id;
  const out=path.resolve('reports/performance',runId);
  fs.mkdirSync(out,{recursive:true});
  const active=path.resolve('fixtures/performance/.local/active-run.json');
  fs.writeFileSync(active,JSON.stringify({runId,pid:process.pid}),{flag:'wx',mode:0o600});
  const env={...process.env,PERF_API_URL:url,PERF_DATA_FILE:dataFile,PERF_RESULT_FILE:path.join(out,'k6-summary.json'),
    PERF_PLAN_FILE:path.join(out,'search-plans.json'),PERF_METRICS_FILE:path.join(out,'resource-metrics.jsonl'),
    PERF_METRICS_STOP_FILE:path.join(out,'.metrics-stop'),PERF_METRICS_DURATION_SECONDS:'2700'};
  const record=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2));
  let metrics=null;
  let k6={code:2,error:'Not executed'};
  let collector=null;
  let failure=null;
  const workspace=spawnSync(process.execPath,['--import','tsx','scripts/setup-workspace.ts','--record'],{env,stdio:'inherit'});
  const versions=path.resolve('reports/setup/source-versions.json');
  if(workspace.status===0&&fs.existsSync(versions))fs.copyFileSync(versions,path.join(out,'source-versions.json'));
  const [ramp,steady,down]=selected.phases;
  record('environment.json',{caseId:id,runId,startedAt:new Date().toISOString(),apiUrl:url,profile:fixture.profile,
    remoteBackend:remote,phaseSeconds:{ramp,steady,down},sourceVersionsAvailable:workspace.status===0&&fs.existsSync(versions),
    resourceSource:remote?'external':process.env.PERF_BE_CONTAINER?'docker':process.env.PERF_BE_PID?'pid':'not configured',
    limitations:['Local Git checkout versions do not prove running service image revisions','Review separate-generator topology, clock synchronization and resource evidence']});
  try{
    const preflight=await execute(process.execPath,['--import','tsx','scripts/performance/preflight.ts'],env);
    if(preflight.code!==0)throw new Error('Test environment or fixture preflight failed');
    if(id==='PT-PERF001-03'){
      const prep=await execute(process.execPath,['--import','tsx','scripts/performance/search-plans.ts'],env);
      if(prep.code!==0)throw new Error('Search reference/plan preparation failed');
    }
    collector=execute(process.execPath,['--import','tsx','scripts/performance/metrics.ts'],env);
    k6=await execute('k6',['run',path.resolve('tests/performance/k6/load',selected.file)],env);
  }catch(e){failure=e instanceof Error?e.message:'Unknown error';}
  finally{
    fs.writeFileSync(env.PERF_METRICS_STOP_FILE,'stop');
    if(collector)metrics=await collector;
    fs.rmSync(env.PERF_METRICS_STOP_FILE,{force:true});
    fs.rmSync(active,{force:true});
  }
  let collected=null;
  if(fs.existsSync(env.PERF_METRICS_FILE)){
    try{collected=fs.readFileSync(env.PERF_METRICS_FILE,'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse).filter(r=>r.type==='summary').pop()||null;}catch{}
  }
  record('execution.json',{caseId:id,exitCode:k6.code,signal:k6.signal||null,error:failure||k6.error||null,
    metricsAvailable:fs.existsSync(env.PERF_RESULT_FILE),collectorExitCode:metrics?.code??null,
    resourceMetrics:collected||{status:'NOT_COLLECTED'},assessment:'REVIEW_REQUIRED',
    reason:'No automatic Sheet status: evaluate all workbook criteria, required evidence and runtime topology'});
  console.log('Evidence:',out);
  if(failure||k6.error)console.error(failure||k6.error);
  process.exitCode=failure?2:k6.code;
}
main().catch(e=>{console.error(e.message);process.exitCode=2;});
