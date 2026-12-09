const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const dotenv=require('dotenv');
dotenv.config({path:path.resolve('.env.test')});
const supported={
  'PT-PERF001-01':'perf001-01.js',
  'PT-PERF001-02':'perf001-02.js',
  'PT-PERF001-03':'perf001-03.js',
  'PT-PERF002-01':'perf002-01.js'
};
const all=Array.from([7,7,4,5,5],(n,i)=>Array.from({length:n},(_,j)=>'PT-PERF00'+(i+1)+'-'+String(j+1).padStart(2,'0'))).flat();
const args=process.argv.slice(2);
if(args.includes('--list')){
  for(const id of all)console.log(id,supported[id]?'script available; runtime not verified':'NOT IMPLEMENTED');
  process.exit(0);
}
const pos=args.indexOf('--case');
const id=pos>=0?args[pos+1]:null;
if(!id||!supported[id]){
  console.error('Select an implemented case: --case '+Object.keys(supported).join(' | '));
  console.error('Full suite is not implemented. Use --list for coverage. No unsupported case is reported as passed.');
  process.exit(2);
}
const url=(process.env.PERF_API_URL||process.env.BACKEND_URL||'http://127.0.0.1:3000/api/v1').replace(/\/$/,'');
let db;
try{db=new URL(process.env.DATABASE_URL||'');}catch{console.error('Missing test DATABASE_URL');process.exit(2);}
if(process.env.PERF_ALLOW_LOAD!=='YES'||!/^http:\/\/(?:localhost|127\.0\.0\.1):3000\/api\/v1$/.test(url)||
   !['localhost','127.0.0.1','[::1]'].includes(db.hostname)||db.port!=='5433'||db.pathname!=='/itest_test'){
  console.error('Explicit authorization and dedicated local test environment required.');process.exit(2);
}
if(process.env.DIRECT_URL && process.env.DIRECT_URL !== process.env.DATABASE_URL){console.error('DIRECT_URL mismatch');process.exit(2);}
const dataFile=path.resolve('fixtures/performance/.local/data.json');
if(!fs.existsSync(dataFile)){console.error('Run performance:seed first');process.exit(2);}
const runId=new Date().toISOString().replace(/[:.]/g,'-')+'-'+id;
const out=path.resolve('reports/performance',runId);
fs.mkdirSync(out,{recursive:true});
const env={...process.env,PERF_API_URL:url,PERF_DATA_FILE:dataFile,PERF_RESULT_FILE:path.join(out,'k6-summary.json'),PERF_PLAN_FILE:path.join(out,'search-plans.json')};
if(id==='PT-PERF001-03'){
  const prep=spawnSync(process.execPath,['--import','tsx','scripts/performance/search-plans.ts'],{env,stdio:'inherit'});
  if(prep.status!==0){console.error('Search reference/plan preparation failed');process.exit(prep.status??2);}
}
const git=(p)=>spawnSync('git',['-C',p,'rev-parse','HEAD'],{encoding:'utf8'}).stdout?.trim()||null;
fs.writeFileSync(path.join(out,'environment.json'),JSON.stringify({caseId:id,runId,startedAt:new Date().toISOString(),apiUrl:url,
  commits:{testing:git('.'),backend:git('../itest_be'),frontend:git('../itest_fe'),ai:git('../itest_ai')},
  limitations:['Resource telemetry is not collected automatically','Verify generator/server separation and baseline configuration before formal acceptance']},null,2));
const r=spawnSync('k6',['run',path.resolve('tests/performance/k6/load',supported[id])],{env,stdio:'inherit'});
const exists=fs.existsSync(env.PERF_RESULT_FILE);
fs.writeFileSync(path.join(out,'execution.json'),JSON.stringify({caseId:id,exitCode:r.status,signal:r.signal,
  metricsAvailable:exists,assessment:'REVIEW_REQUIRED',resourceMetrics:'NOT_COLLECTED',
  reason:'No automatic Sheet status: review all workbook criteria and resource evidence.'},null,2));
if(r.error)console.error('Cannot start k6:',r.error.message);
console.log('Evidence:',out);
process.exit(r.status??2);
