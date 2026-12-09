import { execFileSync } from 'node:child_process';
import { assertLocal } from './environment.helper';
export const dbFaultEnabled = (...flags:string[]) => flags.some(flag=>process.env[flag]==='yes');
/** Never return from finally: the callback's assertion failures must propagate. */
export async function withDatabaseFault<T>(run:()=>Promise<T>,flags=['SES_DB_FAULT'], hooks?:{disconnect:()=>Promise<void>;reconnect:()=>Promise<void>}):Promise<T>{
  assertLocal();
  if(!dbFaultEnabled(...flags))throw new Error('Explicit database fault opt-in required: '+flags.join(' or '));
  const container='itest_test_postgres';
  const inspect=JSON.parse(execFileSync('docker',['inspect',container],{encoding:'utf8'}))[0];
  if(inspect.Name!=='/'+container || !inspect.Config.Env.includes('POSTGRES_DB=itest_test') ||
     !inspect.State.Running || inspect.State.Paused ||
     !inspect.NetworkSettings.Ports['5432/tcp']?.some((p:any)=>p.HostPort==='5433'))
    throw new Error('Refusing to stop an unverified test container');
  try{
    await hooks?.disconnect();
    execFileSync('docker',['stop','-t','3',container],{stdio:'ignore',timeout:15000});
    return await run();
  }
  finally{
    execFileSync('docker',['start',container],{stdio:'ignore',timeout:15000});
    let ready=false;
    for(let i=0;i<30;i++){
      try{execFileSync('docker',['exec',container,'pg_isready','-U','postgres','-d','itest_test'],{stdio:'ignore',timeout:3000});await hooks?.reconnect();ready=true;break;}
      catch{await new Promise(r=>setTimeout(r,1000));}
    }
    if(!ready)throw new Error('PostgreSQL did not recover');
  }
}
