import { execFileSync } from 'node:child_process';
import { assertLocal } from './ses.helper';
const container='itest_test_postgres';
export async function withDatabasePaused<T>(run:()=>Promise<T>):Promise<T>{
  assertLocal();
  if(process.env.SES_DB_FAULT!=='yes')throw new Error('Explicit SES_DB_FAULT=yes required');
  const inspect=JSON.parse(execFileSync('docker',['inspect',container],{encoding:'utf8'}))[0];
  if(inspect.Name!=='/'+container || !inspect.Config.Env.includes('POSTGRES_DB=itest_test') || !inspect.State.Running || inspect.State.Paused || !inspect.NetworkSettings.Ports['5432/tcp']?.some((p:any)=>p.HostPort==='5433'))throw new Error('Refusing to pause an unverified test container');
  execFileSync('docker',['stop','-t','3',container],{stdio:'ignore',timeout:15000});
  try{return await run();}
  finally{
    execFileSync('docker',['start',container],{stdio:'ignore',timeout:15000});
    let ready=false;
    for(let i=0;i<30;i++){
      try{execFileSync('docker',['exec',container,'pg_isready','-U','postgres','-d','itest_test'],{stdio:'ignore',timeout:3000});ready=true;break;}
      catch{await new Promise(r=>setTimeout(r,1000));}
    }
    if(!ready)throw new Error('PostgreSQL did not recover');
  }
}
