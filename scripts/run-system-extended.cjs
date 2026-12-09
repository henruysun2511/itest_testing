'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const dotenv=require('dotenv');
const root=path.resolve(__dirname,'..');
const mode=process.argv[2]||'all';
if(!['all','focus','external'].includes(mode))throw Error('Use all, focus or external');
const read=p=>fs.existsSync(p)?dotenv.parse(fs.readFileSync(p)):{};
const env={...read(path.join(root,'fixtures/integration/.local/fixtures.env')),...read(path.join(root,'.env.test')),...process.env};
const be=read(path.join(root,'../itest_backend/.env'));
require('./run-integration.cjs').local(env);
const frontend=new URL(env.FRONTEND_URL||'http://localhost:3001');
if(frontend.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(frontend.hostname)||frontend.port!=='3001')throw Error('Dedicated local Frontend 3001 required');
const base={...env,SYSTEM_REAL_FOCUS:'no',SYSTEM_AI_INTEGRATION:'no',SYSTEM_STORAGE_INTEGRATION:'no',SYSTEM_MEDIA_INTEGRATION:'no'};
const dir=path.join(root,'reports/system/runs',new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid);
fs.mkdirSync(dir,{recursive:true});
const results=[];
function record(r){results.push(r);console.log('[system] '+r.name+': '+r.status+(r.reason?' - '+r.reason:''));fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify({mode,results},null,2));}
function run(name,kind,child,expected,skips,args=[]){
  const report=path.join(dir,name+'.json');
  const pw=kind==='browser';
  const argv=pw?[path.join(root,'node_modules/@playwright/test/cli.js'),'test','--config','config/playwright/playwright.config.ts','--workers=1','--reporter=list,json','--output',path.join(dir,name+'-artifacts'),...args]:
    [path.join(root,'node_modules/jest/bin/jest.js'),'--config','config/jest/jest.system.config.ts','--runInBand','--json','--outputFile',report,...args];
  const p=spawnSync(process.execPath,argv,{cwd:root,env:{...child,PLAYWRIGHT_JSON_OUTPUT_FILE:report},stdio:'inherit',windowsHide:false});
  try{
    const r=JSON.parse(fs.readFileSync(report,'utf8'));
    const passed=pw?r.stats.expected:r.numPassedTests;
    const failed=pw?r.stats.unexpected+r.stats.flaky:r.numFailedTests;
    const skipped=pw?r.stats.skipped:r.numPendingTests;
    const status=p.status!==0||failed?'FAILED':passed===expected&&skipped===skips?'PASSED':'BLOCKED';
    record({name,status,passed,failed,skipped,report:path.relative(root,report),exitCode:p.status,...(status==='BLOCKED'?{reason:'Unexpected test count or conditional skip; inspect report'}:{})});
  }catch{record({name,status:'FAILED',reason:'Missing or invalid runner report',exitCode:p.status});}
}
function cloudReasons(){
  const reasons=[];
  if(env.SYSTEM_ALLOW_EXTERNAL!=='yes')reasons.push('Set SYSTEM_ALLOW_EXTERNAL=yes only for isolated test cloud resources');
  if(be.PROJECT_STAGE!=='test'||!env.EXM_TEST_STORAGE_BUCKET||env.EXM_TEST_STORAGE_BUCKET!==be.SUPABASE_STORAGE_BUCKET_EXAM)reasons.push('Match EXM_TEST_STORAGE_BUCKET to dedicated Backend test bucket');
  for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','GEMINI_API_KEY','CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET','MAIN_FOLDER_UPLOAD_CLOUDINARY'])if(!be[k])reasons.push('Backend missing '+k);
  if(!env.SYSTEM_QST_EXAM_PDF||!fs.existsSync(path.resolve(root,env.SYSTEM_QST_EXAM_PDF)))reasons.push('Generate or supply approved five-question PDF via npm run integration:fixtures -- --pdf');
  return reasons;
}
if(mode==='all'){
  run('browser-default','browser',base,36,5);
  run('api-default','api',base,2,1);
}
if(mode==='all'||mode==='focus'){
  run('focus','browser',{...base,SYSTEM_REAL_FOCUS:'yes'},2,0,['--headed','--grep','ST-MON001-02c|ST-MON003-01a']);
}
if(mode==='all'||mode==='external'){
  const reasons=cloudReasons();
  if(reasons.length)record({name:'external',status:'BLOCKED',reason:reasons.join('; ')});
  else{
    const cloud={...base,SYSTEM_AI_INTEGRATION:'yes',SYSTEM_STORAGE_INTEGRATION:'yes',SYSTEM_MEDIA_INTEGRATION:'yes'};
    run('browser-external','browser',cloud,3,0,['--grep','ST-QST002-01a|ST-QST003-05a|ST-QST004-01a']);
    run('api-storage','api',cloud,1,0,['--runTestsByPath','tests/system/exm/exm002.jest.spec.ts']);
  }
}
const status=results.some(r=>r.status==='FAILED')?'FAILED':results.some(r=>r.status==='BLOCKED')?'BLOCKED':'PASSED';
fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify({mode,status,results},null,2));
console.log('[system] '+status+' | '+path.relative(root,dir));
process.exitCode=status==='PASSED'?0:status==='FAILED'?1:2;
