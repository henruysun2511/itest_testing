'use strict';
const fs=require('node:fs');
const path=require('node:path');
const base=require('../../config/performance/base-cases.cjs');
const exam=require('../../config/performance/exam-cases.cjs');
const ui=require('../../config/performance/ui-cases.cjs');
const mixed=require('../../config/performance/mixed-cases.cjs');
const {validateEnvironment}=require('../../config/performance/environment.cjs');

function registered(id){return [base,exam,ui,mixed].filter(x=>Object.hasOwn(x,id)).length===1;}
function expectedRuns(id){
 const e=exam[id],u=ui[id];
 if(e)return (e.models?2:1)*(e.kind==='close'?e.groups.length:1)*(e.repeat||1);
 if(u)return (u.models?2:1)*(u.repeat||1);
 return 1;
}
function preflight(c,root,env){
 const reasons=[];
 if(!registered(c.sourceCaseId))return ['Performance source case is not registered'];
 try{
  const p=validateEnvironment({...env,PERF_ALLOW_REMOTE:'NO'});
  if(p.remote)reasons.push('Automation performance supports only dedicated local API');
  const fe=new URL(env.FRONTEND_URL||'http://localhost:3001');
  if(fe.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(fe.hostname)||fe.port!=='3001'||fe.username||fe.password||fe.search||fe.hash)reasons.push('Dedicated local frontend required');
 }catch{reasons.push('Dedicated local performance database/API/Redis and explicit load permission required');}
 const dir=path.join(root,'fixtures/performance/.local');
 if(fs.existsSync(path.join(dir,'active-run.json')))reasons.push('Active or stale performance lock; verify prior cleanup');
 if(base[c.sourceCaseId]){
  try{const data=JSON.parse(fs.readFileSync(path.join(dir,'data.json'),'utf8'));if(data.schemaVersion!==2||!base[c.sourceCaseId].profiles.includes(data.profile))throw Error();}
  catch{reasons.push('Prepare the required lookup/login performance seed profile first');}
 }else if(fs.existsSync(path.join(dir,'seed-state.json'))||fs.existsSync(path.join(dir,'exam-state.json')))reasons.push('Clean previous isolated performance fixture first');
 return reasons;
}
function snapshot(root){
 try{return new Set(fs.readdirSync(path.join(root,'reports/performance'),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name));}catch{return new Set();}
}
function readJson(file){
 try{const stat=fs.lstatSync(file);if(!stat.isFile()||stat.size>8*1024*1024)return null;return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return null;}
}
function evidence(root,before,id){
 const fresh=[...snapshot(root)].filter(n=>!before.has(n)&&n.endsWith('-'+id));
 if(fresh.length!==1)return {freshCount:fresh.length,records:[]};
 const dir=path.join(root,'reports/performance',fresh[0]);
 const children=fs.readdirSync(dir,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
 const candidates=['',...children],records=[];
 for(const sub of candidates){
  const dest=path.join(dir,sub);
  const x=readJson(path.join(dest,'execution.json'));
  if(!x)continue;
  const integrity=readJson(path.join(dest,'integrity.json'));
  const environment=readJson(path.join(dest,'environment.json'));
  const draft=id==='PT-PERF003-04'?readJson(path.join(dest,'draft-ui.json')):null;
  // Keep a safe index, not the raw evidence or application data.
  records.push({sub:sub||'.',caseId:x.caseId||environment?.caseId||null,
   assessment:x.assessment||null,exitCode:Number.isInteger(x.exitCode)?x.exitCode:null,
   k6ExitCode:Number.isInteger(x.k6ExitCode)?x.k6ExitCode:null,
   integrityExitCode:Number.isInteger(x.integrityExitCode)?x.integrityExitCode:null,
   collectorExitCode:Number.isInteger(x.collectorExitCode)?x.collectorExitCode:null,
   metricsAvailable:x.metricsAvailable===true,
   hasError:!!x.error,hasSignal:!!x.signal,
   draftUi:draft?.caseId===id&&Array.isArray(draft.actions)&&draft.actions.length===20&&Number.isInteger(draft.backgroundExitCode)&&draft.actions.every(a=>typeof a.within1s==='boolean')?{actions:20,missing:draft.actions.filter(a=>!a.within1s).length,backgroundExitCode:draft.backgroundExitCode}:null,
   integrityAssessment:integrity?.assessment||null,
   integrityFailureCount:Array.isArray(integrity?.mandatoryFailures)?integrity.mandatoryFailures.length:0,
   integrityMissingCount:Array.isArray(integrity?.missing)?integrity.missing.length:0});
 }
 return {freshCount:1,relativeDir:path.relative(root,dir).split(path.sep).join('/'),records};
}
function assess(c,ev,result){
 const initial={id:c.id,sourceCaseId:c.sourceCaseId,level:c.level,observations:ev.records.length,durationMs:null};
 const outcome=(status,reason)=>({...initial,status,reason});
 if(result.error||result.status===null)return outcome('ERROR','Performance process terminated abnormally; verify child processes and fixture cleanup');
 if(ev.freshCount!==1||!ev.records.length)return outcome('ERROR','No unique fresh performance execution evidence');
 if(ev.records.some(x=>x.caseId!==c.sourceCaseId))return outcome('ERROR','Performance evidence does not match source case');
 if(ev.records.some(x=>x.integrityAssessment==='FAILURE_EVIDENCE'&&x.integrityFailureCount>0||x.k6ExitCode===99||x.draftUi?.backgroundExitCode===99||x.exitCode===99&&!x.hasError&&!x.hasSignal))
  return outcome('FAILED','Performance runner reported a threshold or mandatory integrity failure; inspect source evidence');
 if(ev.records.some(x=>x.hasError||x.hasSignal||x.assessment==='BLOCKED'))return outcome('BLOCKED','Performance execution blocked; inspect preflight and cleanup evidence');
 if(c.sourceCaseId==='PT-PERF003-04'){
  if(ev.records.length!==expectedRuns(c.sourceCaseId)||ev.records.some(x=>!x.draftUi))return outcome('ERROR','Missing or incomplete 20-action draft UI evidence');
  if(ev.records.some(x=>x.draftUi.backgroundExitCode!==0))return outcome('ERROR','Draft UI background load did not complete normally');
  if(ev.records.some(x=>x.draftUi.missing>0))return outcome('FAILED','At least one draft UI edit missed the one-second threshold');
  if(result.status===2&&ev.records.every(x=>x.exitCode===2&&x.assessment==='REVIEW_REQUIRED'))return outcome('BLOCKED','Draft UI threshold evidence collected; remaining workbook criteria require review');
 }
 if(result.status!==0&&!(result.status===2&&ev.records.some(x=>x.integrityAssessment==='BLOCKED_EVIDENCE')&&ev.records.every(x=>x.k6ExitCode===0&&[0,2].includes(x.integrityExitCode))))return outcome('ERROR','Nonzero performance exit; review source evidence before deciding failure');
 if(ev.records.length!==expectedRuns(c.sourceCaseId))return outcome('BLOCKED','Required performance workload variants or repetitions are missing');
 // Source performance runners deliberately report REVIEW_REQUIRED. An exit code
 // alone cannot establish all workbook thresholds, resource or topology criteria.
 return outcome('BLOCKED','Performance evidence collected; workbook threshold, resource and topology review required');
}
module.exports={registered,expectedRuns,preflight,snapshot,evidence,assess};
