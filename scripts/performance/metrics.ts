import * as dotenv from 'dotenv';
import { appendFileSync,existsSync,mkdirSync,writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createPerformancePrisma } from '../../helpers/performance/database';

dotenv.config({path:path.resolve('.env.test')});
const {validateEnvironment}=require('../../config/performance/environment.cjs') as {validateEnvironment():{url:string;remote:boolean}};
const env=validateEnvironment();
const db=createPerformancePrisma();
const output=path.resolve(process.env.PERF_METRICS_FILE||'reports/performance/external/resource-metrics.jsonl');
const stop=process.env.PERF_METRICS_STOP_FILE;
const interval=5000;
const duration=Number(process.env.PERF_METRICS_DURATION_SECONDS||2700);
const container=process.env.PERF_BE_CONTAINER;
const pid=Number(process.env.PERF_BE_PID||0);
const pgContainer=process.env.PERF_PG_CONTAINER;
const external=process.env.PERF_METRICS_EXTERNAL==='YES';
if(!Number.isFinite(duration)||duration<5||duration>10800)throw new Error('Metrics duration must be 5–10800 seconds');
if(container&&pid)throw new Error('Choose PERF_BE_CONTAINER or PERF_BE_PID, not both');
if(process.env.PERF_BE_PID&&(!Number.isInteger(pid)||pid<=0))throw new Error('Invalid Backend PID');
if(env.remote&&(container||pid||pgContainer))throw new Error('Collect remote Backend resources on test server, not from local process IDs');
for(const name of [container,pgContainer])if(name&&!/^[A-Za-z0-9][A-Za-z0-9_.-]+$/.test(name))throw new Error('Invalid container identifier');
if(existsSync(output))throw new Error('Metrics file already exists; choose a new run-specific path');
mkdirSync(path.dirname(output),{recursive:true});
const started=new Date();
type Proc={cpuSeconds:number;rssBytes:number;name:string};
let previous:{time:number;cpu:number}|undefined;
let previousHostCpu:{total:number;idle:number}|undefined;
let samples=0,backendSamples=0,pgSamples=0;
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
function command(program:string,args:string[],maxBuffer=1024*1024){
  const r=spawnSync(program,args,{encoding:'utf8',windowsHide:true,timeout:15000,maxBuffer});
  if(r.error||r.status!==0)throw new Error(program+' failed or timed out');
  return r.stdout.trim();
}
function nodeProcess():Proc{
  if(process.platform==='win32'){
    const raw=command('powershell.exe',['-NoProfile','-NonInteractive','-Command',
      '$p=Get-Process -Id '+pid+' -ErrorAction Stop; [pscustomobject]@{cpuSeconds=$p.CPU;rssBytes=$p.WorkingSet64;name=$p.ProcessName}|ConvertTo-Json -Compress']);
    return JSON.parse(raw) as Proc;
  }
  const raw=command('ps',['-p',String(pid),'-o','cputimes=,rss=,comm=']).split(/\s+/);
  return {cpuSeconds:Number(raw[0]),rssBytes:Number(raw[1])*1024,name:raw[2]||''};
}
function backend(){
  if(env.remote||external)return {status:'EXTERNAL_REQUIRED'};
  if(container){
    const raw=JSON.parse(command('docker',['stats','--no-stream','--format','{{json .}}',container]));
    const cpu=Number(String(raw.CPUPerc).replace('%',''));
    if(!Number.isFinite(cpu)||!raw.MemUsage)throw new Error('Invalid Docker stats response');
    return {status:'COLLECTED',source:'docker',container,cpuPercentOfCore:cpu,memoryUsage:raw.MemUsage,memoryPercent:raw.MemPerc};
  }
  if(pid){
    const p=nodeProcess(),now=Date.now();
    if(!/^(node|nodejs)(\.exe)?$/i.test(p.name)||!Number.isFinite(p.cpuSeconds)||!Number.isFinite(p.rssBytes))throw new Error('PERF_BE_PID must identify the actual Node.js Backend process');
    const last=previous;previous={time:now,cpu:p.cpuSeconds};
    const cpu=last&&now>last.time&&p.cpuSeconds>=last.cpu?100*(p.cpuSeconds-last.cpu)/((now-last.time)/1000):null;
    return {status:'COLLECTED',source:'process',pid,cpuPercentOfCore:cpu,rssBytes:p.rssBytes};
  }
  return {status:'NOT_CONFIGURED'};
}
function hostCpu(){
  const current=os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((n,v)=>n+v,0)}),{idle:0,total:0});
  const last=previousHostCpu;previousHostCpu=current;
  return last&&current.total>last.total?100*(1-(current.idle-last.idle)/(current.total-last.total)):null;
}
function write(value:unknown){appendFileSync(output,JSON.stringify(value,(_,v)=>typeof v==='bigint'?Number(v):v)+'\n',{mode:0o600});}
function collectSlowLog(){
  if(!pgContainer||env.remote)return {status:'NOT_COLLECTED'};
  try{
    const r=spawnSync('docker',['logs','--since',started.toISOString(),pgContainer],{encoding:'utf8',windowsHide:true,timeout:60000,maxBuffer:32*1024*1024});
    if(r.error||r.status!==0)return {status:'COLLECTION_FAILED'};
    const lines=((r.stdout||'')+'\n'+(r.stderr||'')).split(/\r?\n/).filter(l=>/\bduration:\s*[\d.]+\s*ms/i.test(l));
    const dest=path.join(path.dirname(output),'postgres-slow-queries.log');
    writeFileSync(dest,lines.join('\n')+'\n',{mode:0o600});
    return {status:'COLLECTED',lines:lines.length,file:path.basename(dest),note:'Only logged duration lines, not necessarily all query text or parameters'};
  }catch{return {status:'COLLECTION_FAILED'};}
}
async function run(){
  write({type:'metadata',startedAt:started.toISOString(),sampleIntervalMs:interval,collectorHost:os.hostname(),cpuCount:os.cpus().length,
    backendApi:env.url,backendRemote:env.remote,backendSource:external||env.remote?'external':container?'docker':pid?'pid':'none',
    cpuUnit:'Percent of one logical core, not normalized to entire machine',warning:'Contains test-only diagnostics; do not publish raw logs or credentials'});
  const setting=await db.$queryRaw<Array<{log_min_duration_statement:string}>>`SHOW log_min_duration_statement`.catch(()=>[]);
  write({type:'postgres-settings',at:new Date().toISOString(),logMinDuration:setting[0]?.log_min_duration_statement??null});
  const deadline=Date.now()+duration*1000;
  while(Date.now()<deadline&&!(stop&&existsSync(stop))){
    const at=new Date().toISOString();
    let be:Record<string,unknown>,postgres:Record<string,unknown>;
    try{be=backend();if(be.status==='COLLECTED'&&typeof be.cpuPercentOfCore==='number')backendSamples++;}catch(e){be={status:'ERROR',error:e instanceof Error?e.message:'unknown'};}
    try{
      const rows=await db.$queryRaw<Array<{state:string,count:bigint}>>`SELECT COALESCE(state,'unknown') AS state, COUNT(*) AS count FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() GROUP BY state`;
      postgres={status:'COLLECTED',connections:rows.reduce((n,r)=>n+Number(r.count),0),states:rows};pgSamples++;
    }catch{postgres={status:'ERROR'};}
    write({type:'sample',at,epochMs:Date.parse(at),backend:be,postgres,
      collectorHost:{cpuPercentWholeHost:hostCpu(),loadAverage:os.loadavg(),freeMemoryBytes:os.freemem(),totalMemoryBytes:os.totalmem()}});
    samples++;
    await sleep(interval);
  }
  const slow=collectSlowLog();
  write({type:'summary',finishedAt:new Date().toISOString(),samples,backendSamples,pgSamples,slowQueryLog:slow,
    assessment:'REVIEW_REQUIRED',reason:'Align samples with k6 scenario-start gauge and phase windows; verify test-server topology and resource thresholds'});
}
run().catch(e=>{write({type:'error',message:e instanceof Error?e.message:'unknown error'});process.exitCode=1;}).finally(()=>db.$disconnect());
