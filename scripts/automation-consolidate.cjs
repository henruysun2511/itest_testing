'use strict';
// Combine explicitly selected runs by automation ID without changing runner history.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'reports/automation/consolidated');
const inputs = process.argv.slice(2);
if (!inputs.length) throw Error('Usage: node scripts/automation-consolidate.cjs <run-summary.json> [...]');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const encodePath = value => value.split('/').map(encodeURIComponent).join('/');
const cases = new Map();
const sources = [];
for (const input of inputs) {
  const file = path.resolve(root, input);
  const data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  if (!Array.isArray(data.cases) || typeof data.runId !== 'string') throw Error('Invalid summary: ' + input);
  sources.push({runId:data.runId, suite:data.suite, finishedAt:data.finishedAt, source:path.relative(output,file).split(path.sep).join('/')});
  for (const item of data.cases) {
    if (!/^AT-[A-Z0-9-]+[a-z]?$/.test(item.id) || !['PASSED','FAILED','BLOCKED','SKIPPED','ERROR'].includes(item.status)) throw Error('Invalid case: ' + item.id);
    const evidence = item.evidence && path.resolve(path.dirname(file), item.evidence);
    const runDir = path.dirname(file) + path.sep;
    if (evidence && !evidence.startsWith(runDir)) throw Error('Invalid evidence path: ' + item.id);
    cases.set(item.id, {...item, sourceRun:data.runId, evidenceLink:evidence && fs.existsSync(evidence) ? path.relative(output,evidence).split(path.sep).join('/') : null});
  }
}
const rows = [...cases.values()].sort((a,b) => a.id.localeCompare(b.id));
const statuses = ['PASSED','FAILED','BLOCKED','SKIPPED','ERROR'];
const counts = Object.fromEntries(statuses.map(s => [s,rows.filter(c => c.status === s).length]));
const modules = [...new Set(rows.map(c => c.module))].sort();
const summary = {generatedAt:new Date().toISOString(),scope:'Latest result per ID from explicitly selected runs',counts,sources,cases:rows};
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'summary.json'),JSON.stringify(summary,null,2)+'\n');
const csvCell = v => '"' + String(v ?? '').replace(/"/g,'""') + '"';
fs.writeFileSync(path.join(output,'results.csv'),[['ID','Source ID','Module','Level','Status','Source run','Reason','Evidence'],...rows.map(c=>[c.id,c.sourceCaseId,c.module,c.level,c.status,c.sourceRun,c.reason,c.evidenceLink])].map(r=>r.map(csvCell).join(',')).join('\n')+'\n');
const opts = values => values.map(v => '<option>'+esc(v)+'</option>').join('');
const table = rows.map(c=>`<tr data-module="${esc(c.module)}" data-status="${esc(c.status)}"><td>${esc(c.id)}</td><td>${esc(c.sourceCaseId)}</td><td>${esc(c.module)}</td><td>${esc(c.level)}</td><td class="${esc(c.status)}">${esc(c.status)}</td><td>${esc(c.reason||'—')}</td><td>${esc(c.sourceRun)}</td><td>${c.evidenceLink?`<a href="${esc(encodePath(c.evidenceLink))}">Evidence</a>`:'—'}</td></tr>`).join('\n');
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>iTEST Automation — tổng hợp</title><style>body{font:15px system-ui;background:#f3f6fa;color:#243449;margin:28px}main{max-width:1500px;margin:auto}section{background:white;padding:18px;border:1px solid #dbe2ea;border-radius:8px;margin:16px 0;overflow:auto}.stats{display:flex;gap:12px;flex-wrap:wrap}.stat{background:white;padding:14px;border-radius:8px;min-width:100px}.stat strong{display:block;font-size:24px}table{width:100%;border-collapse:collapse}td,th{padding:9px;text-align:left;border-bottom:1px solid #ddd;vertical-align:top}th{background:#e8edf4}.PASSED{color:#176c36}.FAILED,.ERROR{color:#a12323}.BLOCKED,.SKIPPED{color:#935800}input,select{padding:7px}tr[hidden]{display:none}</style></head><body><main><h1>iTEST Automation — tổng hợp theo ID</h1><p>Chọn kết quả mới nhất của mỗi ID từ các lượt liệt kê; blocked và skipped không phải pass. Đây không phải một lượt chạy duy nhất.</p><div class="stats"><div class="stat">ID<strong>${rows.length}</strong></div>${statuses.map(s=>`<div class="stat ${s}">${s}<strong>${counts[s]}</strong></div>`).join('')}</div><section><h2>Test cases</h2><label>Phân hệ <select id="module"><option value="">Tất cả</option>${opts(modules)}</select></label> <label>Trạng thái <select id="status"><option value="">Tất cả</option>${opts(statuses)}</select></label> <label>Tìm <input id="query" placeholder="AT / source ID"></label> <a href="results.csv">CSV</a> · <a href="summary.json">JSON</a><table id="cases"><thead><tr><th>Automation ID</th><th>Source ID</th><th>Phân hệ</th><th>Loại</th><th>Kết quả</th><th>Lý do</th><th>Lượt</th><th>Evidence</th></tr></thead><tbody>${table}</tbody></table></section><section><h2>Lượt nguồn</h2><ul>${sources.map(s=>`<li>${esc(s.runId)} · ${esc(s.suite)} · ${esc(s.finishedAt)} · <a href="${esc(encodePath(s.source))}">summary</a></li>`).join('')}</ul><p>Evidence thô chỉ dùng cục bộ; kiểm tra dữ liệu trước khi chia sẻ.</p></section></main><script>const m=document.querySelector('#module'),s=document.querySelector('#status'),q=document.querySelector('#query');function filter(){for(const r of document.querySelectorAll('#cases tbody tr'))r.hidden=!!((m.value&&r.dataset.module!==m.value)||(s.value&&r.dataset.status!==s.value)||(q.value&&!r.textContent.toLowerCase().includes(q.value.toLowerCase())))}for(const x of [m,s,q])x.addEventListener('input',filter);</script></body></html>`;
fs.writeFileSync(path.join(output,'dashboard.html'),html);
console.log(JSON.stringify({selected:rows.length,counts,output:path.relative(root,output)}));
