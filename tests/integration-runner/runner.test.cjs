'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { jobs, hardBlocked, selected, pattern, suitePaths, childEnv, cleanEnv, parseReport, local, checks } = require('../../scripts/run-integration.cjs');
const root = path.resolve(__dirname,'../..');
const report = (rows,success=true) => ({success,testResults:[{assertionResults:rows}]});
const row = (id,status='passed') => ({fullName:'suite IT-'+id,status});
test('manifest has unique cases and existing target suites',()=>{
  const ids=jobs.flatMap(j=>j.ids);
  assert.equal(ids.length,52);
  assert.equal(new Set(ids).size,52);
  assert.equal(hardBlocked.length,0);
  assert.equal(selected('harness').flatMap(j=>j.ids).length,7);
  assert.equal(selected('fault').flatMap(j=>j.ids).length,20);
  assert.equal(selected('external').flatMap(j=>j.ids).length,14);
  for(const j of jobs) {
    for(const id of j.ids) assert.match('suite IT-'+id,new RegExp(pattern(j)));
    for(const f of suitePaths(j)) assert.ok(fs.existsSync(path.join(root,f)),f);
  }
});
test('database fault selector excludes duplicate REG002 normal case ID',()=>{
  const re=new RegExp(pattern(selected('db-fault')[0]));
  assert.ok(re.test('IT-REG002-03: PostgreSQL gián đoạn'));
  assert.ok(!re.test('IT-REG002-03: Mã ca không hợp lệ'));
});
test('child environment disables unrelated gates and restores only selected flags',()=>{
  const parent={SES_DB_FAULT:'yes',SES_FACE_OK:'a',SES_FACE_OTHER:'b',SES_FACE_EMBEDDING:'c',FACE_WORKER_INTEGRATION:'yes'};
  const child=childEnv(parent,selected('load')[0]);
  assert.equal(child.SES_DB_FAULT,'no');
  assert.equal(child.FACE_WORKER_INTEGRATION,'no');
  assert.equal(child.SES_FACE_OK,'');
  assert.equal(child.ROM_LOAD_100,'yes');
  assert.equal(parent.SES_DB_FAULT,'yes');
  assert.equal(childEnv(parent,selected('ai','face-join')[0]).SES_FACE_OK,'a');
  assert.equal(cleanEnv(parent).FACE_WORKER_INTEGRATION,'no');
});
test('targeted reports ignore unrelated skipped tests and detect missing execution',()=>{
  const j=selected('load','load-room')[0];
  const unrelated=row('ACC001-01','pending');
  assert.equal(parseReport(report([row('ROM003-05'),unrelated]),j,0).status,'PASSED');
  assert.equal(parseReport(report([row('ROM003-05','pending'),unrelated]),j,0).status,'BLOCKED');
  assert.equal(parseReport(report([unrelated]),j,0).status,'BLOCKED');
  assert.equal(parseReport(report([row('ROM003-05','failed')],false),j,1).status,'FAILED');
});
test('local guard rejects production and wrong database/Redis port',()=>{
  const env={DATABASE_URL:'postgresql://test:test@localhost:5433/itest_test',BACKEND_URL:'http://localhost:3000/api/v1',REDIS_URL:'redis://localhost:6380'};
  assert.doesNotThrow(()=>local(env));
  assert.throws(()=>local({...env,DATABASE_URL:'postgresql://test:test@remote.example:5433/itest_test'}));
  assert.throws(()=>local({...env,REDIS_URL:'redis://localhost:6379'}));
  assert.throws(()=>local({...env,DIRECT_URL:'postgresql://test:test@localhost:5433/other'}));
});
test('all requires explicit permission for fault/load and external evidence',()=>{
  assert.ok(checks(selected('transaction')[0],{}, {},'all').some(x=>x.includes('INTEGRATION_ALLOW_FAULT')));
  assert.ok(checks(selected('load')[0],{}, {},'all').some(x=>x.includes('INTEGRATION_ALLOW_LOAD')));
  assert.ok(checks(selected('cloudinary')[0],{}, {},'external').some(x=>x.includes('INTEGRATION_ALLOW_EXTERNAL')));
  assert.ok(checks(selected('evidence')[0],{}, {},'evidence').some(x=>x.includes('INTEGRATION_ALLOW_EVIDENCE')));
  assert.equal(checks(selected('business')[0],{}, {},'business').length,0);
  assert.equal(childEnv({},selected('business')[0]).REG_REGISTERED_ONLY_CONFIRMED,'yes');
});

test('new real face and PDF jobs remain disabled by default and require explicit isolated prerequisites',()=>{
 const f=selected('ai','face-att-join')[0],s=selected('storage','storage-security-pdf')[0];
 assert.ok(checks(f,{}, {},'ai').some(x=>x.includes('INTEGRATION_ALLOW_FACE_FIXTURES')));
 assert.ok(checks(s,{}, {},'storage').some(x=>x.includes('INTEGRATION_ALLOW_EXTERNAL')));
 assert.equal(cleanEnv({ATT_REAL_FACE_INTEGRATION:'yes',SEC_STORAGE_INTEGRATION:'yes'}).ATT_REAL_FACE_INTEGRATION,'no');
 assert.equal(cleanEnv({SEC_STORAGE_INTEGRATION:'yes'}).SEC_STORAGE_INTEGRATION,'no');
 assert.equal(childEnv({},f).ATT_REAL_FACE_INTEGRATION,'yes');
 assert.equal(childEnv({},s).SEC_STORAGE_INTEGRATION,'yes');
});
test('long Gemini PDF fixture must match the Backend signed exam-bucket allowlist',()=>{
 const j=selected('gemini','gemini-long')[0];
 const be={SUPABASE_URL:'https://project.supabase.co',SUPABASE_STORAGE_BUCKET_EXAM:'exam-test'};
 const good={INTEGRATION_ALLOW_EXTERNAL:'yes',EXM_LONG_PDF_URL:'https://project.supabase.co/storage/v1/object/sign/exam-test/exams/123e4567-e89b-12d3-a456-426614174000.pdf?token=opaque'};
 assert.equal(checks(j,good,be,'gemini').length,0);
 const stale={...good,EXM_LONG_PDF_URL:'https://project.supabase.co/storage/v1/object/sign/exam-test/itest-integration-fixtures/123e4567-e89b-12d3-a456-426614174000/long.pdf?token=opaque'};
 assert.ok(checks(j,stale,be,'gemini').some(x=>x.includes('regenerate it with integration:fixtures:cloud')));
});
