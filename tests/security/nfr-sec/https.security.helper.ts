import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { assertLocal } from '@helpers/integration/environment.helper';

export const httpsEnabled=process.env.SECURITY_HTTPS_SCAN==='yes'?it:it.skip;
type Observation={surface:'FE'|'API';status:number;headers:Record<string,string|null>;alerts:string[]};
const names=['strict-transport-security','content-security-policy','x-content-type-options','x-frame-options','referrer-policy','x-powered-by'];
function target(value:string|undefined, surface:string){
 if(!value)throw Error('Configure SECURITY_HTTPS_'+surface+'_URL');
 const u=new URL(value);
 // Only explicitly approved loopback HTTPS reverse proxies. No external scanning.
 if(u.protocol!=='https:'||!['localhost','127.0.0.1'].includes(u.hostname)||u.username||u.password||u.search||u.hash||!u.port)
  throw Error('Expected explicit loopback HTTPS URL and port for '+surface);
 if(surface==='API'&&!u.pathname.startsWith('/api/v1/'))throw Error('Use an existing API endpoint under /api/v1/');
 if(surface==='FE'&&u.pathname!=='/auth/login')throw Error('FE target must be /auth/login');
 return u;
}
function baseline(u:URL){
 const tmp=mkdtempSync(path.join(os.tmpdir(),'itest-zap-'));
 try{
  const caPath=process.env.SECURITY_HTTPS_CA_CERT;
  if(!caPath||!existsSync(path.resolve(caPath)))throw Error('Configure SECURITY_HTTPS_CA_CERT with the local test CA');
  const caName='security-test-ca.pem';
  copyFileSync(path.resolve(caPath),path.join(tmp,caName));
  // Docker Desktop connects back to the approved host loopback reverse proxy.
  // Restrict the baseline to the target origin; no active scan.
  const proxy=new URL(u.href);proxy.hostname='host.docker.internal';
  const zapCommand='keytool -importcert -noprompt -alias itest-security-test-ca -file /zap/wrk/'+caName+
   ' -keystore /zap/wrk/zap-truststore.p12 -storetype PKCS12 -storepass changeit &&'+
   ' export JAVA_TOOL_OPTIONS="-Djavax.net.ssl.trustStore=/zap/wrk/zap-truststore.p12 -Djavax.net.ssl.trustStorePassword=changeit" &&'+
   ' zap-baseline.py "$@"';
  const result=spawnSync('docker',['run','--rm','--add-host=host.docker.internal:host-gateway',
   '-v',tmp+':/zap/wrk:rw','--entrypoint','sh','ghcr.io/zaproxy/zaproxy:stable','-c',zapCommand,'zap-baseline.py',
   '-t',proxy.href,'-m','1','-T','5','-I','-J','baseline.json'],
   {encoding:'utf8',timeout:360000,windowsHide:true,maxBuffer:2*1024*1024});
  if(result.error||![0,1,2].includes(result.status??-1)){
   const detail=result.error?.message||`Docker exited with status ${result.status}: ${String(result.stderr||'').slice(-1200)}`;
   throw Error('ZAP baseline unavailable or incomplete: '+detail);
  }
  const report=JSON.parse(readFileSync(path.join(tmp,'baseline.json'),'utf8'));
  const sites=Array.isArray(report.site)?report.site:[];
  const selected=sites.filter((s:any)=>{try{return new URL(s['@name']).origin===proxy.origin;}catch{return false;}});
  if(!selected.length)throw Error('ZAP did not report the configured target origin');
  // Retain only plugin IDs, never raw alerts, URLs, cookies or evidence snippets.
  return [...new Set<string>(selected.flatMap((s:any)=>(s.alerts??[]).map((a:any)=>String(a.pluginid))))];
 }finally{rmSync(tmp,{recursive:true,force:true});}
}
let cached:Promise<{observations:Observation[]}>|undefined;
export function collectHeaders(){
 return cached??=(async()=>{
  assertLocal();
  const fe=target(process.env.SECURITY_HTTPS_FE_URL,'FE'),api=target(process.env.SECURITY_HTTPS_API_URL,'API');
  const observations:Observation[]=[];
  for(const [surface,u] of [['FE',fe],['API',api]] as const){
   // TLS validation stays enabled; trust the dedicated test CA via NODE_EXTRA_CA_CERTS.
   const response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});
   if(surface==='FE'?response.status!==200:![200,401,403].includes(response.status))throw Error('Unexpected HTTPS target response: '+surface+' '+response.status);
   const headers=Object.fromEntries(names.map(n=>[n,response.headers.get(n)]));
   await response.body?.cancel();
   observations.push({surface,status:response.status,headers,alerts:baseline(u)});
  }
  return {observations};
 })();
}
export async function collectCookie(){
 assertLocal();
 const api=target(process.env.SECURITY_HTTPS_API_URL,'API');
  const login=new URL('/api/v1/auth/login',api);
  const response=await fetch(login,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:SEED_ACCOUNTS.STUDENT_1,password:SEED_PASSWORD}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('HTTPS login control failed');
  const cookies=response.headers.getSetCookie();
  const raw=cookies.find(c=>c.startsWith('refreshToken='));
  await response.body?.cancel();
  if(!raw)throw Error('HTTPS login did not set refreshToken cookie');
  const cookie={httpOnly:/;\s*HttpOnly(?:;|$)/i.test(raw),secure:/;\s*Secure(?:;|$)/i.test(raw),sameSite:/;\s*SameSite=(?:Strict|Lax|None)(?:;|$)/i.test(raw)};
 return cookie;
}
export function saveHeaderEvidence(caseId:string,observations:Observation[],cookie?:{httpOnly:boolean;secure:boolean;sameSite:boolean}){
 const dir=path.resolve('reports/security/nfr-sec/evidence');mkdirSync(dir,{recursive:true});
 writeFileSync(path.join(dir,caseId+'-'+Date.now()+'.json'),JSON.stringify({caseId,startedAt:new Date().toISOString(),observations:observations.map(o=>({surface:o.surface,status:o.status,headers:Object.fromEntries(names.map(n=>[n,o.headers[n]!==null])),alerts:o.alerts})),...(cookie?{cookie}:{})},null,2)+'\n');
}
