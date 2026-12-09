'use strict';
const fs=require('node:fs'),path=require('node:path');
const X=require('./execution.helper.cjs');
const perf=require('./performance.adapter.cjs');
const ID=/^AT-[A-Z]+\d{3}-\d{2}$/;
const SOURCE=/^(UT|IT|ST|SEC|PT)-[A-Z]+\d{3}-\d{2}[a-z]?$/;
const sourcePattern=id=>id+'(?![A-Za-z0-9-])';
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function validate(cases,root,{checkSource=true}={}){
 if(!Array.isArray(cases)||new Set(cases.map(c=>c.id)).size!==cases.length)throw Error('Duplicate or invalid automation IDs');
 for(const c of cases){
  if(!ID.test(c.id)||!SOURCE.test(c.sourceCaseId)||!['acc','qst','exm','ses','reg','rom','att','mon','res','nfr-sec','nfr-perf'].includes(c.module)||!['jest','playwright','performance'].includes(c.runner)||!['unit','integration','system','security','performance'].includes(c.level))throw Error('Invalid mapping: '+c.id);
  if(!/^(tests|scripts)\/[a-zA-Z0-9._/-]+$/.test(c.file)||c.file.split('/').includes('..')||!fs.existsSync(path.join(root,c.file)))throw Error('Missing source: '+c.id+' '+c.file);
  if(c.implementation==='runner'){
   if(!X.supported(c))throw Error('Invalid runner configuration: '+c.id);
   if(c.runner==='performance'){
    if(!perf.registered(c.sourceCaseId))throw Error('Unregistered performance workload: '+c.id);
   }else{
    if(!fs.existsSync(path.join(root,c.config)))throw Error('Missing runner configuration: '+c.id);
    if(checkSource&&!new RegExp('\\b'+sourcePattern(c.sourceCaseId)).test(fs.readFileSync(path.join(root,c.file),'utf8')))throw Error('Source test ID not present: '+c.id);
   }
  }
 }
}
function select(cases,module,{suite='full',only,last,lastBlocked=false}={}){
 if(!['full','critical','smoke','regression'].includes(suite))throw Error('Unknown suite');
 const enabled=new Set(cases.filter(c=>c.implementation==='runner').map(c=>c.module));
 const modules=module==='all'?[...enabled]:module.split(',');
 if(!modules.length||new Set(modules).size!==modules.length||modules.some(m=>!enabled.has(m)))throw Error('Module not implemented in Automation runner: '+module);
 const c=cases.filter(x=>modules.includes(x.module)&&x.implementation==='runner');
 if(only){const requested=new Set(only);const selected=c.filter(x=>requested.has(x.id));if(selected.length!==requested.size)throw Error('Unknown AT ID in --only');return selected;}
 if(last){const ids=new Set(last.filter(x=>(lastBlocked?['BLOCKED','SKIPPED']:['FAILED','ERROR']).includes(x.status)).map(x=>x.id));return c.filter(x=>ids.has(x.id));}
 return c.filter(x=>suite==='full'||suite==='smoke'&&x.smoke||suite==='critical'&&x.priority==='Cao'||suite==='regression'&&x.regression);
}
function parseJest(report){return (report?.testResults??[]).flatMap(f=>(f.assertionResults??[]).map(a=>({file:f.name,title:a.fullName||a.title,status:a.status==='passed'?'PASSED':a.status==='failed'?'FAILED':['pending','disabled','skipped','todo'].includes(a.status)?'SKIPPED':'ERROR',durationMs:a.duration??null})))}
function parsePlaywright(report){const rows=[];function visit(s,inherited){const file=s.file||inherited;for(const spec of s.specs??[])for(const test of spec.tests??[]){const last=(test.results??[]).at(-1);rows.push({file:spec.file||file,title:spec.title,status:test.status==='expected'&&last?.status==='passed'?'PASSED':test.status==='skipped'||last?.status==='skipped'?'SKIPPED':'FAILED',durationMs:last?.duration??null,artifacts:(last?.attachments??[]).filter(a=>a.path).map(a=>({name:a.name,path:a.path}))});}for(const child of s.suites??[])visit(child,file);}for(const s of report?.suites??[])visit(s,'');return rows;}
function matchingRows(c,rows){
 const expectedFile=c.file.replace(/\\/g,'/');
 return rows.filter(r=>{const f=String(r.file||'').replace(/\\/g,'/');return new RegExp('\\b'+sourcePattern(c.sourceCaseId)).test(r.title||'')&&(f===expectedFile||f.endsWith('/'+expectedFile)||f===expectedFile.replace(/^tests\/(?:system|security-browser)\//,''));});
}
function summarizeCase(c,rows,runnerExit,root){
 const match=matchingRows(c,rows);
 if(!match.length)return {id:c.id,sourceCaseId:c.sourceCaseId,level:c.level,status:'ERROR',reason:'Source case missing from report (runner exit '+runnerExit+')',durationMs:null,observations:0};
 const statuses=match.map(r=>r.status);
 const status=statuses.includes('FAILED')?'FAILED':statuses.includes('ERROR')?'ERROR':statuses.every(x=>x==='PASSED')?'PASSED':statuses.every(x=>x==='SKIPPED')?'SKIPPED':'BLOCKED';
 return {id:c.id,sourceCaseId:c.sourceCaseId,level:c.level,status,durationMs:match.reduce((a,b)=>a+(b.durationMs??0),0),observations:match.length,reason:status==='BLOCKED'?'Some required variants were not executed':undefined};
}
function counts(rows){return Object.fromEntries(['PASSED','FAILED','BLOCKED','SKIPPED','ERROR'].map(s=>[s,rows.filter(r=>r.status===s).length]));}
function verdict(rows,runnerFailure=false){if(runnerFailure||rows.some(r=>r.status==='ERROR'||r.status==='FAILED'))return 'FAILED';if(!rows.length||rows.some(r=>r.status!=='PASSED'))return 'BLOCKED';return 'PASSED';}
function html(summary){const esc=escapeHtml;return '<!doctype html><html lang="vi"><meta charset="utf-8"><title>iTEST Automation</title><style>body{font:15px system-ui;margin:32px;color:#243449}table{border-collapse:collapse;width:100%}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}th{background:#e8edf4}small{color:#666}.PASSED{color:#176c36}.FAILED,.ERROR{color:#a12323}.BLOCKED,.SKIPPED{color:#935800}</style><h1>iTEST Automation — '+esc(summary.module.toUpperCase())+'</h1><p>Run '+esc(summary.runId)+' · '+esc(summary.suite)+' · '+esc(summary.status)+'</p><p>'+Object.entries(summary.counts).map(([k,v])=>esc(k)+': '+esc(v)).join(' · ')+'</p><p><small>Chỉ kết quả thực thi lần chạy này; không suy diễn kết quả ca ngoài phạm vi. Raw evidence được giữ local.</small></p><table><thead><tr><th>Automation ID</th><th>Ca gốc</th><th>Mức</th><th>Trạng thái</th><th>ms</th><th>Ghi chú</th></tr></thead><tbody>'+summary.cases.map(c=>'<tr><td>'+esc(c.id)+'</td><td>'+esc(c.sourceCaseId)+'</td><td>'+esc(c.level)+'</td><td class="'+esc(c.status)+'">'+esc(c.status)+'</td><td>'+esc(c.durationMs??'—')+'</td><td>'+esc(c.reason||'')+'</td></tr>').join('')+'</tbody></table></html>';}
module.exports={validate,select,sourcePattern,matchingRows,parseJest,parsePlaywright,summarizeCase,counts,verdict,html};
