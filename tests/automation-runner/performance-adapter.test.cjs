'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const P=require('../../helpers/automation/performance.adapter.cjs');
const {cases}=require('../../config/automation/automation-plan.json');
const performance=cases.filter(c=>c.runner==='performance');
const c=performance.find(x=>x.sourceCaseId==='PT-PERF001-02');
const observation=(data={})=>({caseId:c.sourceCaseId,assessment:'REVIEW_REQUIRED',exitCode:0,...data});
const ev=(records,freshCount=1)=>({freshCount,records});
test('all selected performance workloads are registered and have required repetitions',()=>{
 assert.equal(performance.length,12);
 assert.ok(performance.every(x=>P.registered(x.sourceCaseId)));
 assert.equal(P.expectedRuns('PT-PERF004-03'),6);
 assert.equal(P.expectedRuns('PT-PERF003-01'),2);
 assert.equal(P.registered('PT-PERF999-99'),false);
});
test('performance evidence cannot become PASSED solely from a zero exit',()=>{
 assert.equal(P.assess(c,ev([observation()]),{status:0}).status,'BLOCKED');
 assert.equal(P.assess(c,ev([]),{status:0}).status,'ERROR');
 assert.equal(P.assess(c,ev([observation()],2),{status:0}).status,'ERROR');
 assert.equal(P.assess(c,ev([observation({caseId:'PT-PERF999-99'})]),{status:0}).status,'ERROR');
 assert.equal(P.assess(c,ev([observation({exitCode:99})]),{status:99}).status,'FAILED');
 assert.equal(P.assess(c,ev([observation({integrityAssessment:'FAILURE_EVIDENCE',integrityFailureCount:1})]),{status:1}).status,'FAILED');
 assert.equal(P.assess(c,ev([observation({assessment:'BLOCKED',hasError:true})]),{status:2}).status,'BLOCKED');
 assert.equal(P.assess(c,ev([observation()]),{status:1}).status,'ERROR');
 assert.equal(P.assess(c,ev([observation()]),{status:null,error:new Error('timeout')}).status,'ERROR');
});
test('collect only fresh matching performance evidence, not previous or unrelated runs',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'itest-auto-perf-'));
 try{
  const folder=path.join(root,'reports/performance');
  const write=(name,data)=>{
   const dest=path.join(folder,name);fs.mkdirSync(dest,{recursive:true});
   fs.writeFileSync(path.join(dest,'execution.json'),JSON.stringify(data));
  };
  write('old-'+c.sourceCaseId,observation());
  const before=P.snapshot(root);
  write('new-PT-PERF999-99',observation());
  write('new-'+c.sourceCaseId,{...observation(),metricsAvailable:true,secret:'do-not-copy'});
  const result=P.evidence(root,before,c.sourceCaseId);
  assert.equal(result.freshCount,1);
  assert.equal(result.records.length,1);
  assert.equal(result.records[0].metricsAvailable,true);
  assert.ok(!JSON.stringify(result).includes('do-not-copy'));
  assert.equal(P.assess(c,result,{status:0}).status,'BLOCKED');
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test('draft UI verdict requires 20-action evidence and preserves explicit review status',()=>{
 const c=performance.find(x=>x.sourceCaseId==='PT-PERF003-04');
 const row={caseId:c.sourceCaseId,assessment:'REVIEW_REQUIRED',exitCode:2,draftUi:{actions:20,missing:0,backgroundExitCode:0}};
 assert.equal(P.assess(c,ev([row]),{status:2}).status,'BLOCKED');
 assert.equal(P.assess(c,ev([{...row,draftUi:{...row.draftUi,missing:1},exitCode:1}]),{status:1}).status,'FAILED');
 assert.equal(P.assess(c,ev([{...row,draftUi:null}]),{status:2}).status,'ERROR');
 assert.equal(P.assess(c,ev([{...row,draftUi:{...row.draftUi,backgroundExitCode:99}}]),{status:99}).status,'FAILED');
 assert.equal(P.assess(c,ev([{...row,draftUi:{...row.draftUi,backgroundExitCode:3}}]),{status:3}).status,'ERROR');
});
