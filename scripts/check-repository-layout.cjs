'use strict';
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const forbidden=tracked.filter(p=>p==='.env.test'||p==='itest_face_fixtures.zip'||p.startsWith('fixtures/face/')&&!p.endsWith('/.gitkeep'));
if(forbidden.length)throw Error('Private local fixture/config path tracked: '+forbidden.join(', '));
const manifests=['config/security/security-plan.json','config/automation/automation-plan.json'];
for(const p of manifests)if(!fs.existsSync(p))throw Error('Missing manifest '+p);
console.log('Repository layout: private local inputs are untracked; manifests present.');

/** Audit exact identifiers/path stems before retiring a legacy module. */
if(process.argv.includes('--audit-legacy')){
  const candidates=[
    ['helpers/api/api-client.ts','ApiClient','api-client'],
    ['helpers/api/response.helper.ts','isSuccessStatus','response.helper'],
    ['helpers/auth/login.helper.ts','auth/login.helper'],
    ['helpers/auth/token.helper.ts','bearerHeader','token.helper'],
    ['helpers/browser/browser.helper.ts','waitForPageReady','browser/browser.helper'],
    ['helpers/database/prisma.helper.ts','getTestDatabaseUrl','prisma.helper'],
    ['helpers/browser/registration-excel.helper.ts','registration-excel.helper'],
    ['mocks/cloudinary.mock.ts','cloudinaryMock','cloudinary.mock'],
    ['mocks/face-verification.mock.ts','faceVerificationMock','face-verification.mock'],
    ['mocks/gemini.mock.ts','geminiMock','gemini.mock'],
    ['mocks/jwt.mock.ts','jwtMock','jwt.mock'],
    ['mocks/prisma.mock.ts','prismaMock','prisma.mock'],
    ['mocks/redis.mock.ts','redisMock','redis.mock'],
    ['mocks/supabase.mock.ts','supabaseMock','supabase.mock']
  ];
  for(const [file,...terms] of candidates){
    if(tracked.includes(file))throw Error('Retired legacy path tracked: '+file);
    let hits=[];
    try{
      hits=execFileSync('git',['grep','-l','-I','-F',...terms.flatMap(t=>['-e',t]),'--','.'],{encoding:'utf8'}).trim().split('\n');
    }catch(error){if(error.status!==1)throw error;}
    hits=hits.filter(p=>p!==file&&p!=='scripts/check-repository-layout.cjs'&&!p.startsWith('docs/plans/'));
    if(hits.length)throw Error('Reference to retired legacy module '+file+': '+hits.join(', '));
  }
  console.log('Legacy reference audit: no active references to 14 retired modules.');
}
