'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const H=require('../../helpers/automation/runner.helper.cjs'),P=require('../../config/automation/automation-plan.json');
const X=require('../../helpers/automation/execution.helper.cjs');
const root=path.resolve(__dirname,'../..');
test('139 selected mappings; SES 14 and exactly 3 unit, 3 integration, 4 system, 4 security',()=>{H.validate(P.cases,root);assert.equal(P.cases.length,139);const s=H.select(P.cases,'ses');assert.equal(s.length,14);assert.deepEqual(Object.fromEntries(['unit','integration','system','security'].map(l=>[l,s.filter(c=>c.level===l).length])),{unit:3,integration:3,system:4,security:4});assert.equal(H.select(P.cases,'ses',{suite:'smoke'}).length,5);assert.equal(H.select(P.cases,'acc').length,16);assert.equal(H.select(P.cases,'all').length,139);assert.equal(H.select(P.cases,'ses,acc').length,30);assert.equal(H.select(P.cases,'acc',{suite:'smoke'}).length,4);assert.equal(H.select(P.cases,'all',{suite:'smoke'}).length,28);assert.equal(H.select(P.cases,'all',{suite:'critical'}).length,112);assert.equal(H.select(P.cases,'all',{suite:'regression'}).length,138);assert.equal(H.select(P.cases,'qst').length,9);assert.throws(()=>H.select(P.cases,'unknown'));assert.throws(()=>H.select(P.cases,'acc,acc'));});
test('strict source ID boundary and report path, skipped and missing are not passes',()=>{const c=H.select(P.cases,'ses')[0];const r={file:c.file,title:c.sourceCaseId+': actual',status:'PASSED',durationMs:3};assert.equal(H.summarizeCase(c,[r],0,root).status,'PASSED');assert.equal(H.summarizeCase(c,[{...r,title:c.sourceCaseId+'a: other'}],0,root).status,'ERROR');assert.equal(H.summarizeCase(c,[{...r,file:'wrong.spec.ts'}],0,root).status,'ERROR');assert.equal(H.summarizeCase(c,[r,{...r,status:'SKIPPED'}],0,root).status,'BLOCKED');assert.equal(H.summarizeCase(c,[r,{...r,status:'FAILED'}],1,root).status,'FAILED');assert.equal(H.verdict([{status:'SKIPPED'}]),'BLOCKED');});
test('Jest and Playwright parsers retain actual statuses; no missing report success',()=>{assert.equal(H.parseJest({testResults:[{name:'x',assertionResults:[{title:'a',status:'pending'}]}]})[0].status,'SKIPPED');assert.equal(H.parsePlaywright({suites:[{file:'x',specs:[{title:'a',tests:[{status:'unexpected',results:[{status:'failed'}]}]}]}]})[0].status,'FAILED');assert.equal(H.verdict([]),'BLOCKED');assert.equal(H.verdict([{status:'PASSED'}],true),'FAILED');});
test('dashboard escapes untrusted content',()=>{const html=H.html({module:'ses',runId:'<script>',suite:'full',status:'BLOCKED',counts:{BLOCKED:1},cases:[{id:'<img>',sourceCaseId:'x',level:'unit',status:'BLOCKED',reason:'<script>'}]});assert.ok(html.includes('&lt;script&gt;'));assert.equal((html.match(/<script>/g)||[]).length,1);assert.ok(!html.includes('<img>'));});

test('source IDs and conditional cases are selected without changing scope',()=>{
 const c=H.select(P.cases,'acc',{only:['AT-ACC004-03']})[0];
 assert.equal(c.sourceCaseId,'IT-ACC004-01');
 assert.throws(()=>H.select(P.cases,'ses',{only:[c.id]}));
 assert.equal(H.select(P.cases,'all',{last:[{id:c.id,status:'BLOCKED'}]}).length,0);
 assert.equal(H.select(P.cases,'all',{last:[{id:c.id,status:'BLOCKED'}],lastBlocked:true})[0].id,c.id);
 assert.ok(H.select(P.cases,'all',{suite:'regression'}).every(c=>c.regression));
});
test('execution groups never mix runner, config or conditional profiles',()=>{
 const groups=X.groupsFor(H.select(P.cases,'acc'));
 for(const g of groups)assert.ok(g.cases.every(c=>c.runner===g.runner&&c.config===g.config&&X.profile(c)===g.profile));
 const system=groups.filter(g=>g.level==='system');
 assert.deepEqual(system.map(g=>g.runner).sort(),['jest','playwright']);
 const oauth=groups.find(g=>g.profile==='oauth-harness');
 assert.deepEqual(oauth.cases.map(c=>c.id),['AT-ACC004-03']);
 assert.equal(X.caseBlockers(oauth.cases[0],{}).length,1);
 assert.equal(X.caseBlockers(oauth.cases[0],{INTEGRATION_OAUTH_HARNESS:'yes'}).length,1);
 assert.deepEqual(X.caseBlockers(oauth.cases[0],{INTEGRATION_OAUTH_HARNESS:'yes'},{allowHarness:true}),[]);
 assert.equal(X.childEnvironment(oauth,{},()=>({INTEGRATION_OAUTH_HARNESS:'no'})).INTEGRATION_OAUTH_HARNESS,'yes');
 const standard=groups.find(g=>g.profile==='standard');
 assert.equal(X.childEnvironment(standard,{INTEGRATION_OAUTH_HARNESS:'yes'},()=>({INTEGRATION_OAUTH_HARNESS:'no'})).INTEGRATION_OAUTH_HARNESS,'no');
});
test('adapters use distinct configs and reports; file patterns match exact filenames',()=>{
 const groups=X.groupsFor(H.select(P.cases,'acc'));
 const a=X.argvFor(groups.find(g=>g.level==='system'&&g.runner==='jest'),'reports','jest',H.sourcePattern);
 const b=X.argvFor(groups.find(g=>g.level==='system'&&g.runner==='playwright'),'reports','browser',H.sourcePattern);
 assert.ok(a.argv.includes('config/jest/jest.system.config.ts'));
 assert.ok(b.argv.includes('config/playwright/playwright.config.ts'));
 assert.notEqual(a.report,b.report);
 const fileRegex=new RegExp(b.argv.find(x=>x.includes('acc003')&&x.endsWith('$')));
 assert.ok(fileRegex.test('tests/system/acc/acc003.spec.ts'));
 assert.ok(!fileRegex.test('tests/system/acc/acc003XspecXts'));
 const security={file:'tests/security-browser/att/att002.spec.ts',sourceCaseId:'SEC-ATT002-01'};
 assert.equal(H.matchingRows(security,[{file:'att/att002.spec.ts',title:'SEC-ATT002-01: test'}]).length,1);
});

test('all 139 automation cases are integrated and preserve level/config mapping',()=>{
 const expected={acc:16,qst:9,exm:10,ses:14,reg:10,rom:9,att:18,mon:11,res:12,'nfr-sec':18,'nfr-perf':12};
 for(const [m,n] of Object.entries(expected))assert.equal(H.select(P.cases,m).length,n);
 assert.equal(P.cases.filter(c=>c.implementation==='runner').length,139);
 assert.ok(P.cases.every(X.supported));
 assert.ok(!H.select(P.cases,'all',{suite:'regression'}).some(c=>c.id==='AT-PERF002-04'));
 const groups=X.groupsFor(H.select(P.cases,'all'));
 assert.equal(groups.flatMap(g=>g.cases).length,139);
 assert.equal(groups.filter(g=>g.runner==='performance').length,12);
 assert.ok(groups.filter(g=>g.runner==='performance').every(g=>g.cases.length===1));
});
test('all conditional cases remain gated by default; no performance or cloud side effects',()=>{
 const gated=P.cases.filter(c=>X.profile(c)!=='standard');
 assert.ok(gated.length>20);
 assert.ok(gated.every(c=>X.caseBlockers(c,{}).length>0));
 const g=X.groupsFor(H.select(P.cases,'qst')).find(x=>x.profile==='standard');
 const env=X.childEnvironment(g,{SYSTEM_AI_INTEGRATION:'yes',EXM_STORAGE_INTEGRATION:'yes',SECURITY_HTTPS_SCAN:'yes',PERF_ALLOW_LOAD:'YES'},v=>({...v}));
 assert.equal(env.SYSTEM_AI_INTEGRATION,'no');
 assert.equal(env.EXM_STORAGE_INTEGRATION,'no');
 assert.equal(env.SECURITY_HTTPS_SCAN,'no');
 assert.equal(env.PERF_ALLOW_LOAD,'no');
 const focus=X.groupsFor(H.select(P.cases,'mon')).find(x=>x.profile==='headed-focus');
 assert.ok(X.argvFor(focus,'reports','focus',H.sourcePattern).argv.includes('--headed'));
});
test('explicit performance permission never selects a batch',()=>{
 const c=H.select(P.cases,'nfr-perf')[0];
 assert.equal(X.caseBlockers(c,{PERF_ALLOW_LOAD:'YES'},{allowLoad:true,single:false,backendEnv:{PROJECT_STAGE:'test'}}).length,1);
 assert.deepEqual(X.caseBlockers(c,{PERF_ALLOW_LOAD:'YES'},{allowLoad:true,single:true,backendEnv:{PROJECT_STAGE:'test'}}),[]);
 const g=X.groupsFor([c])[0];
 assert.deepEqual(X.argvFor(g,'reports','perf',H.sourcePattern).argv,['scripts/performance/run.cjs','--case',c.sourceCaseId]);
});

test('dashboard and CSV expose results by module without unsafe evidence links or spreadsheet formulas',()=>{
 const row={id:'AT-ACC001-01',sourceCaseId:'UT-ACC001-07',module:'acc',level:'unit',status:'ERROR',reason:'=2+2',evidence:'../../secret'};
 const summary={module:'all',runId:'2026-12-10T00-00-00-000Z-123',suite:'full',status:'FAILED',counts:{ERROR:1},cases:[row]};
 const report=H.html(summary,[{runId:'prior-run',suite:'smoke',status:'PASSED',counts:{PASSED:1}}]);
 assert.ok(report.includes('Module overview'));assert.ok(report.includes('prior-run'));assert.ok(!report.includes('href="../../secret"'));
 assert.ok(H.csv(summary).includes("=\"")===false);
 assert.ok(H.csv(summary).includes("\"'=2+2\""));
 assert.ok(H.csv(summary).includes('Cần rà soát'));
});

test('performance and real-face profiles retain source permissions',()=>{
 const performance=H.select(P.cases,'nfr-perf')[0];
 assert.ok(X.caseBlockers(performance,{PERF_ALLOW_LOAD:'YES'},{allowLoad:true,single:true,backendEnv:{PROJECT_STAGE:'production'}}).some(x=>x.includes('PROJECT_STAGE=test')));
 const g=X.groupsFor(H.select(P.cases,'att')).find(x=>x.profile==='real-face');
 const e=X.childEnvironment(g,{},v=>({...v}));
 assert.equal(e.ATT_REAL_FACE_INTEGRATION,'yes');
 assert.equal(e.INTEGRATION_ALLOW_FACE_FIXTURES,'yes');
 const standard=X.groupsFor(H.select(P.cases,'att')).find(x=>x.profile==='standard');
 assert.equal(X.childEnvironment(standard,{ATT_REAL_FACE_INTEGRATION:'yes'},v=>({...v})).ATT_REAL_FACE_INTEGRATION,'no');
});
