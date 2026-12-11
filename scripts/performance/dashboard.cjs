'use strict';
// Read existing run evidence only; never turn exit code alone into a pass.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'reports/performance');
const {expectedRuns}=require('../../helpers/automation/performance.adapter.cjs');
const groups=[7,7,4,5,5], ids=groups.flatMap((n,i)=>Array.from({length:n},(_,j)=>`PT-PERF00${i+1}-${String(j+1).padStart(2,'0')}`));
const read=p=>{try{return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));}catch{return null;}};
const entries=p=>{try{return fs.readdirSync(p,{withFileTypes:true});}catch{return [];}};
const relative=p=>path.relative(dir,p).split(path.sep).join('/');
const url=p=>p.split('/').map(encodeURIComponent).join('/');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const directories=entries(dir).filter(x=>x.isDirectory()&&/^\d{4}-\d\d-\d\dT.*-PT-PERF\d{3}-\d{2}$/.test(x.name)).map(x=>x.name).sort();
function run(name,id){
 const folder=path.join(dir,name), subdirs=entries(folder).filter(e=>e.isDirectory()).map(e=>e.name);
 const candidates=['',...subdirs], artifacts=[];
 for(const sub of candidates){
  const d=path.join(folder,sub), execution=read(path.join(d,'execution.json')), k6=read(path.join(d,'k6-summary.json')), integrity=read(path.join(d,'integrity.json'));
  const names=['execution.json','environment.json','source-versions.json','k6-summary.json','resource-metrics.jsonl','integrity.json','join-ui.json','draft-ui.json','lighthouse-summary.json','upload-summary.json','import-summary.json','monitor-summary.json'];
  const links=names.filter(f=>fs.existsSync(path.join(d,f))).map(f=>relative(path.join(d,f)));
  if(!execution&&!k6&&!integrity&&!links.length)continue;
  const metric=k6?.metrics?.http_req_duration?.values||null, fails=k6?.metrics?.http_req_failed?.values||null;
  const thresholds=Object.entries(k6?.metrics||{}).flatMap(([metricName,value])=>Object.entries(value?.thresholds||{}).map(([rule,state])=>({metric:metricName,rule,ok:typeof state?.ok==='boolean'?state.ok:null})));
  artifacts.push({variant:sub||'.',hasExecution:!!execution,assessment:execution?.assessment||integrity?.assessment||'UNKNOWN',exitCode:execution?.exitCode??execution?.k6ExitCode??null,integrityExitCode:execution?.integrityExitCode??null,collectorExitCode:execution?.collectorExitCode??null,p95Ms:metric?.['p(95)']??null,p99Ms:metric?.['p(99)']??null,httpFailureRate:fails?.rate??null,thresholds,links});
 }
 const executionFailure=artifacts.some(a=>a.exitCode===1||a.exitCode===99||a.integrityExitCode===1||a.assessment==='FAILURE_EVIDENCE'||a.thresholds.some(t=>t.ok===false));
 const expected=expectedRuns(id), recorded=artifacts.filter(a=>a.hasExecution).length;
 const blocked=recorded<expected||artifacts.some(a=>['BLOCKED','BLOCKED_EVIDENCE'].includes(a.assessment)||Number.isInteger(a.exitCode)&&a.exitCode!==0&&![1,99].includes(a.exitCode)||a.integrityExitCode===2);
 const status=executionFailure?'FAILED':blocked?'BLOCKED':'REVIEW_REQUIRED';
 return {id,run:name,status,expectedVariants:expected,recordedVariants:recorded,variants:artifacts,note:blocked?'Evidence is missing, incomplete or blocked.':'Review workload coverage, thresholds, integrity, resources and topology before acceptance.'};
}
fs.mkdirSync(dir,{recursive:true});
const cases=ids.map(id=>{const runs=directories.filter(d=>d.endsWith('-'+id));return runs.length?{...run(runs.at(-1),id),history:runs}:{id,status:'NOT_RUN',run:null,variants:[],history:[],note:'No run directory found.'};});
const summary={generatedAt:new Date().toISOString(),scope:'Performance: latest recorded run per PT ID',cases,counts:Object.fromEntries(['NOT_RUN','BLOCKED','FAILED','REVIEW_REQUIRED'].map(s=>[s,cases.filter(c=>c.status===s).length])),notes:['A run directory and zero exit code do not prove workbook acceptance.','Latest run can be incomplete; inspect its individual evidence.','HTTP p95 and failure rate are shown only when k6 metrics provide them.','Do not combine workloads, models or retests into one aggregate.']};
fs.writeFileSync(path.join(dir,'performance-summary.json'),JSON.stringify(summary,null,2)+'\n');
const validNumber=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const chartData=cases.flatMap(c=>c.variants.map(v=>({id:c.id,run:c.run,variant:v.variant,p95:v.p95Ms,p99:v.p99Ms,rate:v.httpFailureRate}))).filter(v=>validNumber(v.p95)||validNumber(v.p99)||validNumber(v.rate));
const chartLabel=v=>v.id+' / '+v.variant;
function metricChart(values,series,unit){
 const selected=values.filter(v=>series.some(s=>validNumber(s.value(v))));
 if(!selected.length)return '<p class="empty">Chưa có số đo phù hợp trong evidence của lượt mới nhất.</p>';
 const max=Math.max(...selected.flatMap(v=>series.map(s=>s.value(v)).filter(validNumber)),1);
 return '<div class="chart-list">'+selected.map(v=>'<div class="chart-row"><div class="chart-label" title="'+esc(v.run)+'">'+esc(chartLabel(v))+'</div><div class="chart-bars">'+series.map(s=>{const n=s.value(v);return validNumber(n)?'<div class="metric"><span class="metric-name">'+esc(s.label)+'</span><div class="track"><div class="fill '+esc(s.css)+'" style="width:'+Math.max(0,Math.min(100,n/max*100)).toFixed(2)+'%"></div></div><strong>'+esc(n.toFixed(2))+' '+esc(unit)+'</strong></div>':'';}).join('')+'</div></div>').join('')+'</div>';
}
const statusChart=Object.entries(summary.counts).map(([name,n])=>'<div class="status-row"><span>'+esc(name)+'</span><div class="track"><div class="fill status-'+esc(name)+'" style="width:'+(n/ids.length*100).toFixed(2)+'%"></div></div><strong>'+n+' / '+ids.length+'</strong></div>').join('');
const latencyChart=metricChart(chartData,[{label:'p95',css:'p95',value:v=>v.p95},{label:'p99',css:'p99',value:v=>v.p99}],'ms');
const errorChart=metricChart(chartData,[{label:'HTTP',css:'error',value:v=>validNumber(v.rate)&&v.rate<=1?v.rate*100:null}],'%');
const rows=cases.map(c=>{const links=c.variants.flatMap(v=>v.links.map(p=>`<a href="${esc(url(p))}">${esc(v.variant+'/'+path.basename(p))}</a>`)).join(' · ');const metrics=c.variants.map(v=>`${v.variant}: p95 ${v.p95Ms===null?'—':Number(v.p95Ms).toFixed(2)+' ms'}; errors ${v.httpFailureRate===null?'—':(Number(v.httpFailureRate)*100).toFixed(2)+'%'}`).join('\n');return `<tr data-status="${esc(c.status)}"><td>${esc(c.id)}</td><td>${esc(c.status)}</td><td>${esc(c.run||'—')}</td><td>${esc(metrics||'—')}</td><td>${links||'—'}</td></tr>`;}).join('\n');
const html=`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>iTEST Performance</title><style>body{font:15px system-ui;color:#17233b;background:#f4f7fb;margin:24px}header,section{background:white;padding:20px;border-radius:10px;margin-bottom:16px}table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:left;border-bottom:1px solid #ddd;padding:9px;vertical-align:top}td:nth-child(4){white-space:pre-line}a{color:#1459ad}input,select{padding:8px}small,.note{color:#53627a}.chart-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px}.chart-grid section{margin:0}.status-row,.metric{display:grid;grid-template-columns:125px 1fr 90px;gap:10px;align-items:center;margin:12px 0}.chart-row{padding:10px 0;border-bottom:1px solid #edf0f5}.chart-label{font-weight:600}.metric{grid-template-columns:55px 1fr 100px;margin:6px 0}.track{background:#edf1f6;border-radius:4px;height:14px;overflow:hidden}.fill{height:100%;border-radius:4px}.p95{background:#2770b7}.p99{background:#7657b5}.error,.status-FAILED{background:#cb4652}.status-BLOCKED{background:#cb8b22}.status-REVIEW_REQUIRED{background:#2770b7}.status-NOT_RUN{background:#8797a8}.empty{color:#53627a}@media(max-width:600px){body{margin:12px}.chart-grid{grid-template-columns:1fr}.status-row{grid-template-columns:110px 1fr 60px}}</style></head><body><header><h1>Performance / k6</h1><p>28 workload · ${esc(summary.generatedAt)} · ${Object.entries(summary.counts).map(([k,v])=>`${esc(k)}: ${v}`).join(' | ')}</p><small>Chỉ số từ evidence thực tế. REVIEW_REQUIRED không phải Passed; không cộng trùng các lượt.</small></header><div class="chart-grid"><section><h2>Trạng thái theo PT ID</h2><p class="note">Lượt mới nhất của mỗi ID; mẫu số 28 workload đã đăng ký.</p>${statusChart}</section><section><h2>Thời gian phản hồi HTTP</h2><p class="note">p95 và p99 (ms) theo từng biến thể có số đo. Các workload có điều kiện tải khác nhau; không lấy trung bình hoặc kết luận đạt ngưỡng từ biểu đồ này.</p>${latencyChart}</section><section><h2>Tỷ lệ lỗi HTTP</h2><p class="note">http_req_failed (%) theo từng biến thể có số đo; không thay cho các chỉ số lỗi nghiệp vụ hoặc integrity.</p>${errorChart}</section></div><section><h2>Chi tiết workload và evidence</h2><label>Tìm ID <input id="q" placeholder="PT-PERF"></label> <label>Trạng thái <select id="status"><option value="">Tất cả</option>${Object.keys(summary.counts).map(s=>`<option>${s}</option>`).join('')}</select></label><p><a href="performance-summary.json">JSON tổng hợp</a></p><table id="workloads"><thead><tr><th>Ca</th><th>Trạng thái</th><th>Lượt mới nhất</th><th>HTTP k6</th><th>Evidence</th></tr></thead><tbody>${rows}</tbody></table></section><script>const q=document.querySelector('#q'),s=document.querySelector('#status');function filter(){for(const r of document.querySelectorAll('#workloads tbody tr'))r.hidden=!r.cells[0].textContent.toLowerCase().includes(q.value.toLowerCase())||(s.value&&r.dataset.status!==s.value)}q.oninput=filter;s.onchange=filter;</script></body></html>`;
fs.writeFileSync(path.join(dir,'dashboard.html'),html);
console.log(JSON.stringify({report:relative(path.join(dir,'performance-summary.json')),dashboard:relative(path.join(dir,'dashboard.html')),counts:summary.counts}));
