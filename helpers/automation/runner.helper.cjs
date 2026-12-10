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
function csv(summary){
 const safe=v=>{let x=String(v??'');if(/^\s*[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"';};
 const header=['Run ID','Automation ID','Source ID','Module','Level','Runner status','Candidate sheet status','Duration ms','Reason','Evidence'];
 const status={PASSED:'Đạt',FAILED:'Không đạt',BLOCKED:'Bị chặn',SKIPPED:'Bị chặn',ERROR:'Cần rà soát'};
 const rows=summary.cases.map(c=>[summary.runId,c.id,c.sourceCaseId,c.module||'',c.level,c.status,status[c.status]||'Cần rà soát',c.durationMs,c.reason,c.evidence]);
 return '\ufeff'+[header,...rows].map(row=>row.map(safe).join(',')).join('\r\n')+'\r\n';
}
function html(summary,history=[]){
 const esc=escapeHtml,cs=summary.cases||[],modules=[...new Set(cs.map(c=>c.module||summary.module))];
 const validRun=/^[A-Za-z0-9-]+$/.test(summary.runId||'');
 const link=c=>validRun&&ID.test(c.id)&&c.evidence==='evidence/'+c.id+'/result.json'?'<a href="runs/'+esc(summary.runId)+'/'+esc(c.evidence)+'">Result JSON</a>':'—';
 const options=(values)=>values.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');
 const stat=Object.entries(summary.counts||{}).map(([k,v])=>'<div class="stat"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('');
 const modRows=modules.map(m=>{const rows=cs.filter(c=>(c.module||summary.module)===m),n=counts(rows);return '<tr><td>'+esc(m.toUpperCase())+'</td><td>'+rows.length+'</td>'+['PASSED','FAILED','BLOCKED','SKIPPED','ERROR'].map(k=>'<td>'+n[k]+'</td>').join('')+'</tr>';}).join('');
 const resultRows=cs.map(c=>'<tr data-module="'+esc(c.module||summary.module)+'" data-status="'+esc(c.status)+'"><td>'+esc(c.id)+'</td><td>'+esc(c.sourceCaseId)+'</td><td>'+esc(c.module||summary.module)+'</td><td>'+esc(c.level)+'</td><td class="'+esc(c.status)+'">'+esc(c.status)+'</td><td>'+esc(c.durationMs??'—')+'</td><td>'+esc(c.reason||'')+'</td><td>'+link(c)+'</td></tr>').join('');
 const past=history.slice(-20).reverse().map(h=>'<tr><td>'+esc(h.runId)+'</td><td>'+esc(h.suite)+'</td><td>'+esc(h.status)+'</td><td>'+esc(h.finishedAt||'')+'</td><td>'+esc(h.counts?.PASSED??0)+'</td><td>'+esc(h.counts?.FAILED??0)+'</td><td>'+esc((h.counts?.BLOCKED||0)+(h.counts?.SKIPPED||0)+(h.counts?.ERROR||0))+'</td></tr>').join('');
 return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>iTEST Automation</title><style>body{font:15px system-ui;margin:32px;color:#243449;background:#f7f9fc}main{max-width:1400px;margin:auto}h1,h2{margin-bottom:10px}.stats{display:flex;gap:12px;flex-wrap:wrap}.stat{padding:14px;background:white;border:1px solid #dbe2ea;border-radius:8px;min-width:100px}.stat strong{display:block;font-size:24px}section{background:white;border:1px solid #dbe2ea;border-radius:8px;padding:18px;margin-top:20px;overflow:auto}table{border-collapse:collapse;width:100%}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}th{background:#e8edf4;white-space:nowrap}small{color:#666}.PASSED{color:#176c36}.FAILED,.ERROR{color:#a12323}.BLOCKED,.SKIPPED{color:#935800}.filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0}select,input{padding:7px;border:1px solid #b7c2ce;border-radius:4px}a{color:#2458a0}tr[hidden]{display:none}</style></head><body><main><h1>iTEST Automation — '+esc(summary.module.toUpperCase())+'</h1><p>Run '+esc(summary.runId)+' · '+esc(summary.suite)+' · <strong>'+esc(summary.status)+'</strong></p><p><small>Chỉ kết quả lần chạy này. Chưa chạy hoặc thiếu bằng chứng không phải Pass. File raw evidence chỉ lưu local.</small></p><div class="stats"><div class="stat"><small>Selected</small><strong>'+cs.length+'</strong></div>'+stat+'</div><section><h2>Module overview</h2><table><thead><tr><th>Module</th><th>Selected</th><th>Passed</th><th>Failed</th><th>Blocked</th><th>Skipped</th><th>Error</th></tr></thead><tbody>'+modRows+'</tbody></table></section><section><h2>Test case details</h2><div class="filters"><label>Module <select id="module"><option value="">All</option>'+options(modules)+'</select></label><label>Status <select id="status"><option value="">All</option>'+options(['PASSED','FAILED','BLOCKED','SKIPPED','ERROR'])+'</select></label><label>Search <input id="query" placeholder="AT / source ID"></label><a href="latest.csv">Export CSV (review before Sheets)</a></div><table id="results"><thead><tr><th>Automation ID</th><th>Source ID</th><th>Module</th><th>Level</th><th>Status</th><th>ms</th><th>Reason</th><th>Evidence</th></tr></thead><tbody>'+resultRows+'</tbody></table></section><section><h2>Recent run history</h2><table><thead><tr><th>Run ID</th><th>Suite</th><th>Status</th><th>Finished</th><th>Passed</th><th>Failed</th><th>Unresolved</th></tr></thead><tbody>'+past+'</tbody></table></section></main><script>(function(){const m=document.getElementById("module"),s=document.getElementById("status"),q=document.getElementById("query");function filter(){for(const row of document.querySelectorAll("#results tbody tr"))row.hidden=!!((m.value&&row.dataset.module!==m.value)||(s.value&&row.dataset.status!==s.value)||(q.value&&!row.textContent.toLowerCase().includes(q.value.toLowerCase())));}for(const el of [m,s,q])el.addEventListener("input",filter);})();</script></body></html>';
}
module.exports={validate,select,sourcePattern,matchingRows,parseJest,parsePlaywright,summarizeCase,counts,verdict,html,csv};
