'use strict';
// Export shareable text reports while leaving raw local evidence intact.
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'../reports'), dest=path.join(base,'published/full');
const maxSize=5*1024*1024, allowed=new Set(['.json','.jsonl','.html','.css','.js','.txt','.md','.csv','.info','.log']);
const modules=['unit','integration','system','security'];
const issues=[],counts={copied:0,redacted:0,excluded:0},byModule={};
const patterns=[
 [/\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\b/g,'[REDACTED_JWT]'],
 [/(\bBearer\s+)[A-Za-z0-9._~+\/-]+=*/gi,'$1[REDACTED]'],
 [/([?&](?:token|apikey|api_key|access_token)=)[^&#\s"'<>\\]+/gi,'$1[REDACTED]'],
 [/((?:["']?(?:password|passwd|access_token|refresh_token|service_role_key|api_key|authorization|set-cookie|cookie)["']?)\s*[:=]\s*["'])([^"'\r\n]+)(["'])/gi,'$1[REDACTED]$3'],
 [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[REDACTED_EMAIL]'],
 [/\b[A-Za-z]:\\(?:Users|Users\\[^\\\s"']+)\\[^\r\n"'<>]*/gi,'[REDACTED_LOCAL_PATH]']
];
function walk(src,relative,module){
 for(const entry of fs.readdirSync(src,{withFileTypes:true})){
  const rel=path.posix.join(relative,entry.name), from=path.join(src,entry.name);
  if(entry.isSymbolicLink()){counts.excluded++;issues.push({file:rel,reason:'symbolic link'});continue;}
  if(entry.isDirectory()){walk(from,rel,module);continue;}
  if(!entry.isFile())continue;
  if(entry.name==='.gitkeep')continue;
  const stat=fs.statSync(from),ext=path.extname(entry.name).toLowerCase();
  if(stat.size>maxSize||!allowed.has(ext)){counts.excluded++;byModule[module].excluded++;issues.push({file:rel,reason:stat.size>maxSize?'over 5 MiB':'media, archive or unsupported format'});continue;}
  const bytes=fs.readFileSync(from);if(bytes.includes(0)){counts.excluded++;byModule[module].excluded++;issues.push({file:rel,reason:'binary content'});continue;}
  let text=new TextDecoder('utf-8',{fatal:false}).decode(bytes), changed=false;
  if(text.includes('\uFFFD')){counts.excluded++;byModule[module].excluded++;issues.push({file:rel,reason:'invalid UTF-8'});continue;}
  for(const [re,replacement] of patterns){text=text.replace(re,(...args)=>{changed=true;const match=args[0];return match.replace(re,replacement);});}
  if(ext==='.json'){try{JSON.parse(text.replace(/^\uFEFF/,''));}catch{counts.excluded++;byModule[module].excluded++;issues.push({file:rel,reason:'redaction or input produced invalid JSON'});continue;}}
  const target=path.join(dest,...rel.split('/'));fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,text);
  counts.copied++;byModule[module].copied++;if(changed){counts.redacted++;byModule[module].redacted++;}
 }
}
if(fs.existsSync(dest))throw Error('Destination already exists; preserve or remove it after review before exporting again.');
fs.mkdirSync(dest,{recursive:true});
for(const m of modules){byModule[m]={copied:0,redacted:0,excluded:0};const source=path.join(base,m);if(fs.existsSync(source))walk(source,m,m);}
const safeIssues=issues.map(x=>({...x,file:x.file.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[REDACTED_EMAIL]')}));
fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({generatedAt:new Date().toISOString(),maxFileBytes:maxSize,counts,byModule,excluded:safeIssues,note:'Shareable text snapshot; no images, video, archives, binary or files above size limit. Credentials and email patterns redacted. Linked media may be absent.'},null,2)+'\n');
console.log(JSON.stringify({counts,byModule},null,2));
