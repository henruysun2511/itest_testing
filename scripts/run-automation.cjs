'use strict';
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const {spawnSync}=require('node:child_process');
const H=require('../helpers/automation/runner.helper.cjs');
const E=require('../helpers/automation/evidence.helper.cjs');
const root=path.resolve(__dirname,'..'),plan=require('../config/automation/automation-plan.json');
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,x)=>fs.writeFileSync(p,JSON.stringify(x,null,2)+'\n',{mode:0o600});
const loadEnv=p=>fs.existsSync(p)?require('dotenv').parse(fs.readFileSync(p)):{};
const env={...loadEnv(path.join(root,'fixtures/integration/.local/fixtures.env')),...loadEnv(path.join(root,'.env.test')),...process.env};
const args=process.argv.slice(2),moduleName=args.shift()||'ses';
const flag=name=>args.find(a=>a.startsWith(name+'='))?.slice(name.length+1);
const only=flag('--only')?.split(',').filter(Boolean),suite=flag('--suite')||'full';
const lastFailed=args.includes('--last-failed'),list=args.includes('--list'),preflight=args.includes('--preflight');
const base=path.join(root,'reports/automation',moduleName);
const socket=port=>new Promise(resolve=>{const s=net.createConnection({host:'localhost',port});const finish=v=>{s.destroy();resolve(v)};s.setTimeout(3000);s.once('connect',()=>finish(true));s.once('error',()=>finish(false));s.once('timeout',()=>finish(false));});
async function readiness(selected){
 const nonUnit=selected.some(c=>c.level!=='unit'),browser=selected.some(c=>c.runner==='playwright');
 const general=[],services=[],ui=[];
 if(!fs.existsSync(path.join(root,'node_modules/jest/bin/jest.js')))general.push('Install Testing dependencies with npm ci');
 if(!fs.existsSync(path.join(root,'../itest_be/src/generated/prisma/client.ts')))general.push('Generate sibling Backend Prisma client');
 if(nonUnit){
  try{require('./run-integration.cjs').local(env);}catch{services.push('Dedicated loopback DB/Redis/Backend configuration required');}
  if(!services.length){const ports=[5433,6380,3000];const results=await Promise.all(ports.map(socket));for(let i=0;i<ports.length;i++)if(!results[i])services.push('Local service unavailable: '+ports[i]);}
  if(!services.length){if(!env.ADMIN_USERNAME||!env.ADMIN_PASSWORD)services.push('Configure dedicated test admin credentials');else try{
   const response=await fetch(env.BACKEND_URL.replace(/\/$/,'')+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:env.ADMIN_USERNAME,password:env.ADMIN_PASSWORD}),redirect:'error',signal:AbortSignal.timeout(5000)});
   if(!response.ok)services.push('Backend login readiness failed: HTTP '+response.status);else{const payload=await response.json();if(!(payload.data?.accessToken||payload.accessToken))services.push('Backend login missing token');}
  }catch{services.push('Backend login readiness unavailable');}}
 }
 if(browser){try{const u=new URL(env.FRONTEND_URL||'http://localhost:3001');if(u.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.port!=='3001')throw Error();if(!await socket(3001))ui.push('Frontend unavailable on 3001');if(!fs.existsSync(require('@playwright/test').chromium.executablePath()))ui.push('Install Chromium with npx playwright install chromium');}catch{ui.push('Dedicated local Frontend/Chromium required');}}
 return {general,services,ui};
}
function gitSha(dir){const p=spawnSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8',timeout:5000,windowsHide:true});return p.status===0&&/^[a-f0-9]{40}\s*$/.test(p.stdout)?p.stdout.trim():null;}
async function main(){
 if(!/^[a-z-]+$/.test(moduleName)||args.some(a=>!['--list','--preflight','--last-failed'].includes(a)&&!/^--(?:suite|only)=.+$/.test(a))||Number(!!only)+Number(lastFailed)>1)throw Error('Usage: ses [--list|--preflight|--suite=smoke|critical|full|--only=AT-...|--last-failed]');
 H.validate(plan.cases,root);
 const latest=path.join(base,'latest.json');
 const selected=H.select(plan.cases,moduleName,{suite,only,last:lastFailed?readJson(latest).cases:undefined});
 if(list){console.table(selected.map(c=>({id:c.id,source:c.sourceCaseId,level:c.level,file:c.file})));return;}
 if(!selected.length){console.log('No failed/error cases selected');return;}
 const ready=await readiness(selected);
 const reasons=c=>[...ready.general,...(c.level==='unit'?[]:ready.services),...(c.runner==='playwright'?ready.ui:[])];
 if(preflight){for(const c of selected)console.log(c.id,reasons(c).length?'BLOCKED: '+reasons(c).join('; '):'READY');process.exitCode=selected.some(c=>reasons(c).length)?2:0;return;}
 fs.mkdirSync(base,{recursive:true});const lock=path.join(base,'.run.lock');
 const fd=fs.openSync(lock,'wx',0o600);
 try{
 fs.writeFileSync(fd,JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
 const runId=new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid,dir=path.join(base,'runs',runId);
 fs.mkdirSync(dir,{recursive:true});const startedAt=new Date().toISOString(),results=[],groups=[];
 write(path.join(dir,'environment.json'),{startedAt,versions:{testing:gitSha(root),backend:gitSha(path.join(root,'../itest_be')),frontend:gitSha(path.join(root,'../itest_fe'))},readiness:ready,note:'Checkout revisions, not running process verification.'});
 for(const c of selected.filter(c=>reasons(c).length))results.push({id:c.id,sourceCaseId:c.sourceCaseId,level:c.level,status:'BLOCKED',reason:reasons(c).join('; '),durationMs:null});
 for(const level of ['unit','integration','system','security']){
  const candidates=selected.filter(c=>c.level===level&&!reasons(c).length);
  if(!candidates.length)continue;
  const [first]=candidates,files=[...new Set(candidates.map(c=>c.file))],pattern=candidates.map(c=>H.sourcePattern(c.sourceCaseId)).join('|'),report=path.join(dir,level+'.json');
  const cli=first.runner==='jest'?'node_modules/jest/bin/jest.js':'node_modules/@playwright/test/cli.js';
  const argv=first.runner==='jest'?[cli,'--config',first.config,'--runInBand','--runTestsByPath',...files,'--testNamePattern',pattern,'--json','--outputFile',report]:[cli,'test','--config',first.config,'--workers=1','--retries=0','--reporter=list,json','--output',path.join(dir,'browser-artifacts'),'--grep',pattern,...files];
  const beforeSecurity=level==='security'?E.securitySnapshot(root):new Set();
  const logFile=path.join(dir,level+'.log'),logFd=fs.openSync(logFile,'w',0o600);
  let result;try{console.log('[automation] '+level+' ('+candidates.length+' selected cases)');result=spawnSync(process.execPath,argv,{cwd:root,env:{...env,PLAYWRIGHT_JSON_OUTPUT_FILE:report,AUTOMATION_RUN_DIR:dir},stdio:['ignore',logFd,logFd],timeout:900000,windowsHide:true});}finally{fs.closeSync(logFd);}
  let raw=null;try{raw=readJson(report);}catch{}
  const parsed=first.runner==='jest'?H.parseJest(raw):H.parsePlaywright(raw);
  const groupCases=candidates.map(c=>H.summarizeCase(c,parsed,result.status,root));
  const abnormal=!!result.error||result.status===null||!raw||(result.status!==0&&!groupCases.some(c=>c.status==='FAILED'||c.status==='ERROR'));
  groups.push({level,exitCode:result.status,abnormal,report:level+'.json',log:level+'.log'});
  for(const c of groupCases){
   const entry=candidates.find(x=>x.id===c.id),caseDir=path.join(dir,'evidence',c.id);fs.mkdirSync(caseDir,{recursive:true});
   const securityFiles=level==='security'?E.attachSecurity(root,beforeSecurity,c.sourceCaseId,caseDir):[];
   const browserFiles=E.localArtifacts(dir,H.matchingRows(entry,parsed));
   const evidencePath='evidence/'+c.id+'/result.json';
   write(path.join(caseDir,'result.json'),{...c,sourceFile:entry.file,rawReport:level+'.json',rawLog:level+'.log',securityFiles,browserFiles,note:'Local raw reports and browser artifacts may contain test data. Do not publish them.'});
   c.evidence=evidencePath;
   results.push(c);console.log(c.id+' '+c.status);
  }
  // No follow-on stateful tests after an abnormal runner termination or failed cleanup.
  const cleanupUncertain=abnormal||groupCases.some(c=>c.status==='ERROR'||(c.status==='FAILED'&&level!=='unit'));
  if(cleanupUncertain&&level!=='unit'){for(const pending of selected.filter(c=>!results.some(r=>r.id===c.id)))results.push({id:pending.id,sourceCaseId:pending.sourceCaseId,level:pending.level,status:'BLOCKED',reason:'Previous stateful group failed; verify fixture cleanup and rerun',durationMs:null});break;}
 }
 const ordered=selected.map(c=>results.find(r=>r.id===c.id)||{id:c.id,sourceCaseId:c.sourceCaseId,level:c.level,status:'ERROR',reason:'Not accounted for'});
 for(const c of ordered.filter(x=>!x.evidence)){const caseDir=path.join(dir,'evidence',c.id);fs.mkdirSync(caseDir,{recursive:true});c.evidence='evidence/'+c.id+'/result.json';write(path.join(caseDir,'result.json'),c);}
 const summary={module:moduleName,suite:only?'only':lastFailed?'last-failed':suite,runId,startedAt,finishedAt:new Date().toISOString(),planned:selected.length,counts:H.counts(ordered),status:H.verdict(ordered,groups.some(g=>g.abnormal)),groups,cases:ordered};
 write(path.join(dir,'summary.json'),summary);write(latest,summary);
 const historyFile=path.join(base,'history.json');let history=[];try{history=readJson(historyFile);}catch{}history.push({runId,startedAt,finishedAt:summary.finishedAt,suite:summary.suite,status:summary.status,counts:summary.counts});write(historyFile,history.slice(-100));
 fs.writeFileSync(path.join(base,'dashboard.html'),H.html(summary),{mode:0o600});
 console.log(JSON.stringify({status:summary.status,counts:summary.counts,report:path.relative(root,dir)},null,2));process.exitCode=summary.status==='PASSED'?0:summary.status==='BLOCKED'?2:1;
 }finally{fs.closeSync(fd);fs.rmSync(lock,{force:true});}
}
main().catch(e=>{console.error('[automation] '+e.message);process.exitCode=2;});
