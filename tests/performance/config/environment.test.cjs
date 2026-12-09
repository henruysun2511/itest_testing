const test=require('node:test');
const assert=require('node:assert/strict');
const {validateDatabase,validateEnvironment}=require('../../../config/performance/environment.cjs');
const env={PERF_ALLOW_LOAD:'YES',DATABASE_URL:'postgresql://test:test@localhost:5433/itest_test',BACKEND_URL:'http://localhost:3000/api/v1',REDIS_URL:'redis://localhost:6380'};
test('accept dedicated local environment',()=>assert.deepEqual(validateEnvironment(env),{url:env.BACKEND_URL,remote:false}));
test('reject production DB, absent opt-in and mismatched DIRECT_URL',()=>{
  for(const patch of [{DATABASE_URL:'postgresql://test:test@localhost:5433/production'},{PERF_ALLOW_LOAD:'NO'},{DIRECT_URL:'postgresql://test:test@localhost:5433/other'}])
    assert.throws(()=>validateDatabase({...env,...patch}));
});
test('reject remote without allowlist and public target even with allowlist',()=>{
  assert.throws(()=>validateEnvironment({...env,PERF_API_URL:'http://10.0.0.5:3000/api/v1'}));
  const publicUrl='https://example.com/api/v1';
  assert.throws(()=>validateEnvironment({...env,PERF_API_URL:publicUrl,PERF_ALLOW_REMOTE:'YES',PERF_ALLOWED_API_URL:publicUrl}));
});
test('accept explicit private remote test target and reject mismatch',()=>{
  const url='http://10.0.0.5:3000/api/v1';
  assert.deepEqual(validateEnvironment({...env,PERF_API_URL:url,PERF_ALLOW_REMOTE:'YES',PERF_ALLOWED_API_URL:url}),{url,remote:true});
  assert.throws(()=>validateEnvironment({...env,PERF_API_URL:url,PERF_ALLOW_REMOTE:'YES',PERF_ALLOWED_API_URL:'http://10.0.0.6:3000/api/v1'}));
});
test('reject wrong Redis port and credentials in API URL',()=>{
  assert.throws(()=>validateEnvironment({...env,REDIS_URL:'redis://localhost:6379'}));
  assert.throws(()=>validateEnvironment({...env,PERF_API_URL:'http://a:b@localhost:3000/api/v1'}));
});
