'use strict';
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const yes = (env, key) => env[key] === 'yes';
const job = (name, group, ids, flags = {}, extra = {}) => ({ name, group, ids, flags, ...extra });
const jobs = [
  job('postgres', 'db-fault', ['ACC001-05','ACC002-05','ACC005-05','ACC006-05','ACC008-05','SES002-05','SES003-05','QST001-05','QST002-05','QST003-05','EXM001-05','REG002-03: PostgreSQL'], {SES_DB_FAULT:'yes'}, {docker:'postgres', fault:true}),
  job('redis', 'redis-fault', ['ATT003-04','ATT007-05','MON002-03'], {ATT_INFRA_FAULT:'yes'}, {docker:'redis', fault:true}),
  job('redis-draft-log', 'redis-fault', ['ATT004-04'], {ATT_INFRA_FAULT:'yes'}, {docker:'redis', fault:true, files:['ATT_BACKEND_LOG']}),
  job('redis-room', 'redis-fault', ['ROM003-06'], {ROM_REDIS_FAULT:'yes'}, {docker:'redis', fault:true}),
  job('transaction', 'transaction', ['ROM002-05','RES001-05','RES003-04'], {ROM_DB_TRIGGER:'yes',RES_DB_TRIGGER:'yes'}, {fault:true}),
  job('face-att-join', 'ai', ['ATT001-03'], {ATT_REAL_FACE_INTEGRATION:'yes'}, {ai:'real', faceConsent:true, files:[]}),
  job('storage-security-pdf', 'storage', ['SEC005-01'], {SEC_STORAGE_INTEGRATION:'yes'}, {external:true, storage:true}),
  job('face-join', 'ai', ['SES003-01'], {}, {ai:'real', files:['SES_FACE_OK','SES_FACE_OTHER'], embeddings:['SES_FACE_EMBEDDING']}),
  job('face-mismatch', 'ai', ['MON002-02'], {FACE_WORKER_INTEGRATION:'yes'}, {ai:'real', files:['MON_FACE_OTHER'], embeddings:['MON_FACE_EMBEDDING']}),
  job('face-retention', 'ai', ['SEC007-01'], {FACE_WORKER_INTEGRATION:'yes'}, {ai:'outcome', files:['SEC_FACE_FILE'], embeddings:['SEC_FACE_EMBEDDING'], required:['SEC_FACE_OUTCOME']}),
  job('face-ai-500', 'ai', ['ROM001-04'], {ROM_AI_500:'yes'}, {ai:'stub-500', files:['ROM_FACE_FILE'], embeddings:['ROM_FACE_EMBEDDING']}),
  job('storage-pdf', 'storage', ['EXM002-02'], {EXM_STORAGE_INTEGRATION:'yes'}, {external:true, storage:true, files:['EXM_PDF_FIXTURE']}),
  job('storage-validation', 'storage', ['EXM002-03'], {EXM_STORAGE_INTEGRATION:'yes'}, {external:true, storage:true}),
  job('storage-expiry', 'storage', ['EXM002-04'], {EXM_STORAGE_INTEGRATION:'yes'}, {external:true, storage:true, files:['EXM_PDF_FIXTURE'], expiry:true}),
  job('storage-missing', 'storage', ['EXM002-05'], {EXM_STORAGE_FAULT:'yes'}, {external:true, storage:true}),
  job('gemini-small', 'gemini', ['EXM004-01'], {EXM_AI_INTEGRATION:'yes'}, {external:true, files:['EXM_SMALL_PDF']}),
  job('gemini-long', 'gemini', ['EXM004-02'], {EXM_AI_INTEGRATION:'yes'}, {external:true, required:['EXM_LONG_PDF_URL']}),
  job('gemini-expired', 'gemini', ['EXM004-03'], {EXM_AI_INTEGRATION:'yes'}, {external:true, required:['EXM_EXPIRED_PDF_URL']}),
  job('gemini-fault', 'gemini', ['EXM004-04'], {EXM_AI_FAULT:'yes'}, {external:true, required:['EXM_AI_FAULT_URL']}),
  job('gemini-save', 'gemini', ['EXM004-05'], {EXM_AI_INTEGRATION:'yes'}, {files:['EXM_PARSED_JSON']}),
  job('cloudinary', 'cloudinary', ['QST004-01','QST004-03'], {QST_CLOUDINARY_INTEGRATION:'yes'}, {external:true}),
  job('cloudinary-fault', 'cloudinary', ['QST004-05','QST004-06'], {QST_CLOUDINARY_FAULT:'yes'}, {external:true}),
  job('load-room', 'load', ['ROM003-05'], {ROM_LOAD_100:'yes'}, {load:true}),
  job('load-bulk', 'load', ['PERF001-02'], {PERF_BULK_500:'yes'}, {load:true}),
  job('load-close', 'load', ['PERF004-02'], {PERF_CLOSE_200:'yes'}, {load:true}),
  job('evidence-draft', 'evidence', ['PERF002-02'], {PERF_EXTERNAL_EVIDENCE:'yes'}, {evidence:'DRAFT', files:['PERF_DRAFT_OK_JSONL']}),
  job('evidence-submit', 'evidence', ['PERF004-01'], {PERF_EXTERNAL_EVIDENCE:'yes'}, {evidence:'SUBMIT', files:['PERF_SUBMIT_OK_JSONL']}),
  job('oauth', 'oauth', ['ACC001-02','ACC004-01','ACC004-02','ACC004-03'], {INTEGRATION_OAUTH_HARNESS:'yes'}, {fault:true}),
  job('count-failure', 'harness', ['RES004-04'], {INTEGRATION_COUNT_HARNESS:'yes'}, {fault:true}),
  job('sse-browser', 'browser', ['MON001-04','MON001-05'], {INTEGRATION_BROWSER_HARNESS:'yes'}, {browser:true}),
  job('registered-only', 'business', ['REG004-02'], {REG_REGISTERED_ONLY_CONFIRMED:'yes'}, {business:true}),
];
const hardBlocked = [];

const aliases = {
  fault: ['db-fault','redis-fault','transaction'],
  external: ['storage','gemini','cloudinary'],
  harness: ['harness','oauth','browser'],
};
const groups = ['all','fault','db-fault','redis-fault','transaction','ai','external','storage','gemini','cloudinary','load','evidence','business','harness','oauth','browser'];
const flags = [...new Set(['ACC_DB_FAULT', ...jobs.flatMap(j => Object.keys(j.flags))])];
const escape = s => s.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
const pattern = j => j.ids.map(id => 'IT-' + escape(id) + (id.includes(':') ? '' : '(?![0-9])')).join('|');
const fullIds = j => j.ids.map(id => 'IT-' + id);
function selected(group, only) {
  if (!groups.includes(group)) throw Error('Unknown group: ' + group);
  const list = jobs.filter(j => group === 'all' || j.group === group || aliases[group]?.includes(j.group));
  if (!only) return list;
  const hit = list.filter(j => j.name === only);
  if (!hit.length) throw Error('Unknown --only job for this group: ' + only);
  return hit;
}
function local(env) {
  const db = new URL(env.DATABASE_URL || '');
  const api = new URL(env.BACKEND_URL || '');
  const redis = new URL(env.REDIS_URL || '');
  const loop = u => ['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  if (!loop(db) || db.port !== '5433' || db.pathname !== '/itest_test' ||
      !['postgresql:','postgres:'].includes(db.protocol) ||
      !loop(api) || api.port !== '3000' || api.pathname.replace(/\/$/,'') !== '/api/v1' || api.protocol !== 'http:' ||
      !loop(redis) || redis.port !== '6380' || redis.protocol !== 'redis:' || !['','/','/0'].includes(redis.pathname))
    throw Error('Use dedicated local PostgreSQL 5433/itest_test, Backend 3000/api/v1 and Redis 6380.');
  if (env.DIRECT_URL && new URL(env.DIRECT_URL).href !== db.href) throw Error('DIRECT_URL must match DATABASE_URL.');
}
function dockerCheck(kind) {
  const name = kind === 'postgres' ? 'itest_test_postgres' : 'itest_test_redis';
  const port = kind === 'postgres' ? '5432/tcp' : '6379/tcp';
  const hostPort = kind === 'postgres' ? '5433' : '6380';
  const result = spawnSync('docker',['inspect',name],{encoding:'utf8',timeout:10000});
  if (result.status !== 0) throw Error('Cannot inspect test container ' + name);
  const c = JSON.parse(result.stdout)[0];
  if (c.Name !== '/' + name || !c.State?.Running || c.State?.Paused ||
      !c.NetworkSettings?.Ports?.[port]?.some(p => p.HostPort === hostPort) ||
      (kind === 'postgres' && !c.Config?.Env?.includes('POSTGRES_DB=itest_test')))
    throw Error('Test container not verified/running: ' + name);
}
function fileExists(value) {
  try { return Boolean(value) && fs.statSync(path.resolve(root,value)).isFile(); } catch { return false; }
}
function embeddingExists(value) {
  if (!fileExists(value)) return false;
  try { const a=JSON.parse(fs.readFileSync(path.resolve(root,value),'utf8')); return Array.isArray(a) && a.length===128 && a.every(Number.isFinite); } catch { return false; }
}
function socketReady(port) {
  return new Promise(resolve => {
    const s = net.createConnection({host:'localhost',port});
    const finish = ready => { s.destroy(); resolve(ready); };
    s.setTimeout(2500); s.once('connect',()=>finish(true)); s.once('error',()=>finish(false)); s.once('timeout',()=>finish(false));
  });
}
async function readiness(env) {
  const ports = [5433,6380,3000];
  const results = await Promise.all(ports.map(socketReady));
  const reasons = ports.filter((_,i)=>!results[i]).map(p=>'Local service not reachable on port '+p);
  if (reasons.length) return reasons;
  if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD) return ['Configure the dedicated test admin credentials in .env.test.'];
  try {
    const response = await fetch(env.BACKEND_URL.replace(/\/$/,'')+'/auth/login',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({username:env.ADMIN_USERNAME,password:env.ADMIN_PASSWORD}),
      redirect:'error',signal:AbortSignal.timeout(5000)
    });
    if (!response.ok) return ['Backend login readiness failed: HTTP '+response.status];
    const payload=await response.json();
    if (!(payload.data?.accessToken || payload.accessToken)) return ['Backend login readiness: missing access token'];
    return [];
  } catch { return ['Backend login readiness failed: service unavailable or timed out']; }
}
async function waitForRecovery(env, kind) {
  const deadline=Date.now()+30000;
  let reasons=[];
  do {
    reasons=[];
    if(kind) { try { dockerCheck(kind); } catch(e) { reasons.push(e.message); } }
    if(!reasons.length) reasons=await readiness(env);
    if(!reasons.length) return [];
    if(Date.now()<deadline) await new Promise(resolve=>setTimeout(resolve,1000));
  } while(Date.now()<deadline);
  return reasons;
}
function checks(j, env, be, group) {
  const reasons = [];
  const need = (condition, message) => { if (!condition) reasons.push(message); };
  if (group === 'all' && j.fault) need(yes(env,'INTEGRATION_ALLOW_FAULT'),'Set INTEGRATION_ALLOW_FAULT=yes for all (stops/pauses test containers or injects DB faults).');
  if (group === 'all' && j.load) need(yes(env,'INTEGRATION_ALLOW_LOAD'),'Set INTEGRATION_ALLOW_LOAD=yes for all (creates large fixtures).');
  if (j.external) need(yes(env,'INTEGRATION_ALLOW_EXTERNAL'),'Set INTEGRATION_ALLOW_EXTERNAL=yes only after verifying dedicated cloud credentials/resources.');
  // BR-REG-004-04 was confirmed by the project requester; the business job opts in automatically.
  for (const key of j.required || []) need(Boolean(env[key]),'Missing '+key);
  if(j.name==='gemini-long'&&env.EXM_LONG_PDF_URL){
    try{
      const url=new URL(env.EXM_LONG_PDF_URL),storage=new URL(be.SUPABASE_URL||'');
      const prefix='/storage/v1/object/sign/'+encodeURIComponent(be.SUPABASE_STORAGE_BUCKET_EXAM||'')+'/exams/';
      const key=url.pathname.slice(prefix.length);
      need(['http:','https:'].includes(url.protocol)&&url.origin===storage.origin&&!url.username&&!url.password&&!url.hash&&
        url.pathname.startsWith(prefix)&&/^[0-9a-f-]{36}\.pdf$/i.test(key)&&Boolean(url.searchParams.get('token')),
        'EXM_LONG_PDF_URL must be a signed URL for the dedicated Backend exam bucket at exams/<uuid>.pdf; regenerate it with integration:fixtures:cloud');
    }catch{need(false,'EXM_LONG_PDF_URL is not a valid signed URL for the configured Backend exam bucket');}
  }
  for (const key of j.evidence && yes(env,'INTEGRATION_GENERATE_K6_EVIDENCE') ? [] : j.files || []) need(fileExists(env[key]),'Missing/unreadable file '+key);
  if(j.evidence&&yes(env,'INTEGRATION_GENERATE_K6_EVIDENCE')) {
    need(env.PERF_ALLOW_LOAD==='YES','Set PERF_ALLOW_LOAD=YES only for dedicated test workloads');
    need(yes(env,'INTEGRATION_ALLOW_EVIDENCE'),'Set INTEGRATION_ALLOW_EVIDENCE=yes for real k6 evidence generation');
  }
  for (const key of j.embeddings || []) need(embeddingExists(env[key]),'Missing/invalid 128-value embedding '+key);
  if (j.ai) {
    const mode = env.INTEGRATION_AI_MODE || 'real';
    const expected = j.ai === 'outcome' ? (env.SEC_FACE_OUTCOME === 'failed' ? 'stub-500' : 'real') : j.ai;
    if(j.ai === 'outcome') need(['completed','failed'].includes(env.SEC_FACE_OUTCOME),'SEC_FACE_OUTCOME must be completed or failed; run both controlled modes separately.');
    need(mode === expected,'Requires INTEGRATION_AI_MODE='+expected+' and Backend configured for that controlled AI state.');
    if(expected === 'stub-500') need(yes(env,'INTEGRATION_AI_STUB_CONFIRMED'),'Confirm the dedicated AI stub returns HTTP 500; set INTEGRATION_AI_STUB_CONFIRMED=yes.');
  }
  if(j.faceConsent){
    need(yes(env,'INTEGRATION_ALLOW_FACE_FIXTURES'),'Set INTEGRATION_ALLOW_FACE_FIXTURES=yes only for approved fixtures');
    need(be.PROJECT_STAGE==='test','Backend PROJECT_STAGE=test required');
    try {
      const ai=new URL(env.AI_FACE_URL||'http://localhost:8000');
      need(ai.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(ai.hostname)&&ai.port==='8000'&&!ai.username&&!ai.password&&!ai.search&&!ai.hash,'Dedicated local real AI on port 8000 required');
    } catch { need(false,'Invalid AI_FACE_URL'); }
    for(const name of ['face_register.jpg','face_other.jpg','face_ok.jpg'])need(fileExists('fixtures/face/'+name),'Missing approved fixture '+name);
  }
  if (j.storage) {
    for(const key of ['EXM_TEST_STORAGE_BUCKET','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY']) need(Boolean(env[key]),'Missing '+key);
    need(Boolean(be.SUPABASE_STORAGE_BUCKET_EXAM) && env.EXM_TEST_STORAGE_BUCKET === be.SUPABASE_STORAGE_BUCKET_EXAM,'Backend .env must target EXM_TEST_STORAGE_BUCKET.');
    need(Boolean(be.SUPABASE_URL) && env.SUPABASE_URL === be.SUPABASE_URL,'Backend and test Supabase URL must match.');
    need(Boolean(be.SUPABASE_SERVICE_ROLE_KEY) && env.SUPABASE_SERVICE_ROLE_KEY === be.SUPABASE_SERVICE_ROLE_KEY,'Backend and test Supabase credentials must match.');
  }
  if(j.name==='storage-security-pdf')need(be.PROJECT_STAGE==='test','Backend PROJECT_STAGE=test required for storage');
  if(j.expiry) need(env.SUPABASE_SIGNED_URL_EXPIRES_IN==='60' && be.SUPABASE_SIGNED_URL_EXPIRES_IN==='60','Set signed URL expiry to 60 in both Backend and test environment; restart Backend.');
  if (j.evidence && !yes(env,'INTEGRATION_GENERATE_K6_EVIDENCE')) {
    const key='PERF_'+j.evidence+'_SESSION_ID';
    need(yes(env,'INTEGRATION_ALLOW_EVIDENCE'),'Set INTEGRATION_ALLOW_EVIDENCE=yes; draft evidence closes its selected session.');
    need(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(env[key]||''),'Set dedicated session UUID '+key);
    need(!env.PERF_DRAFT_SESSION_ID || !env.PERF_SUBMIT_SESSION_ID || env.PERF_DRAFT_SESSION_ID!==env.PERF_SUBMIT_SESSION_ID,'Draft and submit evidence must use separate sessions.');
  }
  if(j.docker && !reasons.length) { try { dockerCheck(j.docker); } catch(e) { reasons.push(e.message); } }
  return reasons;
}
function cleanEnv(env) {
  const child={...env};
  // Explicit false/empty values prevent Jest dotenv setup from re-enabling gates.
  for(const k of flags) child[k]='no';
  for(const k of ['SES_FACE_OK','SES_FACE_OTHER','SES_FACE_EMBEDDING']) child[k]='';
  return child;
}
function childEnv(env,j) {
  const child={...cleanEnv(env),...j.flags};
  if(j.name==='face-join') for(const k of ['SES_FACE_OK','SES_FACE_OTHER','SES_FACE_EMBEDDING']) child[k]=env[k];
  if(j.evidence) child.PERF_EVIDENCE_SESSION_ID=env['PERF_'+j.evidence+'_SESSION_ID'];
  return child;
}
function parseReport(report,j,exit) {
  const assertions=(report.testResults||[]).flatMap(s=>s.assertionResults||[]);
  const matches=j?assertions.filter(a=>new RegExp(pattern(j)).test(a.fullName||a.title)):assertions;
  const tests=matches.map(a=>({name:a.fullName||a.title,status:a.status}));
  const passed=tests.filter(a=>a.status==='passed').length;
  const failed=tests.filter(a=>a.status==='failed').length;
  const skipped=tests.filter(a=>!['passed','failed'].includes(a.status)).length;
  const missing=j?j.ids.filter(id=>!tests.some(a=>new RegExp('IT-'+escape(id)+(id.includes(':')?'':'(?![0-9])')).test(a.name)&&['passed','failed'].includes(a.status))):[];
  const mismatch=j && passed+failed!==j.ids.length;
  return {status:exit!==0||failed||report.success===false?'FAILED':missing.length||mismatch||!passed?'BLOCKED':'PASSED',passed,failed,skipped,missing:missing.map(id=>'IT-'+id),tests};
}
function suitePaths(j) {
  return [...new Set(j.ids.map(id=>{
    const module=id.slice(0,3).toLowerCase();
    const folder=module==='sec'?'nfr-sec':module==='per'?'nfr-perf':module;
    const suite=id.split('-')[0].toLowerCase();
    return 'tests/integration/'+folder+'/'+suite+'.spec.ts';
  }))];
}
function runJest(env,j,dir) {
  const name=j?.name||'default';
  const output=path.join(dir,name+'.jest.json');
  const args=[path.join(root,'node_modules/jest/bin/jest.js'),'--config','config/jest/jest.integration.config.ts','--runInBand','--json','--outputFile',output];
  if(j) {
    // Load only suites containing selected cases; other test files are not imported.
    const files=suitePaths(j);
    for(const file of files) if(!fs.existsSync(path.join(root,file))) return {name,status:'FAILED',reason:'Missing suite '+file,ids:fullIds(j)};
    args.push('--testNamePattern',pattern(j),'--runTestsByPath',...files);
  }
  console.log('\n[integration] '+name);
  const result=spawnSync(process.execPath,args,{cwd:root,env,stdio:'inherit'});
  if(result.error || !fs.existsSync(output)) return {name,status:'FAILED',exitCode:result.status,reason:'Jest did not produce a report',ids:j?fullIds(j):[]};
  try { return {name,ids:j?fullIds(j):[],...(j?.name==='face-retention'?{variant:env.SEC_FACE_OUTCOME,coverage:'ONE_OF_TWO_REQUIRED_OUTCOMES'}:{}),exitCode:result.status,report:path.basename(output),...parseReport(JSON.parse(fs.readFileSync(output,'utf8')),j,result.status)}; }
  catch { return {name,status:'FAILED',reason:'Cannot parse Jest JSON',ids:j?fullIds(j):[]}; }
}
function runEvidenceWorkload(env,j,dir) {
  const name=j.name, caseId=j.evidence==='DRAFT'?'PT-PERF002-06':'PT-PERF004-02';
  const out=path.join(dir,name+'.workload.json');
  const run=spawnSync(process.execPath,['--import','tsx','scripts/performance/exam-run.ts',caseId,'--integration-evidence'],{
    cwd:root,env:{...cleanEnv(env),INTEGRATION_EVIDENCE_RESULT:out,PERF_API_URL:env.BACKEND_URL},stdio:'inherit',windowsHide:true
  });
  if(!fs.existsSync(out))return {name,ids:fullIds(j),status:'BLOCKED',performanceExitCode:run.status,reason:'Real k6 workflow did not produce Integration evidence'};
  try{
    const evidence=JSON.parse(fs.readFileSync(out,'utf8'));
    if(evidence.testId!==fullIds(j)[0]||!fileExists(evidence.report))throw Error('Invalid report');
    const report=JSON.parse(fs.readFileSync(evidence.report,'utf8'));
    const result=parseReport(report,j,evidence.jestExitCode);
    // Keep performance acceptance separate; do not infer it from the integrity assertion.
    return {name,ids:fullIds(j),...result,performanceExitCode:run.status,evidence: path.relative(root,evidence.evidence),report:path.relative(root,evidence.report),acknowledged:evidence.acknowledged,failedRequests:evidence.failed};
  }catch{return {name,ids:fullIds(j),status:'FAILED',reason:'Invalid k6 integration report'};}
}
async function main() {
  const argv=process.argv.slice(2);
  const group=argv[0]||'all';
  const options=argv.slice(1);
  if(options.some(x=>!['--list','--preflight','--generate'].includes(x)&&!x.startsWith('--only='))) throw Error('Use --list, --preflight, --generate or --only=<job>.');
  const only=options.find(x=>x.startsWith('--only='))?.slice(7);
  const list=selected(group,only);
  if(options.includes('--list')) {
    if(group==='all'&&!only) console.log('default: ordinary Integration tests (conditional gates disabled)');
    for(const j of list) console.log(j.name+': '+fullIds(j).join(', '));
    if(group==='all'&&!only&&hardBlocked.length) console.log('Hard-blocked (not executed): '+hardBlocked.map(x=>x[0]).join(', '));
    return;
  }
  const dotenv=require('dotenv');
  const generated=path.join(root,'fixtures/integration/.local/fixtures.env');
  const env={...(fs.existsSync(generated)?dotenv.parse(fs.readFileSync(generated)):{}),...dotenv.parse(fs.readFileSync(path.join(root,'.env.test'))),...process.env};
  const bePath=path.join(root,'../itest_be/.env');
  const be=fs.existsSync(bePath)?dotenv.parse(fs.readFileSync(bePath)):{};
  if(options.includes('--generate')) {
    if(!['all','evidence'].includes(group)) throw Error('--generate is only available for evidence or all');
    env.INTEGRATION_GENERATE_K6_EVIDENCE='yes';
  }
  if(yes(env,'INTEGRATION_ALLOW_EXTERNAL')&&env.EXM_TEST_STORAGE_BUCKET&&be.PROJECT_STAGE==='test'&&env.EXM_TEST_STORAGE_BUCKET===be.SUPABASE_STORAGE_BUCKET_EXAM){
    if(!env.SUPABASE_URL)env.SUPABASE_URL=be.SUPABASE_URL;
    if(!env.SUPABASE_SERVICE_ROLE_KEY)env.SUPABASE_SERVICE_ROLE_KEY=be.SUPABASE_SERVICE_ROLE_KEY;
  }
  if(!env.ATT_BACKEND_LOG && fileExists('../itest_be/logs/app.log')) env.ATT_BACKEND_LOG='../itest_be/logs/app.log';
  local(env);
  if(options.includes('--preflight')){
    const base=await readiness(env);
    for(const kind of ['postgres','redis'])try{dockerCheck(kind);console.log('[preflight] '+kind+': READY');}catch(e){base.push(e.message);}
    if(base.length)console.log('[preflight] infrastructure: BLOCKED - '+base.join('; '));else console.log('[preflight] infrastructure: READY');
    let blocked=base.length>0;
    for(const j of list){
      const reasons=[...base,...checks(j,env,be,group)];
      if(j.browser){if(!(await socketReady(3001)))reasons.push('Frontend unavailable');try{if(!fs.existsSync(require('@playwright/test').chromium.executablePath()))reasons.push('Chromium not installed');}catch{reasons.push('Playwright unavailable');}}
      if(j.evidence&&yes(env,'INTEGRATION_GENERATE_K6_EVIDENCE')&&spawnSync('k6',['version'],{stdio:'ignore',timeout:5000}).status!==0)reasons.push('k6 not installed');
      console.log('[preflight] '+j.name+': '+(reasons.length?'BLOCKED - '+reasons.join('; '):'READY (not executed)'));
      if(reasons.length)blocked=true;
    }
    process.exitCode=blocked?2:0;return;
  }
  const dir=path.join(root,'reports','integration','runs',new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid);
  fs.mkdirSync(dir,{recursive:true});
  const summary={group,only:only||null,startedAt:new Date().toISOString(),jobs:[],hardBlocked:group==='all'&&!only?hardBlocked.map(([id,reason])=>({id,status:'BLOCKED',reason})):[],notes:['Default skipped counts are not additive with targeted runs.','A passed Jest assertion is not proof of manual/UI coverage.','SEC007-01 needs both controlled outcomes in separate runs.']};
  const record=r=>{summary.jobs.push(r); console.log('[integration] '+r.name+': '+r.status+(r.reasons?' - '+r.reasons.join('; '):''));fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(summary,null,2));};
  let recoveryFailure=[];
  if(group==='all'&&!only) {
    const reasons=await readiness(env);
    if((env.INTEGRATION_AI_MODE||'real')!=='real') reasons.push('Default suite requires normal AI, not fault stub.');
    if(reasons.length) record({name:'default',status:'BLOCKED',reasons});
    else record(runJest(cleanEnv(env),null,dir));
  }
  for(const j of list) {
    const reasons=recoveryFailure.length?['Previous fault run left infrastructure unavailable; restore services before continuing.',...recoveryFailure]:checks(j,env,be,group);
    if(!reasons.length) reasons.push(...await readiness(env));
    if(!reasons.length&&j.browser){
      try{
        const fe=new URL(env.FRONTEND_URL||'http://localhost:3001');
        if(!['localhost','127.0.0.1','[::1]'].includes(fe.hostname)||fe.port!=='3001'||fe.protocol!=='http:') throw Error('Dedicated frontend required');
        if(!(await socketReady(3001))) reasons.push('Local Frontend is unavailable on port 3001');
        if(!fs.existsSync(require('@playwright/test').chromium.executablePath())) reasons.push('Install Chromium using npx playwright install chromium');
      }catch{reasons.push('Local Frontend or Chromium is not configured');}
    }
    if(reasons.length) { record({name:j.name,ids:fullIds(j),status:'BLOCKED',reasons}); continue; }
    if(j.evidence&&yes(env,'INTEGRATION_GENERATE_K6_EVIDENCE')) record(runEvidenceWorkload(env,j,dir));
    else record(runJest(childEnv(env,j),j,dir));
    if(j.fault) recoveryFailure=await waitForRecovery(env,j.docker);
  }
  summary.finishedAt=new Date().toISOString();
  summary.status=summary.jobs.some(x=>x.status==='FAILED')?'FAILED':summary.hardBlocked.length||summary.jobs.some(x=>x.status==='BLOCKED')?'BLOCKED':'PASSED';
  fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(summary,null,2));
  console.log('\n[integration] '+summary.status+' | reports: '+path.relative(root,dir));
  process.exitCode=summary.status==='FAILED'?1:summary.status==='BLOCKED'?2:0;
}
module.exports={jobs,hardBlocked,selected,pattern,suitePaths,cleanEnv,childEnv,parseReport,local,checks};
if(require.main===module) main().catch(e=>{console.error('[integration] '+(e instanceof URIError||e instanceof TypeError?'Invalid environment or runner input':e.message));process.exitCode=2;});
