import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as dotenv from 'dotenv';
import * as http from 'node:http';

const root = path.resolve(__dirname, '..');
const reports = path.join(root, 'reports', 'security');
dotenv.config({ path: path.join(root, '.env.test') });

type Alert = { pluginId: string; name: string; risk: string; confidence: string; method: string; route: string };
type ZapReport = { module: string; status: 'completed' | 'blocked'; scope: string; startedAt: string; endedAt: string; version?: string; requests: { route: string; status: number }[]; alerts: Alert[] | null; reason?: string };
type PlanCase = { id: string; mode: 'Auto' | 'Manual'; objective: string };
const planned: Record<string, PlanCase[]> = JSON.parse(fs.readFileSync(path.join(root,'config/security/security-plan.json'),'utf8')).modules;
const scopes: Record<string, string[]> = {
  acc: ['/accounts','/roles','/profiles'],
  qst: ['/exams/:id/detail'],
  exm: ['/exam-sets','/exams/:id/detail'],
  ses: ['/exam-sessions','/exam-sessions/search','/exam-sessions/my-sessions','/exam-sessions/teacher-sessions'],
  reg: ['/exam-registrations/:id','/exam-session-teachers/:id'],
  rom: ['/exam-attempts/exam-sessions/:id'],
  att: ['/exam-attempts/exam-sessions/:id'],
  mon: ['/fraud-details','/fraud-details/:id','/exam-session-handlings'],
  res: ['/results/search','/results/:id','/results/me','/result-gradings'],
  'nfr-sec': ['/profiles','/accounts','/results/search'],
};
const moduleName = (v: string | undefined) => {
  if (!v || !Object.hasOwn(scopes,v)) throw new Error('Supported security report modules: ' + Object.keys(scopes).join(', '));
  return v;
};
const writeJson = (file: string, value: unknown) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value,null,2)+'\n'); };
function readJson(file: string): any {
  if (!fs.existsSync(file)) return null;
  try { return JSON.parse(fs.readFileSync(file,'utf8')); }
  catch { console.warn('Unreadable report: '+path.relative(root,file)); return null; }
}
const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve,ms));
function docker(args: string[], timeout=20000) {
  const result = spawnSync('docker',args,{cwd:root,encoding:'utf8',timeout,windowsHide:true});
  if(result.error || result.status !== 0) throw new Error('Docker command failed: '+args[0]+' (check Docker Desktop, image and permissions)');
  return result.stdout.trim();
}
async function jsonApi(base: string, key: string, endpoint: string, params: Record<string,string> = {}) {
  const url = new URL('/JSON/'+endpoint+'/',base);
  for (const [name,value] of Object.entries(params)) url.searchParams.set(name,value);
  // Use origin-form HTTP requests: fetch can send the mapped port as an
  // absolute proxy target, which ZAP then tries to reach inside its container.
  const data = await new Promise<any>((resolve, reject) => {
    const req = http.get({hostname:url.hostname, port:url.port, path:url.pathname+url.search,
      headers:{Host:'127.0.0.1:8080','X-ZAP-API-Key':key}, timeout:15000}, res => {
      let body='';
      res.setEncoding('utf8');
      res.on('data', chunk => { body+=chunk; if(body.length>5_000_000) req.destroy(new Error('ZAP API response too large')); });
      res.on('end', () => {
        if(!res.statusCode || res.statusCode<200 || res.statusCode>=300) return reject(new Error('ZAP API HTTP '+res.statusCode+' for '+endpoint));
        try { resolve(JSON.parse(body)); } catch { reject(new Error('Invalid ZAP API JSON for '+endpoint)); }
      });
    });
    req.on('timeout',()=>req.destroy(new Error('ZAP API timed out')));
    req.on('error',reject);
  });
  if(data.code) throw new Error('ZAP API rejected '+endpoint);
  return data;
}
async function zap(module: string): Promise<boolean> {
  const startedAt = new Date().toISOString(), file = path.join(reports,module,'zap-report.json');
  const scope = 'Passive-only unauthenticated GET requests to explicitly listed local API routes; generated nonexistent resource ID for parameterized routes; no SSE streams, spider, active scan or authenticated coverage.';
  const requests: ZapReport['requests'] = [];
  const name = 'itest-zap-'+randomUUID().slice(0,12), key = randomUUID().replace(/-/g,'');
  let launched = false, version: string | undefined;
  try {
    const { assertLocal } = await import('../helpers/integration/environment.helper');
    assertLocal();
    // The container is unique to this run; API port is random and exposed only on loopback.
    const local = new URL(process.env.BACKEND_URL || 'http://localhost:3000/api/v1');
    if(!['localhost','127.0.0.1','[::1]'].includes(local.hostname) || local.protocol!=='http:' || local.port!=='3000' || local.pathname.replace(/\/$/,'')!=='/api/v1' || local.username || local.password || local.search || local.hash)
      throw new Error('Expected local HTTP backend on port 3000 with /api/v1');
    const check=await fetch(local.origin+'/api/v1/exam-sessions',{redirect:'manual',signal:AbortSignal.timeout(10000)});
    if(check.status>=500 || (check.status>=300&&check.status<400)) throw new Error('Backend not ready or redirects');
    await check.body?.cancel();
    docker(['info','--format','{{.ServerVersion}}']);
    // Pull separately when not cached so failure does not leave a partially launched container.
    try { docker(['image','inspect','ghcr.io/zaproxy/zaproxy:stable']); }
    catch { docker(['pull','ghcr.io/zaproxy/zaproxy:stable'],300000); }
    docker(['run','--rm','-d','--name',name,'-p','127.0.0.1::8080','--add-host=host.docker.internal:host-gateway',
      'ghcr.io/zaproxy/zaproxy:stable','zap.sh','-daemon','-host','0.0.0.0','-port','8080',
      '-config','api.addrs.addr.name=.*','-config','api.addrs.addr.regex=true','-config','api.key='+key],30000);
    launched=true;
    const port=docker(['port',name,'8080/tcp']).match(/127\.0\.0\.1:(\d+)/)?.[1];
    if(!port) throw new Error('Could not determine loopback ZAP port');
    const base='http://127.0.0.1:'+port;
    const target='http://host.docker.internal:3000/api/v1';
    const readyUntil=Date.now()+120000;
    while(Date.now()<readyUntil) {
      try { const data=await jsonApi(base,key,'core/view/version'); if(typeof data.version==='string'){version=data.version;break;} }
      catch { /* wait for daemon startup */ }
      await delay(1000);
    }
    if(!version) throw new Error('ZAP daemon did not become ready');
    const probeId=randomUUID();
    const routes=scopes[module].map(template=>({template,path:template.replace(':id',probeId)}));
    for(const {template,path:route} of routes){
      // Do not follow redirects or explore any additional URLs.
      const url=target+route;
      await jsonApi(base,key,'core/action/accessUrl',{url,followRedirects:'false'});
      const history=await jsonApi(base,key,'core/view/messages',{baseurl:url,start:'0',count:'100'});
      const messages=Array.isArray(history.messages)?history.messages:[];
      const match=messages.find((m:any)=>typeof m.requestHeader==='string' && m.requestHeader.startsWith('GET ') &&
        (m.requestHeader.split(/\r?\n/,1)[0].split(' ')[1]===url || m.requestHeader.split(/\r?\n/,1)[0].split(' ')[1]==='/api/v1'+route));
      const status=Number(typeof match?.responseHeader==='string'?match.responseHeader.match(/^HTTP\/[\d.]+\s+(\d{3})/)?.[1]:NaN);
      if(!Number.isInteger(status)||status>=500||status<200||(status>=300&&status<400)) throw new Error('No valid local backend response through ZAP for '+route);
      requests.push({route:template,status});
    }
    const until=Date.now()+90000;
    let empty=0;
    while(Date.now()<until&&empty<3){
      const count=Number((await jsonApi(base,key,'pscan/view/recordsToScan')).recordsToScan);
      if(!Number.isInteger(count)||count<0)throw new Error('Invalid passive scan queue');
      empty=count===0?empty+1:0;
      await delay(1000);
    }
    if(empty<3)throw new Error('Passive scan queue did not finish');
    const alerts: Alert[]=[];
    for(let start=0;;start+=100){
      const page=(await jsonApi(base,key,'core/view/alerts',{baseurl:target+'/',start:String(start),count:'100'})).alerts;
      if(!Array.isArray(page))throw new Error('Invalid ZAP alerts response');
      for(const a of page){
        let url: URL; try { url=new URL(String(a.url)); } catch {continue;}
        const route=routes.find(r=>r.path===url.pathname.replace(/^\/api\/v1/,''))?.template;
        if(url.origin!=='http://host.docker.internal:3000'||!route)continue;
        const risk=['High','Medium','Low','Informational'].includes(a.risk)?a.risk:'Unknown';
        // Avoid evidence snippets, raw headers, query strings and credentials.
        alerts.push({pluginId:String(a.pluginId??''),name:String(a.name??a.alert??'Unnamed alert'),risk,confidence:String(a.confidence??''),method:String(a.method??'GET'),route});
      }
      if(page.length<100)break;
      if(start>=9900)throw new Error('ZAP alert pagination exceeded safe limit');
    }
    writeJson(file,{module,status:'completed',scope,startedAt,endedAt:new Date().toISOString(),version,requests,alerts} satisfies ZapReport);
    console.log('ZAP passive report: '+path.relative(root,file)+' ('+alerts.length+' alert instances)');
    return true;
  } catch(error) {
    const reason=error instanceof Error?error.message:'ZAP execution failed';
    writeJson(file,{module,status:'blocked',scope,startedAt,endedAt:new Date().toISOString(),version,requests,alerts:null,reason} satisfies ZapReport);
    console.error('ZAP blocked: '+reason);
    return false;
  } finally {
    if(launched){try{docker(['rm','-f',name]);}catch{console.error('Could not remove dedicated ZAP container '+name);process.exitCode=1;}}
  }
}
const esc = (v: unknown) => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function dashboard(){
  fs.mkdirSync(reports,{recursive:true});
  const rows: {module:string; id:string; mode:string; objective:string; status:string; duration:string; evidence:number}[]=[];
  const summaries: string[]=[];
  const alertRows: string[]=[];
  for(const [module,plan] of Object.entries(planned)){
    const dir=path.join(reports,module);
    const moduleReport=path.join(dir,'jest-results.json'), globalReport=path.join(reports,'jest-results.json');
    const latest=fs.existsSync(globalReport)&&(!fs.existsSync(moduleReport)||fs.statSync(globalReport).mtimeMs>fs.statSync(moduleReport).mtimeMs)?globalReport:moduleReport;
    const jest=readJson(latest);
    const browserPath=path.join(dir,'browser-results.json');
    const globalBrowser=path.join(reports,'browser-results.json');
    const browser=readJson(fs.existsSync(globalBrowser)&&(!fs.existsSync(browserPath)||fs.statSync(globalBrowser).mtimeMs>fs.statSync(browserPath).mtimeMs)?globalBrowser:browserPath);
    const report=readJson(path.join(dir,'zap-report.json')) as ZapReport|null;
    const run=readJson(path.join(dir,'run-status.json'));
    const actual=new Map<string,any[]>();
    for(const suite of Array.isArray(jest?.testResults)?jest.testResults:[]){
      for(const test of Array.isArray(suite.assertionResults)?suite.assertionResults:[]){
        const id=String(test.fullName??test.title??'').match(/\bSEC-[A-Z]+\d{3}-\d{2}[a-z]?(?:-[a-z]+)?\b/)?.[0];
        if(id&&plan.some(p=>p.id===id))actual.set(id,[...(actual.get(id)??[]),test]);
      }
    }
    function addBrowser(suite: any){
      for(const spec of suite.specs??[]){
        const id=String(spec.title??'').match(/\bSEC-[A-Z]+\d{3}-\d{2}[a-z]?\b/)?.[0];
        if(!id||!plan.some(p=>p.id===id)) continue;
        for(const test of spec.tests??[]){
          const results=test.results??[], last=results[results.length-1];
          const status=test.status==='expected'&&last?.status==='passed'?'passed':test.status==='skipped'||last?.status==='skipped'?'skipped':'failed';
          actual.set(id,[...(actual.get(id)??[]),{status,duration:last?.duration}]);
        }
      }
      for(const child of suite.suites??[])addBrowser(child);
    }
    for(const suite of browser?.suites??[])addBrowser(suite);
    const evidenceDir=path.join(dir,'evidence');
    const evidence=fs.existsSync(evidenceDir)?fs.readdirSync(evidenceDir).filter(x=>x.endsWith('.json')).map(x=>readJson(path.join(evidenceDir,x))).filter(Boolean):[];
    for(const p of plan){
      const tests=actual.get(p.id)??[], t=tests[0];
      const status=p.mode==='Manual'?(tests.length?'Có test bổ trợ; cần đối chiếu thủ công':'Chưa có bằng chứng thủ công'):tests.length>1?'Cần đối chiếu (trùng mã)':t?.status==='passed'?'Đạt':t?.status==='failed'?'Không đạt':['pending','skipped','todo','disabled'].includes(t?.status)?'Bị chặn':jest?.deferredSecurityCases?.[p.id]?'Bị chặn (chạy riêng)':(jest?.blocked||browser?.blocked||run?.jestExitCode!==undefined&&run?.jestExitCode!==0)?'Bị chặn (runner)': 'Chưa chạy';
      rows.push({module,id:p.id,mode:p.mode,objective:p.objective,status,duration:typeof t?.duration==='number'?t.duration+' ms':'—',
        evidence:evidence.filter(e=>e.caseId===p.id&&(!jest?.startTime||Date.parse(e.startedAt)>=jest.startTime)).length});
    }
    const completed=report?.status==='completed'&&Array.isArray(report.alerts);
    const alerts=completed?report!.alerts!:null;
    const counts=['High','Medium','Low','Informational','Unknown'].map(r=>r+': '+(alerts?alerts.filter(a=>a.risk===r).length:'—')).join(' · ');
    summaries.push('<section><h2>'+esc(module.toUpperCase())+' · ZAP</h2><p>'+esc(completed?'Hoàn tất quét thụ động':report?'Bị chặn: '+report.reason:'Chưa quét')+'</p><p class="muted">'+esc(report?.scope??'Chưa có báo cáo ZAP')+'</p><p>'+esc(counts)+'</p><p>HTTP: '+esc(report?.requests?.map(r=>r.route+' '+r.status).join(' · ')??'—')+'</p></section>');
    if(alerts)for(const a of alerts)alertRows.push('<tr>'+[module.toUpperCase(),a.risk,a.name,a.confidence,a.method,a.route].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>');
  }
  const count=(s:string)=>rows.filter(x=>x.status.startsWith(s)).length;
  const table=rows.map(r=>'<tr data-module="'+esc(r.module)+'" data-status="'+esc(r.status)+'" data-mode="'+esc(r.mode)+'" data-objective="'+esc(r.objective)+'">'+[r.module.toUpperCase(),r.id,r.mode,r.objective,r.status,r.duration,r.evidence].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
  const options=(values:string[])=>'<option value="">Tất cả</option>'+[...new Set(values)].sort().map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
  const cards=[['Phạm vi',rows.length],['Đạt',count('Đạt')],['Không đạt',count('Không đạt')],['Bị chặn',count('Bị chặn')],['Chưa có kết quả',rows.length-count('Đạt')-count('Không đạt')-count('Bị chặn')]].map(([a,b])=>'<div class="metric"><span>'+esc(a)+'</span><strong>'+esc(b)+'</strong></div>').join('');
  const html='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>iTEST Security Dashboard</title><style>'
    +'body{font:15px system-ui,sans-serif;margin:0;background:#f5f7fa;color:#172033}main{max-width:1250px;margin:auto;padding:28px}h1{margin:0 0 8px;font-size:30px}h2{font-size:19px}section,.metric{background:white;border:1px solid #dbe1ea;border-radius:10px;padding:16px;margin:16px 0}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px}.metric{margin:0}.metric span{display:block;color:#536174}.metric strong{display:block;font-size:30px;margin-top:8px}.muted{color:#5b687a}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left}th,td{border-bottom:1px solid #e1e6ee;padding:10px;vertical-align:top}th{background:#f1f4f8}label{display:inline-flex;flex-direction:column;gap:5px;margin:0 12px 10px 0}select,input{padding:8px;border:1px solid #c6cfdb;border-radius:5px;background:white}tr[hidden]{display:none}footer{color:#596577;margin-top:22px}</style></head><body><main>'
    +'<h1>iTEST Security Dashboard</h1><p class="muted">Tạo lúc '+esc(new Date().toISOString())+' · Phạm vi kế hoạch 10 phân hệ: 233 ca (51 tự động, 182 thủ công). Không suy diễn Pass từ cảnh báo ZAP hoặc ca chưa có bằng chứng.</p><div class="metrics">'+cards+'</div>'
    +'<section><h2>Kết quả theo Test Case</h2><label>Phân hệ<select id="module">'+options(rows.map(r=>r.module))+'</select></label><label>Trạng thái<select id="status">'+options(rows.map(r=>r.status))+'</select></label><label>Phương thức<select id="mode">'+options(rows.map(r=>r.mode))+'</select></label><label>Mục tiêu<select id="objective">'+options(rows.map(r=>r.objective))+'</select></label><label>Mã ca<input id="search" placeholder="SEC-SES"></label><div class="scroll"><table><thead><tr><th>Phân hệ</th><th>Mã ca</th><th>Phương thức</th><th>Mục tiêu</th><th>Trạng thái</th><th>Thời gian</th><th>Evidence JSON</th></tr></thead><tbody id="cases">'+table+'</tbody></table></div><p id="visible"></p></section>'
    +summaries.join('')+'<section><h2>Cảnh báo ZAP quan sát được</h2><label>Mức rủi ro<select id="risk">'+options(['High','Medium','Low','Informational','Unknown'])+'</select></label><div class="scroll"><table><thead><tr><th>Phân hệ</th><th>Risk</th><th>Cảnh báo</th><th>Confidence</th><th>Method</th><th>Route</th></tr></thead><tbody id="alerts">'+(alertRows.join('')||'<tr><td colspan="6">Không có dòng cảnh báo để hiển thị; kiểm tra trạng thái quét ở trên.</td></tr>')+'</tbody></table></div></section>'
    +'<footer>Jest và ZAP là hai nguồn độc lập. Chưa có kết quả manual không đồng nghĩa với Chưa chạy trên Google Sheets. ZAP alert cần xác minh trước khi lập defect. Không lưu JWT hoặc response body trong dashboard.</footer></main><script>const ids=["module","status","mode","objective"];function filter(){let n=0;for(const r of document.querySelectorAll("#cases tr")){r.hidden=ids.some(k=>document.getElementById(k).value&&r.dataset[k]!==document.getElementById(k).value)||!r.cells[1].textContent.toLowerCase().includes(document.getElementById("search").value.toLowerCase());if(!r.hidden)n++;}document.getElementById("visible").textContent="Hiển thị "+n+" ca";}for(const id of [...ids,"search"])document.getElementById(id).addEventListener("input",filter);document.getElementById("risk").addEventListener("change",e=>{for(const r of document.querySelectorAll("#alerts tr"))r.hidden=r.cells.length>1&&e.target.value&&r.cells[1].textContent!==e.target.value;});filter();</script></body></html>';
  const file=path.join(reports,'dashboard.html');fs.writeFileSync(file,html);console.log('Dashboard: '+path.relative(root,file));
}
async function combined(module:string){
  const dir=path.join(reports,module);fs.mkdirSync(dir,{recursive:true});
  // Keep previous outputs separate; never show stale reports as the latest run.
  const previous=['jest-results.json','browser-results.json','zap-report.json','run-status.json','evidence'].filter(n=>fs.existsSync(path.join(dir,n)));
  if(previous.length){const archive=path.join(dir,'archive',new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,6));fs.mkdirSync(archive,{recursive:true});for(const n of previous)fs.renameSync(path.join(dir,n),path.join(archive,n));}
  const startedAt=new Date().toISOString();
  let jestExitCode=1, zapOk=false;
  try{
    const r=spawnSync(process.execPath,[path.join(root,'node_modules/jest/bin/jest.js'),'--config','config/jest/jest.security.config.ts','--runInBand','--verbose','--json','--outputFile='+path.join(dir,'jest-results.json'),'tests/security/'+module],{cwd:root,stdio:'inherit',timeout:1800000});
    jestExitCode=r.status??1;
    if(r.error)console.error('Jest runner did not finish: '+r.error.message);
    const browserDir=path.join(root,'tests/security-browser',module);
    if(fs.existsSync(browserDir)){
      const b=spawnSync(process.execPath,[path.join(root,'node_modules/@playwright/test/cli.js'),'test','--config','config/playwright/security.config.ts','--reporter=json','tests/security-browser/'+module],{cwd:root,stdio:'inherit',env:{...process.env,PLAYWRIGHT_JSON_OUTPUT_FILE:path.join(dir,'browser-results.json')},timeout:1800000});
      if(b.status!==0)jestExitCode=1;
    }
  } finally {
    try{zapOk=await zap(module);}
    finally{
      writeJson(path.join(dir,'run-status.json'),{module,startedAt,endedAt:new Date().toISOString(),jestExitCode,zapCompleted:zapOk});
      dashboard();
    }
  }
  if(jestExitCode!==0||!zapOk)process.exitCode=1;
}
async function main(){
  const [command,module]=process.argv.slice(2);
  if(command==='dashboard'){dashboard();return;}
  if(command==='zap'){if(!await zap(moduleName(module)))process.exitCode=1;return;}
  if(command==='report'){await combined(moduleName(module));return;}
  throw new Error('Usage: security:zap -- <module> | security:report -- <module> | security:dashboard; modules: '+Object.keys(scopes).join(', '));
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Security report failed');process.exitCode=1;});
