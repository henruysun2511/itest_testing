'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {parseArgs,selectProfile}=require('../../helpers/security/run-profile.cjs');
test('local is default and invalid arguments fail closed',()=>{
  assert.deepEqual(parseArgs([]),{profile:'local',preflight:false});
  assert.deepEqual(parseArgs(['--profile=extended','--preflight']),{profile:'extended',preflight:true});
  assert.throws(()=>parseArgs(['--profile=unknown']));
  assert.throws(()=>parseArgs(['--profile=local','--profile=extended']));
});
test('local omits gated suites and supplemental variants, retaining official IDs as deferred',()=>{
  const s=selectProfile('local',{});
  assert.equal(Object.keys(s.deferredCases).length,5);
  assert.equal(s.deferredSupplemental.length,4);
  const re=new RegExp(s.ignorePattern);
  for(const p of s.deferredFiles){
    assert(re.test('/tmp/repo/'+p));
    assert(re.test('F:\\repo\\'+p.replaceAll('/','\\')));
  }
  assert(!re.test('/tmp/repo/tests/security/qst/qst003.spec.ts'));
  assert(!re.test('/tmp/repo/tests/security/nfr-sec/sec008.spec.ts'));
});
test('explicit face permission keeps face case in the local profile',()=>{
  const s=selectProfile('local',{INTEGRATION_ALLOW_FACE_FIXTURES:'yes',QST_CLOUDINARY_SECURITY:'yes',SECURITY_HTTPS_SCAN:'yes',QST_SECURITY_LARGE_PAYLOAD:'yes'});
  assert.equal(Object.keys(s.deferredCases).length,4);
  assert(!s.deferredCases['SEC-MON002-01']);
  assert(s.deferredCases['SEC-QST004-01']);
});
test('extended opt-in still isolates rate limiting and requires all other gates',()=>{
  const s=selectProfile('extended',{INTEGRATION_ALLOW_FACE_FIXTURES:'yes',QST_CLOUDINARY_SECURITY:'yes',SECURITY_HTTPS_SCAN:'yes',QST_SECURITY_LARGE_PAYLOAD:'yes',SECURITY_RATE_LIMIT_INTEGRATION:'yes',AUTOMATION_RATE_LIMIT_READY:'yes'});
  assert.deepEqual(Object.keys(s.deferredCases),['SEC-SEC002-05']);
  assert.deepEqual(s.deferredSupplemental,[]);
  assert.deepEqual(selectProfile('extended',{}).deferredFiles,selectProfile('local',{}).deferredFiles);
});
