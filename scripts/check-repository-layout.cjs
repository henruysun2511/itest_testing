'use strict';
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const forbidden=tracked.filter(p=>p==='.env.test'||p==='itest_face_fixtures.zip'||p.startsWith('fixtures/face/')&&!p.endsWith('/.gitkeep'));
if(forbidden.length)throw Error('Private local fixture/config path tracked: '+forbidden.join(', '));
const manifests=['config/security/security-plan.json','config/automation/automation-plan.json'];
for(const p of manifests)if(!fs.existsSync(p))throw Error('Missing manifest '+p);
console.log('Repository layout: private local inputs are untracked; manifests present.');
