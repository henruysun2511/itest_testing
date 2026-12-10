'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..'), dir=path.join(root,'fixtures/integration/.local');
const dotenv=require('dotenv');
const generated=path.join(dir,'fixtures.env'), stateFile=path.join(dir,'cloud-state.json');
const localEnv=dotenv.parse(fs.readFileSync(path.join(root,'.env.test')));
const env={...localEnv,...process.env};
const be=dotenv.parse(fs.readFileSync(path.join(root,'../itest_be/.env')));
require('./run-integration.cjs').local(env);
const requireBe=createRequire(path.join(root,'../itest_be/package.json'));
const {createClient}=requireBe('@supabase/supabase-js');
const bucket=env.EXM_TEST_STORAGE_BUCKET;
if(env.INTEGRATION_ALLOW_EXTERNAL!=='yes'||!bucket||bucket!==be.SUPABASE_STORAGE_BUCKET_EXAM||be.PROJECT_STAGE!=='test')
  throw Error('Explicit dedicated test cloud bucket and Backend PROJECT_STAGE=test required');
if(!be.SUPABASE_URL||!be.SUPABASE_SERVICE_ROLE_KEY||(env.SUPABASE_URL&&env.SUPABASE_URL!==be.SUPABASE_URL)||(env.SUPABASE_SERVICE_ROLE_KEY&&env.SUPABASE_SERVICE_ROLE_KEY!==be.SUPABASE_SERVICE_ROLE_KEY))
  throw Error('Backend and test Supabase configuration must match');
const storage=createClient(be.SUPABASE_URL,be.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}).storage.from(bucket);
const settings=fs.existsSync(generated)?dotenv.parse(fs.readFileSync(generated)):{};
const saveSettings=()=>fs.writeFileSync(generated,Object.entries(settings).map(([k,v])=>k+'='+JSON.stringify(v)).join('\n')+'\n',{mode:0o600});
async function signed(key,seconds){
  const {data,error}=await storage.createSignedUrl(key,seconds);
  if(error||!data?.signedUrl)throw Error('Could not sign test object');
  return data.signedUrl;
}
async function cleanup(){
  if(!fs.existsSync(stateFile)){console.log('No tracked cloud fixture');return;}
  const state=JSON.parse(fs.readFileSync(stateFile,'utf8'));
  const legacy=typeof state.prefix==='string'&&/^itest-integration-fixtures\/[0-9a-f-]{36}\/$/.test(state.prefix)&&Array.isArray(state.keys)&&state.keys.every(k=>typeof k==='string'&&k.startsWith(state.prefix)&&['small.pdf','long.pdf'].includes(k.slice(state.prefix.length)));
  const current=state.version===2&&state.prefix==='exams/'&&Array.isArray(state.keys)&&state.keys.length<=3&&state.keys.every(k=>typeof k==='string'&&/^exams\/[0-9a-f-]{36}\.pdf$/i.test(k));
  if(state.bucket!==bucket||state.url!==be.SUPABASE_URL||(!legacy&&!current))
    throw Error('Refusing cleanup: fixture state does not match dedicated cloud configuration');
  if(state.keys.length){const {error}=await storage.remove(state.keys);if(error)throw Error('Could not remove tracked fixture objects');}
  fs.rmSync(stateFile,{force:true});
  for(const k of ['EXM_LONG_PDF_URL','EXM_EXPIRED_PDF_URL','EXM_PARSED_JSON','EXM_CLOUD_VALID_PDF_URL','EXM_PARSED_OBJECT_KEY','EXM_AI_FAULT_URL','EXM_SECURITY_DISPOSABLE_FILE_PATH'])delete settings[k];
  saveSettings();
  console.log('Removed only recorded test cloud fixture objects.');
}
async function main(){
  fs.mkdirSync(dir,{recursive:true});
  if(process.argv.includes('--cleanup'))return cleanup();
  if(fs.existsSync(stateFile))throw Error('Previous cloud fixture exists; use npm run integration:fixtures:cloud:cleanup first');
  for(const n of ['small.pdf','long.pdf'])if(!fs.existsSync(path.join(dir,n)))throw Error('Generate synthetic PDFs first: npm run integration:fixtures -- --pdf');
  const state={version:2,bucket,url:be.SUPABASE_URL,prefix:'exams/',keys:[]};
  const save=()=>fs.writeFileSync(stateFile,JSON.stringify(state,null,2),{mode:0o600});
  save();
  for(const n of ['small.pdf','long.pdf']){
    // Match the trusted exam-upload object key contract; do not relax the Gemini URL allowlist.
    const key=state.prefix+randomUUID()+'.pdf';
    state.keys.push(key);save();
    const {error}=await storage.upload(key,fs.readFileSync(path.join(dir,n)),{contentType:'application/pdf',upsert:false});
    if(error)throw Error('Test PDF upload failed; run tracked cleanup');
  }
  // A truncated synthetic PDF produces an actual parser/provider error while
  // keeping the input inside the allowlisted, dedicated test bucket.
  const faultKey=state.prefix+randomUUID()+'.pdf';
  state.keys.push(faultKey);save();
  const faultBytes=Buffer.from('%PDF-1.4\n% Controlled truncated integration fault fixture\n', 'ascii');
  const faultUpload=await storage.upload(faultKey,faultBytes,{contentType:'application/pdf',upsert:false});
  if(faultUpload.error)throw Error('Test PDF fault fixture upload failed; run tracked cleanup');
  settings.EXM_LONG_PDF_URL=await signed(state.keys[1],3600);
  settings.EXM_CLOUD_VALID_PDF_URL=await signed(state.keys[0],3600);
  settings.EXM_EXPIRED_PDF_URL=await signed(state.keys[0],1);
  settings.EXM_AI_FAULT_URL=await signed(faultKey,3600);
  await new Promise(r=>setTimeout(r,2500));
  const expired=await fetch(settings.EXM_EXPIRED_PDF_URL,{signal:AbortSignal.timeout(10000)});
  if(expired.ok)throw Error('Signed URL did not expire as expected');
  settings.EXM_TEST_STORAGE_BUCKET=bucket;
  saveSettings();
  const api=env.BACKEND_URL.replace(/\/$/,'');
  const login=await fetch(api+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:env.ADMIN_USERNAME,password:env.ADMIN_PASSWORD}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!login.ok)throw Error('Test Backend login failed');
  const loginBody=await login.json(),token=loginBody.data?.accessToken??loginBody.accessToken;
  if(!token)throw Error('Test Backend did not issue access token');
  const response=await fetch(api+'/gemini/parse-exam',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({signedUrl:settings.EXM_CLOUD_VALID_PDF_URL}),redirect:'error',signal:AbortSignal.timeout(120000)});
  if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    const reason=String(failure.message||failure.error||'').replace(/https?:\/\/\S+/g,'[redacted-url]').slice(0,240);
    throw Error('Actual Gemini parse failed HTTP '+response.status+(reason?': '+reason:'')+'; signed test URLs retained for diagnosis');
  }
  const body=await response.json();
  if(body.success!==true||!Array.isArray(body.data?.parts)||!body.data.parts.length)throw Error('Actual Gemini response has no exam parts');
  fs.writeFileSync(path.join(dir,'parsed.json'),JSON.stringify(body.data,null,2),{mode:0o600});
  settings.EXM_PARSED_JSON='fixtures/integration/.local/parsed.json';
  settings.EXM_PARSED_OBJECT_KEY=state.keys[0];
  settings.EXM_SECURITY_DISPOSABLE_FILE_PATH=state.keys[0];saveSettings();
  console.log('Prepared actual Supabase signed URLs and real Gemini parse output. No provider error response has been fabricated.');
}
main().catch(e=>{console.error('Cloud fixture preparation failed: '+e.message);process.exitCode=2;});
