import * as dotenv from 'dotenv';
import path from 'node:path';
import { existsSync,mkdirSync,writeFileSync,rmSync } from 'node:fs';
dotenv.config({path:path.resolve('.env.test')});
const {validateEnvironment}=require('../../config/performance/environment.cjs');
const cases=require('../../config/performance/ui-cases.cjs');
const id=process.argv[2],cfg=cases[id];
if(!cfg)throw Error('Unsupported UI performance case');
const env=validateEnvironment(),dir=path.resolve('fixtures/performance/.local'),active=path.join(dir,'active-run.json');
async function main(){
 mkdirSync(dir,{recursive:true});
 if(existsSync(path.join(dir,'seed-state.json'))||existsSync(path.join(dir,'exam-state.json')))throw Error('Clean existing performance fixture before UI run');
 const pos=process.argv.indexOf('--model'),model=pos>=0?process.argv[pos+1]:null;
 if(model&&!['A','B'].includes(model))throw Error('Use --model A or B');
 const modes=cfg.models?(model?[model]:['A','B']):['A'];
 const out=path.resolve('reports/performance',new Date().toISOString().replace(/[:.]/g,'-')+'-'+id);
 mkdirSync(out,{recursive:true});writeFileSync(active,JSON.stringify({id,pid:process.pid}),{flag:'wx',mode:0o600});
 let code=0;
 try{
  for(const m of modes)for(let repeat=1;repeat<=(cfg.repeat??1);repeat++){
   const dest=path.join(out,m+'-'+repeat);mkdirSync(dest,{recursive:true});
   try{
    const r=cfg.kind==='join'?await (await import('./join-ui')).joinUi(id,dest,env.url,m):cfg.kind==='monitor'?await (await import('./monitor-ui')).monitorUi(id,dest,env.url):cfg.kind==='lighthouse'?await (await import('./lighthouse-run')).lighthouseRun(id,dest,env.url):cfg.kind==='upload'?await (await import('./upload-run')).uploadRun(dest,env.url):cfg.kind==='import'?await (await import('./import-run')).importRun(dest,env.url):await (await import('./draft-ui')).draftUi(dest,env.url);
    writeFileSync(path.join(dest,'execution.json'),JSON.stringify({caseId:id,model:m,exitCode:r,assessment:'REVIEW_REQUIRED'},null,2));code=Math.max(code,r);
   }catch(e){writeFileSync(path.join(dest,'execution.json'),JSON.stringify({caseId:id,model:m,assessment:'BLOCKED',error:e instanceof Error?e.message:'unknown'},null,2));code=Math.max(code,2);}
   if(existsSync(path.join(dir,'exam-state.json')))throw Error('Fixture cleanup required before next run');
  }
 }finally{rmSync(active,{force:true});}
 console.log('Evidence:',out);process.exitCode=code;
}
main().catch(e=>{console.error(e.message);process.exitCode=2;});
