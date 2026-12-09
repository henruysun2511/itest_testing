'use strict';
const fs=require('node:fs'),path=require('node:path'),H=require('../helpers/automation/runner.helper.cjs');
const moduleName=process.argv[2]||'ses';
const plan=require('../config/automation/automation-plan.json');
H.select(plan.cases,moduleName);
const dir=path.resolve(__dirname,'../reports/automation',moduleName);
const summary=JSON.parse(fs.readFileSync(path.join(dir,'latest.json'),'utf8'));
if(summary.module!==moduleName)throw Error('Report scope mismatch');
let history=[];try{history=JSON.parse(fs.readFileSync(path.join(dir,'history.json'),'utf8'));if(!Array.isArray(history))history=[];}catch{}
fs.writeFileSync(path.join(dir,'latest.csv'),H.csv(summary),{mode:0o600});
fs.writeFileSync(path.join(dir,'dashboard.html'),H.html(summary,history),{mode:0o600});
console.log(path.join(dir,'dashboard.html'));
