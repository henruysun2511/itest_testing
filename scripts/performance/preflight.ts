import * as dotenv from 'dotenv';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createPerformancePrisma } from '../../helpers/performance/database';

dotenv.config({path:path.resolve('.env.test')});
const {validateEnvironment}=require('../../config/performance/environment.cjs') as {validateEnvironment():{url:string;remote:boolean}};
const env=validateEnvironment();
const db=createPerformancePrisma();
const requireBe=createRequire(path.resolve('../itest_backend/package.json'));
const Redis=requireBe('ioredis');
const redis=new Redis(process.env.REDIS_URL||'redis://localhost:6380',{lazyConnect:true,connectTimeout:5000,maxRetriesPerRequest:1,enableOfflineQueue:false});
redis.on('error',()=>{/* reported by explicit connect/ping, never print credentials */});
async function run(){
  const rows=await db.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`;
  if(rows[0]?.name!=='itest_test')throw new Error('Unexpected database identity');
  console.log('PostgreSQL: connected to itest_test');
  await redis.connect();
  if(await redis.ping()!=='PONG')throw new Error('Redis test PING failed');
  console.log('Redis: PONG');
  const r=await fetch(env.url+'/exam-sessions?page=1&limit=1',{redirect:'manual',signal:AbortSignal.timeout(10000)});
  if(r.status!==401)throw new Error('Unexpected unauthenticated Backend response: HTTP '+r.status+' (expected 401)');
  console.log('Backend: unauthenticated exam-sessions returns 401');
  if(!process.env.PERF_DATA_FILE)return;
  const fixture=JSON.parse(readFileSync(process.env.PERF_DATA_FILE,'utf8'));
  if(fixture.schemaVersion!==2||!/^PERF-[a-f0-9]{12}-$/.test(fixture.prefix))throw new Error('Invalid performance manifest');
  const loginOnly=fixture.profile==='login-500';
  const staff=loginOnly?[]:fixture.staff;
  const students=fixture.students;
  if(!Array.isArray(students)||students.length!==500||!Array.isArray(staff)||staff.length!==(loginOnly?0:200))throw new Error('Incomplete performance credentials');
  const accountIds=[...students,...staff].map(x=>x.accountId);
  if(new Set(accountIds).size!==accountIds.length)throw new Error('Duplicate fixture account identity');
  const count=await db.account.count({where:{accountId:{in:accountIds},username:{startsWith:fixture.prefix},status:'ACTIVE',deletedAt:null}});
  if(count!==accountIds.length)throw new Error('Fixture account IDs do not match the dedicated database');
  if(!loginOnly){
    const sessionCount=fixture.profile==='large-100000'?100000:5000;
    const counts=await Promise.all([
      db.student.count({where:{account:{username:{startsWith:fixture.prefix}}}}),
      db.result.count({where:{examAttempt:{examSession:{examSetId:fixture.examSetId}}}}),
      db.examSession.count({where:{examSetId:fixture.examSetId,examSessionCode:{startsWith:fixture.prefix}}})
    ]);
    if(counts[0]!==100000||counts[1]!==100000||counts[2]!==sessionCount)
      throw new Error('Seeded dataset is incomplete; expected exact profile counts');
  }else if(await db.student.count({where:{account:{username:{startsWith:fixture.prefix}}}})!==500){
    throw new Error('Login fixture is incomplete');
  }
  // One preflight login, outside all measured k6 phases. Confirms test API sees the same fixture.
  const user=loginOnly?students[0]:staff[0];
  const response=await fetch(env.url+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({username:user.username,password:user.password}),redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(response.status!==200)throw new Error('Fixture login preflight failed: HTTP '+response.status);
  const payload=await response.json() as any;
  let claims:any;
  try{claims=JSON.parse(Buffer.from(payload.data.accessToken.split('.')[1],'base64url').toString('utf8'));}catch{throw new Error('Invalid access token response');}
  if(payload.success!==true||claims.sub!==user.accountId||claims.roleName!==user.role||
     (user.studentId&&claims.numberCode!==user.studentId)||!Number.isFinite(claims.exp)||claims.exp*1000<=Date.now())
    throw new Error('Backend fixture identity mismatch');
  console.log('Fixture: counts and test login identity verified outside measured load');
}
run().catch(e=>{console.error('Preflight failed:',e instanceof Error?e.message:'unknown error');process.exitCode=2;}).finally(async()=>{
  redis.disconnect();
  await db.$disconnect();
});
