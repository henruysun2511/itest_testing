'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Explicit allowlist. Never evaluate the manifest's prose as shell or environment code.
const special = {
  'AT-ACC004-03': 'oauth-harness',
  'AT-QST002-05': 'gemini-storage',
  'AT-QST003-05': 'system-storage',
  'AT-QST004-04': 'cloudinary-security',
  'AT-EXM002-03': 'integration-storage',
  'AT-EXM002-04': 'system-storage',
  'AT-EXM004-04': 'ai-fault',
  'AT-ATT001-04': 'real-face',
  'AT-MON002-03': 'queue',
  'AT-MON002-04': 'face-queue',
  'AT-MON003-05': 'headed-focus',
  'AT-SEC002-03': 'rate-limit',
  'AT-SEC003-01': 'https-zap',
  'AT-SEC004-01': 'https-zap',
  'AT-SEC004-04': 'parsed-exam-ui',
};
const flags = {
  'oauth-harness': ['INTEGRATION_OAUTH_HARNESS'],
  'gemini-storage': ['SYSTEM_AI_INTEGRATION','SYSTEM_STORAGE_INTEGRATION'],
  'system-storage': ['SYSTEM_STORAGE_INTEGRATION'],
  'cloudinary-security': ['QST_CLOUDINARY_SECURITY'],
  'integration-storage': ['EXM_STORAGE_INTEGRATION'],
  'ai-fault': ['EXM_AI_FAULT'],
  'real-face': ['ATT_REAL_FACE_INTEGRATION','INTEGRATION_ALLOW_FACE_FIXTURES'],
  'face-queue': ['INTEGRATION_ALLOW_FACE_FIXTURES'],
  'headed-focus': ['SYSTEM_REAL_FOCUS'],
  'https-zap': ['SECURITY_HTTPS_SCAN'],
  'rate-limit': ['SECURITY_RATE_LIMIT_INTEGRATION'],
};
const external = new Set(['gemini-storage','system-storage','integration-storage','cloudinary-security','ai-fault']);
const biometric = new Set(['real-face','face-queue']);
const sensitive = new Set(['rate-limit','https-zap','parsed-exam-ui']);
const fileExists = (root, name) => {
  try { return !!name && fs.statSync(path.resolve(root, name)).isFile(); } catch { return false; }
};
function localUrl(value, protocols, requirePort=false) {
  try {
    const u=new URL(value);
    return protocols.includes(u.protocol)&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&!u.username&&!u.password&&!u.hash&&!u.search&&(!requirePort||!!u.port);
  } catch { return false; }
}
function profile(c) {
  if (c.runner==='performance') return 'performance';
  return special[c.id] || (c.condition ? 'unsupported-condition' : 'standard');
}
function blockers(c, env, opts={}) {
  const p=profile(c), reasons=[], be=opts.backendEnv||{}, root=opts.root||process.cwd();
  const need=(v,msg)=>{if(!v) reasons.push(msg);};
  const flag=k=>env[k]==='yes';
  const file=k=>fileExists(root,env[k]);
  if(p==='unsupported-condition')return ['Special execution profile not integrated'];
  if(p==='standard')return [];
  if(p==='oauth-harness'){
    need(opts.allowHarness&&flag('INTEGRATION_OAUTH_HARNESS'),'OAuth requires --allow-harness and INTEGRATION_OAUTH_HARNESS=yes');
    return reasons;
  }
  if(p==='performance'){
    need(opts.allowLoad&&env.PERF_ALLOW_LOAD==='YES','Performance requires --allow-load and PERF_ALLOW_LOAD=YES');
    need(opts.single,'Run exactly one performance case using --only=AT-PERF...');
    need(be.PROJECT_STAGE==='test','Backend PROJECT_STAGE=test required for dedicated performance instrumentation');
    return reasons;
  }
  if(external.has(p)){
    need(opts.allowExternal&&flag('AUTOMATION_ALLOW_EXTERNAL'),'External test requires --allow-external and AUTOMATION_ALLOW_EXTERNAL=yes');
    need(be.PROJECT_STAGE==='test','Verify Backend .env PROJECT_STAGE=test and running service revision');
  }
  if(biometric.has(p))need(opts.allowFace&&flag('INTEGRATION_ALLOW_FACE_FIXTURES'),'Approved face fixtures require --allow-face and INTEGRATION_ALLOW_FACE_FIXTURES=yes');
  if(sensitive.has(p))need(opts.allowSecurity&&flag('AUTOMATION_ALLOW_SECURITY'),'Special security check requires --allow-security and AUTOMATION_ALLOW_SECURITY=yes');
  for(const k of flags[p]||[])if(!['ATT_REAL_FACE_INTEGRATION','SECURITY_RATE_LIMIT_INTEGRATION'].includes(k))need(flag(k),'Set '+k+'=yes explicitly');
  if(['gemini-storage','system-storage','integration-storage'].includes(p)){
    need(!!env.EXM_TEST_STORAGE_BUCKET&&env.EXM_TEST_STORAGE_BUCKET===be.SUPABASE_STORAGE_BUCKET_EXAM,'Backend must target the approved EXM_TEST_STORAGE_BUCKET');
    for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY']){
      need(!!be[k],'Backend missing '+k);
      if(p==='integration-storage')need(!!env[k]&&env[k]===be[k],'Testing and Backend must use the same dedicated '+k);
    }
  }
  if(p==='gemini-storage'){
    need(!!be.GEMINI_API_KEY,'Backend test Gemini credential required');
    need(file('SYSTEM_QST_EXAM_PDF'),'Approved five-question PDF fixture required');
  }
  if(p==='cloudinary-security'){
    for(const k of ['CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET','MAIN_FOLDER_UPLOAD_CLOUDINARY'])need(!!be[k],'Backend test Cloudinary configuration missing '+k);
    need(!!env.AUTOMATION_TEST_CLOUDINARY_FOLDER&&env.AUTOMATION_TEST_CLOUDINARY_FOLDER===be.MAIN_FOLDER_UPLOAD_CLOUDINARY,'Match AUTOMATION_TEST_CLOUDINARY_FOLDER to the dedicated Backend folder');
  }
  if(p==='ai-fault'){
    need(!!be.GEMINI_API_KEY,'Backend test Gemini credential required');
    need(!!env.EXM_AI_FAULT_URL&&env.EXM_AI_FAULT_URL===env.AUTOMATION_APPROVED_FAULT_URL,'Confirm the controlled failing PDF URL using AUTOMATION_APPROVED_FAULT_URL');
    try{const u=new URL(env.EXM_AI_FAULT_URL);need(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'Controlled fault URL must use HTTP(S) without embedded credentials');}catch{need(false,'Invalid controlled fault URL');}
  }
  if(p==='real-face'){
    const ai=env.AI_FACE_URL||'http://localhost:8000';
    need(localUrl(ai,['http:'],true)&&(()=>{try{return new URL(ai).port==='8000'}catch{return false}})(),'Real face test requires dedicated loopback AI service on port 8000');
    need(be.PROJECT_STAGE==='test','Verify Backend test environment');
    need(env.AUTOMATION_REAL_FACE_AI==='yes','Confirm real AI, not the stub, using AUTOMATION_REAL_FACE_AI=yes');
    for(const f of ['face_register.jpg','face_other.jpg','face_ok.jpg'])need(fileExists(root,'fixtures/face/'+f),'Missing approved fixture '+f);
  }
  if(p==='queue'||p==='face-queue'){
    need(be.PROJECT_STAGE==='test','Backend queue must use PROJECT_STAGE=test');
    const expected='bull:'+(be.APP_NAME||'ITEST')+':test';
    need((env.FACE_QUEUE_PREFIX||'bull:ITEST:test')===expected,'FACE_QUEUE_PREFIX must match the Backend test queue');
    need(opts.allowFace&&flag('AUTOMATION_ALLOW_QUEUE_PAUSE'),'Queue test requires --allow-face and AUTOMATION_ALLOW_QUEUE_PAUSE=yes on an isolated test queue');
    if(p==='face-queue')need(fileExists(root,env.MON_FACE_OTHER||'fixtures/face/face_other.jpg'),'Approved face JPEG fixture required');
  }
  if(p==='headed-focus'){
    need(opts.allowFocus,'Real focus requires --allow-focus with an interactive headed Chromium session');
  }
  if(p==='rate-limit'){
    need(opts.single,'Rate-limit test must run alone with --only=AT-SEC002-03');
    need(flag('AUTOMATION_RATE_LIMIT_READY'),'Confirm isolated login rate-limit counters are clear using AUTOMATION_RATE_LIMIT_READY=yes');
  }
  if(p==='https-zap'){
    need(opts.single,'Run one HTTPS/ZAP case at a time using --only');
    need(localUrl(env.SECURITY_HTTPS_FE_URL,['https:'],true)&&localUrl(env.SECURITY_HTTPS_API_URL,['https:'],true),'Configure dedicated local HTTPS FE/API proxies');
    need(file('NODE_EXTRA_CA_CERTS'),'Configure trusted local test CA in NODE_EXTRA_CA_CERTS');
  }
  if(p==='parsed-exam-ui'){
    const t=env.SECURITY_EXAM_DETAIL_PATH_TEMPLATE||'/admin/exam/detail/{examId}';
    need(/^\/admin\/[a-zA-Z0-9/_-]+\{examId\}[a-zA-Z0-9/_-]*$/.test(t),'Configure the actual local /admin/ parsed-exam detail route template with {examId}');
  }
  return reasons;
}
function childEnv(group, env, cleanEnv) {
  const child=cleanEnv(env);
  // Explicit values keep dotenv from accidentally activating optional paths.
  for(const k of new Set(Object.values(flags).flat()))child[k]='no';
  for(const k of ['SYSTEM_MEDIA_INTEGRATION','FACE_WORKER_INTEGRATION','PERF_ALLOW_LOAD','PERF_ALLOW_REMOTE'])child[k]='no';
  if(group.profile==='unsupported-condition')throw Error('Unapproved execution profile');
  for(const k of flags[group.profile]||[])child[k]='yes';
  if(group.profile==='performance'){
    child.PERF_ALLOW_LOAD='YES';
    // Automation uses a dedicated local performance environment. Direct performance runner supports separate approved remote setups.
    child.PERF_ALLOW_REMOTE='NO';
  }
  return child;
}
function reviewReason(c) {
  if(c.id==='AT-EXM004-04')return 'Source fault scenario ran; full AI-fault workbook coverage requires review';
  if(c.id==='AT-MON004-03')return 'Source test explicitly covers the API portion; confirm complete workbook evidence before marking this automation case passed';
  return '';
}
module.exports={profile,blockers,childEnv,reviewReason};
