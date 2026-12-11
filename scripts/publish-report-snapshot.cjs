'use strict';
// Export allowlisted aggregate data only. Never copy raw logs, traces or credentials.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'), reports=path.join(root,'reports'), out=path.join(reports,'published');
const read=p=>{try{return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));}catch{return null;}};
const safeStatus=s=>['PASSED','FAILED','BLOCKED','SKIPPED','ERROR','INCOMPLETE','NOT_RUN','REVIEW_REQUIRED'].includes(s)?s:'UNKNOWN';
const count=n=>Number.isInteger(n)&&n>=0?n:null;
const safeId=s=>typeof s==='string'&&/^(?:AT|IT|ST|UT|SEC|PT)-[A-Z0-9-]+[a-z]?$/.test(s)?s:null;
const safeTime=s=>typeof s==='string'&&!Number.isNaN(Date.parse(s))?new Date(s).toISOString():null;
const files=d=>{try{return fs.readdirSync(d,{withFileTypes:true});}catch{return [];}};
const unit=read(path.join(reports,'unit/unit-summary.json'));
const integration=read(path.join(reports,'integration/integration-summary.json'));
const system=read(path.join(reports,'system/system-summary.json'));
const securityDirs=files(path.join(reports,'security/runs')).filter(x=>x.isDirectory()).map(x=>x.name).sort();
const security=securityDirs.length?read(path.join(reports,'security/runs',securityDirs.at(-1),'summary.json')):null;
const automation=read(path.join(reports,'automation/all/latest.json'));
const regression=read(path.join(reports,'regression/regression-summary.json'));
const metrics=x=>x?Object.fromEntries(['statements','branches','functions','lines'].map(k=>[k,typeof x[k]?.pct==='number'?x[k].pct:null])):null;
const moduleName=s=>typeof s==='string'&&/^(all|acc|qst|exm|ses|reg|rom|att|mon|res|nfr-sec|nfr-perf)$/.test(s)?s:'unknown';
const unitRow=x=>({module:moduleName(x.module),status:safeStatus(x.status),total:count(x.total),passed:count(x.passed),failed:count(x.failed),skipped:count(x.skipped),coverage:metrics(x.coverage)});
const jobs=integration?.extendedJobs||[];
const secAlerts=[];
for(const m of ['acc','qst','exm','ses','reg','rom','att','mon','res','nfr-sec']){
 const z=read(path.join(reports,'security',m,'zap-report.json'));
 if(z)secAlerts.push({module:m,status:z.status==='completed'?'COMPLETED':'BLOCKED',endedAt:safeTime(z.endedAt),counts:Object.fromEntries(['High','Medium','Low','Informational','Unknown'].map(k=>[k,Array.isArray(z.alerts)?z.alerts.filter(a=>a.risk===k).length:null]))});
}
const perfDirs=files(path.join(reports,'performance')).filter(x=>x.isDirectory()&&/^\d{4}-.*-PT-PERF\d{3}-\d{2}$/.test(x.name)).map(x=>x.name).sort();
const perf={};for(const name of perfDirs){const id=name.match(/PT-PERF\d{3}-\d{2}$/)?.[0];if(id)perf[id]={id,latestRun:name,review:'REVIEW_REQUIRED'};}
const report={generatedAt:new Date().toISOString(),description:'Sanitized local snapshot; individual runs and evidence are not included.',
 unit:unit?{generatedAt:safeTime(unit.generatedAt),total:unitRow(unit.totalRun),modules:(unit.modules||[]).map(unitRow),coverageScope:'Jest collected files only; backend coverage is not established.'}:null,
 integration:integration?{generatedAt:safeTime(integration.generatedAt),default:integration.defaultRun?.jobs?.map(j=>({status:safeStatus(j.status),passed:count(j.passed),failed:count(j.failed),skipped:count(j.skipped)}))||[],jobs:jobs.map(j=>({name:/^[a-z0-9-]+$/.test(j.name)?j.name:'unknown',status:safeStatus(j.status),ids:(j.ids||[]).map(safeId).filter(Boolean),runComplete:j.runComplete===true})),manual:'NOT_ASSESSED'}:null,
 system:system?{generatedAt:safeTime(system.generatedAt),status:safeStatus(system.status),main:(system.mainRun?.results||system.results||[]).map(x=>({name:/^[a-z-]+$/.test(x.name)?x.name:'unknown',status:safeStatus(x.status),passed:count(x.passed),failed:count(x.failed),skipped:count(x.skipped)})),browser:system.browser?{total:count(system.browser.total),passed:count(system.browser.passed),failed:count(system.browser.failed),blocked:count(system.browser.blocked),notRun:count(system.browser.notRun)}:null,retests:(system.retests||[]).map(x=>({status:safeStatus(x.status),results:(x.results||[]).map(r=>({name:/^[a-z-]+$/.test(r.name)?r.name:'unknown',status:safeStatus(r.status),passed:count(r.passed),failed:count(r.failed)}))})),manual:'NOT_ASSESSED',note:'Historical main run; see system-regression-2026-12-11.md for later focus retests.'}:null,
 security:security?{profile:security.profile==='extended'?'extended':'local',status:safeStatus(security.status),counts:{passed:count(security.counts?.PASSED),failed:count(security.counts?.FAILED),blocked:count(security.counts?.BLOCKED)},deferred:Object.keys(security.deferredCases||{}).map(safeId).filter(Boolean),zap:secAlerts,zapScope:'Passive unauthenticated GET to selected local API routes; alerts require review.'}:null,
 automation:automation?{status:safeStatus(automation.status),suite:/^[a-z-]+$/.test(automation.suite||'')?automation.suite:null,startedAt:safeTime(automation.startedAt),finishedAt:safeTime(automation.finishedAt),planned:count(automation.planned),counts:Object.fromEntries(['PASSED','FAILED','BLOCKED','SKIPPED','ERROR'].map(k=>[k,count(automation.counts?.[k])])),cases:(automation.cases||[]).map(c=>({id:safeId(c.id),sourceCaseId:safeId(c.sourceCaseId),module:moduleName(c.module),status:safeStatus(c.status)})).filter(c=>c.id),note:'Latest all-scope report; excludes independent retests.'}:null,
 regression:regression?{generatedAt:safeTime(regression.generatedAt),status:safeStatus(regression.status),suites:(regression.suites||[]).map(s=>({name:/^[a-z-]+$/.test(s.name||'')?s.name:'unknown',status:safeStatus(s.status),groups:(s.groups||[]).map(g=>({name:/^[a-z-]+$/.test(g.name||'')?g.name:'unknown',total:count(g.total),passed:count(g.passed),failed:count(g.failed),skipped:count(g.skipped)}))})),retests:(regression.retests||[]).map(r=>({id:safeId(r.id),status:safeStatus(r.status)})).filter(r=>r.id),note:'Suites overlap; retests are separate from original results.'}:null,
 performance:{registered:28,observed:Object.values(perf),note:'Run directory inventory only; completeness, thresholds and topology require review.'},
 notes:['Raw reports, screenshots, traces, credentials and biometric fixtures are excluded.','Retests and default suites may overlap; do not add their counts.','Unassessed manual cases are not passes.']};
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2)+'\n');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const section=(title,data)=>`<section><h2>${esc(title)}</h2><pre>${esc(JSON.stringify(data,null,2))}</pre></section>`;
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>iTEST report snapshot</title><style>body{font:16px system-ui;max-width:1100px;margin:auto;padding:24px;background:#f5f7fb;color:#17233b}section{background:white;border-radius:8px;padding:16px;margin:16px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>iTEST: báo cáo kiểm thử</h1><p>Dữ liệu tổng hợp đã lọc; xem thời gian từng report và không cộng trùng các lượt chạy.</p>${section('Unit',report.unit)}${section('Integration',report.integration)}${section('System',report.system)}${section('Security và ZAP',report.security)}${section('Automation',report.automation)}${section('Regression và retest',report.regression)}${section('Performance',report.performance)}${section('Giới hạn',report.notes)}</html>`;
fs.writeFileSync(path.join(out,'index.html'),html);
console.log('Published sanitized snapshot to reports/published (raw evidence excluded).');
