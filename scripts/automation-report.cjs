'use strict';
const fs=require('node:fs'),path=require('node:path'),H=require('../helpers/automation/runner.helper.cjs');
const moduleName=process.argv[2]||'ses';
if(moduleName!=='ses')throw Error('Only SES runner is implemented');
const dir=path.resolve(__dirname,'../reports/automation',moduleName);
const summary=JSON.parse(fs.readFileSync(path.join(dir,'latest.json'),'utf8'));
fs.writeFileSync(path.join(dir,'dashboard.html'),H.html(summary),{mode:0o600});
console.log(path.join(dir,'dashboard.html'));
