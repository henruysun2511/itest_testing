'use strict';
const fs=require('node:fs'),path=require('node:path');
const securityDir=(root,moduleName='ses')=>{if(!/^[a-z-]+$/.test(moduleName))throw Error('Invalid evidence module');return path.join(root,'reports/security',moduleName,'evidence');};
function securitySnapshot(root,moduleName='ses'){try{return new Set(fs.readdirSync(securityDir(root,moduleName)));}catch{return new Set();}}
function attachSecurity(root,before,sourceId,dir,moduleName='ses'){
 const result=[];
 for(const file of securitySnapshot(root,moduleName)){
  if(before.has(file)||!file.startsWith(sourceId+'-')||!file.endsWith('.json'))continue;
  const from=path.join(securityDir(root,moduleName),file);
  try{
   const stat=fs.lstatSync(from);if(!stat.isFile()||stat.size>512*1024)continue;
   const e=JSON.parse(fs.readFileSync(from,'utf8'));if(e.caseId!==sourceId||!Array.isArray(e.checks))continue;
   const safe=e.checks.filter(c=>['ADMIN','STUDENT','TEACHER','UNASSIGNED_TEACHER','UNAUTHENTICATED'].includes(c.role)&&['GET','POST','PUT','PATCH','DELETE'].includes(c.method)&&typeof c.route==='string'&&/^\/[A-Za-z\-/:]+$/.test(c.route)&&Number.isInteger(c.status)).map(c=>({role:c.role,method:c.method,route:c.route,status:c.status,success:typeof c.success==='boolean'?c.success:null,hasData:!!c.hasData,...(typeof c.unchanged==='boolean'?{unchanged:c.unchanged}:{}),...(typeof c.count==='number'?{count:c.count}:{}),...(typeof c.eventReceived==='boolean'?{eventReceived:c.eventReceived}:{})}));
   const name='security-observations-'+(result.length+1)+'.json';
   fs.writeFileSync(path.join(dir,name),JSON.stringify({caseId:sourceId,checks:safe},null,2)+'\n',{mode:0o600});result.push(name);
  }catch{/* missing observation is not a test verdict */}
 }
 return result;
}
function localArtifacts(runDir,rows){
 const prefix=path.resolve(runDir)+path.sep;
 const out=[];
 for(const row of rows)for(const a of row.artifacts??[]){
  const full=path.resolve(a.path);
  if(full.startsWith(prefix)&&fs.existsSync(full)&&fs.lstatSync(full).isFile())out.push(path.relative(runDir,full).split(path.sep).join('/'));
 }
 return [...new Set(out)];
}
module.exports={securitySnapshot,attachSecurity,localArtifacts};
