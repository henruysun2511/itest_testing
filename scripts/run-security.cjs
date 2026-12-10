'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const net=require('node:net');
const dotenv=require('dotenv');
const root=path.resolve(__dirname,'..');
const reportDir=path.join(root,'reports/security');
const plan=require('../config/security/security-plan.json');
const readEnv=p=>fs.existsSync(p)?dotenv.parse(fs.readFileSync(p)):{};
const env={...readEnv(path.join(root,'fixtures/integration/.local/fixtures.env')),...readEnv(path.join(root,'.env.test')),...process.env};
require('./run-integration.cjs').local(env);
const frontend=new URL(env.FRONTEND_URL||'http://localhost:3001');
if(frontend.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(frontend.hostname)||frontend.port!=='3001')
 throw Error('Dedicated local frontend on port 3001 required');
const {parseArgs,selectProfile}=require('../helpers/security/run-profile.cjs');
const opts=parseArgs(process.argv.slice(2));
const selection=selectProfile(opts.profile,env);
async function socket(port){return new Promise(resolve=>{const s=net.createConnection({host:'localhost',port});const done=v=>{s.destroy();resolve(v)};s.setTimeout(2500);s.once('connect',()=>done(true));s.once('error',()=>done(false));s.once('timeout',()=>done(false));});}
async function main(){
const ports=[5433,6380,3000,3001];
const reachable=await Promise.all(ports.map(socket));
const readiness=Object.fromEntries(ports.map((port,i)=>[port,reachable[i]]));
let chromium=false;try{chromium=fs.existsSync(require('@playwright/test').chromium.executablePath());}catch{}
const backendReady=reachable.slice(0,3).every(Boolean),browserReady=backendReady&&readiness[3001]&&chromium;
if(opts.preflight){console.log(JSON.stringify({status:backendReady&&browserReady?'READY':'BLOCKED',ports:readiness,chromium,profile:opts.profile,deferredCases:selection.deferredCases,deferredSupplemental:selection.deferredSupplemental},null,2));process.exitCode=backendReady&&browserReady?0:2;return;}
const dir=path.join(reportDir,'runs',new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid);
fs.mkdirSync(dir,{recursive:true});
const run=(args,extra={})=>spawnSync(process.execPath,args,{cwd:root,env:{...env,...extra},stdio:'inherit',timeout:2400000,windowsHide:true});
const sync=run(['scripts/check-security-sync.cjs']);
if(sync.status!==0){process.exitCode=1;throw Error('Security source manifest audit failed');}
const jp=path.join(dir,'jest-results.json'),bp=path.join(dir,'browser-results.json');
const jest=backendReady?run(['node_modules/jest/bin/jest.js','--config','config/jest/jest.security.config.ts','--runInBand','--json','--outputFile',jp,...(selection.ignorePattern?['--testPathIgnorePatterns='+selection.ignorePattern]:[])],{SECURITY_RATE_LIMIT_INTEGRATION:'no'}):{status:null,blocked:true};
const browser=browserReady?run(['node_modules/@playwright/test/cli.js','test','--config','config/playwright/security.config.ts','--workers=1','--reporter=list,json'],{PLAYWRIGHT_JSON_OUTPUT_FILE:bp}):{status:null,blocked:true};
const byId=new Map();
const idOf=name=>String(name||'').match(/\bSEC-[A-Z]+\d{3}-\d{2}(?:[a-z]|-[a-z]+)?\b/)?.[0];
function add(id,status){if(id)byId.set(id,[...(byId.get(id)||[]),status]);}
function load(file,fallback){try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return fallback;}}
const jr=load(jp,{success:false,testResults:[],blocked:jest.blocked===true});
jr.securityProfile=opts.profile;
jr.deferredSecurityCases=selection.deferredCases;
jr.deferredSupplemental=selection.deferredSupplemental;
for(const s of jr.testResults||[])for(const a of s.assertionResults||[])add(idOf(a.fullName||a.title),a.status);
const br=load(bp,{suites:[],stats:{unexpected:0,flaky:0},blocked:browser.blocked===true});
function visit(s){for(const spec of s.specs||[])for(const x of spec.tests||[]){
 const last=(x.results||[]).at(-1);
 add(idOf(spec.title),x.status==='expected'&&last?.status==='passed'?'passed':x.status==='skipped'||last?.status==='skipped'?'skipped':'failed');
}for(const child of s.suites||[])visit(child);}
for(const s of br.suites||[])visit(s);
const auto=Object.values(plan.modules).flat().filter(c=>c.mode==='Auto');
const cases=auto.map(c=>{const statuses=byId.get(c.id)||[];
 return {id:c.id,status:statuses.includes('failed')?'FAILED':statuses.length===1&&statuses[0]==='passed'?'PASSED':'BLOCKED',observations:statuses,...(selection.deferredCases[c.id]&&!statuses.length?{reason:selection.deferredCases[c.id],deferred:true}:{})};});
const counts=Object.fromEntries(['PASSED','FAILED','BLOCKED'].map(s=>[s,cases.filter(c=>c.status===s).length]));
const runnersFailed=(!jest.blocked&&(jest.status!==0||!fs.existsSync(jp)))||(!browser.blocked&&(browser.status!==0||!fs.existsSync(bp)));
const status=runnersFailed||counts.FAILED?'FAILED':counts.BLOCKED?'BLOCKED':'PASSED';
const summary={status,profile:opts.profile,plannedAutomatic:auto.length,selectedAutomatic:auto.length-Object.keys(selection.deferredCases).length,deferredCases:selection.deferredCases,deferredSupplemental:selection.deferredSupplemental,counts,cases,jestExitCode:jest.status,browserExitCode:browser.status,readiness:{ports:readiness,chromium,backendReady,browserReady},blockedReasons:[...(!backendReady?['DB, Redis or Backend unavailable']:[]),...(!browserReady?['Frontend or Chromium unavailable']:[])],
 note:'Auto workbook IDs only; additional manual support tests are reported separately in raw runner results. No manual or ZAP coverage is inferred.'};
fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(summary,null,2)+'\n');
for(const [name,value] of [['jest-results.json',jr],['browser-results.json',br]])fs.writeFileSync(path.join(reportDir,name),JSON.stringify(value,null,2)+'\n');
const dashboard=run(['--import','tsx','scripts/security-report.ts','dashboard']);
console.log(JSON.stringify({status,profile:opts.profile,counts,deferredCases:selection.deferredCases,deferredSupplemental:selection.deferredSupplemental,readiness:summary.readiness,blockedReasons:summary.blockedReasons,report:path.relative(root,dir)},null,2));
process.exitCode=dashboard.status!==0||status==='FAILED'?1:status==='BLOCKED'?2:0;

}
main().catch(e=>{console.error(e.message);process.exitCode=2;});
