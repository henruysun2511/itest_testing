const path=require('node:path');
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
require('dotenv').config({path:path.resolve('.env.test')});
const {validateEnvironment}=require('../../config/performance/environment.cjs');
try{
  const env=validateEnvironment();
  const k6=spawnSync('k6',['version'],{encoding:'utf8',windowsHide:true});
  if(k6.status!==0)throw new Error('Install Grafana k6 CLI and add it to PATH');
  console.log('Validated target:',env.url);
  console.log(k6.stdout.trim());
  if(!fs.existsSync(path.resolve('../itest_be/src/generated/prisma/client.ts')))console.warn('Verify generated Prisma client in ../itest_be');
  if(env.remote)console.warn('Collect Node.js and Docker metrics on test server separately; synchronize clocks.');
  else if(!process.env.PERF_BE_CONTAINER&&!process.env.PERF_BE_PID)console.warn('Configure PERF_BE_CONTAINER or PERF_BE_PID for Backend CPU/RAM evidence.');
  console.log('Configuration check only; not a network or runtime test.');
}catch(e){console.error(e.message);process.exitCode=2;}
