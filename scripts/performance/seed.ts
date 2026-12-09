import * as dotenv from 'dotenv';
import { randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdirSync, existsSync, writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '../../../itest_be/src/generated/prisma/client';

dotenv.config({path:path.resolve('.env.test')});
const local=['localhost','127.0.0.1','[::1]'];
const dir=path.resolve('fixtures/performance/.local');
const manifest=path.join(dir,'data.json');
const lock=path.join(dir,'seed-state.json');
const requireBe=createRequire(path.resolve('../itest_be/package.json'));
type State={prefix:string;adminId:string;examSetId?:string;courseId?:string};
const db=new PrismaClient();
function guard(){
  const url=new URL(process.env.DATABASE_URL||'');
  if(process.env.PERF_ALLOW_LOAD!=='YES'||!local.includes(url.hostname)||url.port!=='5433'||url.pathname!=='/itest_test')
    throw new Error('Requires PERF_ALLOW_LOAD=YES and dedicated local PostgreSQL port 5433/itest_test');
  if(process.env.DIRECT_URL&&new URL(process.env.DIRECT_URL).href!==url.href)throw new Error('DIRECT_URL mismatch');
}
function persist(s:State){writeFileSync(lock,JSON.stringify(s),{mode:0o600});}
async function clean(){
  if(!existsSync(lock))throw new Error('No performance seed state; refusing cleanup');
  const s=JSON.parse(readFileSync(lock,'utf8')) as State;
  if(!/^PERF-[a-f0-9]{12}-$/.test(s.prefix)||!s.adminId)throw new Error('Invalid seed state');
  // No broad deletes, no shared seed reset.
  const examSet=await db.examSet.findFirst({where:{createdBy:s.adminId,name:s.prefix+'set'}});
  if(examSet)await db.examSet.delete({where:{examSetId:examSet.examSetId}});
  if(s.courseId)await db.course.deleteMany({where:{courseId:s.courseId,name:s.prefix+'course'}});
  await db.account.deleteMany({where:{username:{startsWith:s.prefix}}});
  if(existsSync(manifest))unlinkSync(manifest);
  unlinkSync(lock);
  console.log('Performance fixture removed');
}
async function seed(){
  const large=process.argv.includes('--large');
  const sessionCount=large?100000:5000;
  if(existsSync(lock)||existsSync(manifest))throw new Error('Existing performance data; cleanup first');
  mkdirSync(dir,{recursive:true});
  const prefix='PERF-'+randomBytes(6).toString('hex')+'-';
  const adminRole=await db.role.findUniqueOrThrow({where:{roleName:'ADMIN'}});
  const studentRole=await db.role.findUniqueOrThrow({where:{roleName:'STUDENT'}});
  const department=await db.department.findFirstOrThrow();
  const password=randomBytes(18).toString('hex');
  const bcrypt=requireBe('bcrypt') as {hash(p:string,n:number):Promise<string>};
  const hash=await bcrypt.hash(password,10);
  const state:State={prefix,adminId:randomUUID()};
  persist(state);
  const staff=Array.from({length:200},(_,i)=>({accountId:i===0?state.adminId:randomUUID(),username:prefix+'admin-'+i}));
  await db.$transaction([
    db.account.createMany({data:staff.map(a=>({...a,type:'LOCAL',status:'ACTIVE',roleId:adminRole.roleId,password:hash}))}),
    db.profile.createMany({data:staff.map(a=>({accountId:a.accountId,fullName:a.username,faceEmbedding:[]}))})
  ]);
  state.courseId=randomUUID();persist(state);
  const course=await db.course.create({data:{courseId:state.courseId,name:prefix+'course',departmentId:department.departmentId}});
  state.examSetId=randomUUID();persist(state);
  const set=await db.examSet.create({data:{examSetId:state.examSetId,name:prefix+'set',courseId:course.courseId,createdBy:state.adminId}});
  const exam=await db.exam.create({data:{title:prefix+'exam',examSetId:set.examSetId,createdBy:state.adminId,status:'ACCEPTED',examCodes:['101'],objectKey:prefix+'test.pdf',hasEssay:false}});
  const sessions=Array.from({length:sessionCount},(_,i)=>({examSessionId:randomUUID(),examSessionCode:prefix+'CT2026-'+String(i).padStart(6,'0'),examSetId:set.examSetId,date:new Date('2026-06-15T02:00:00Z'),room:'PERF',duration:90,isCameraRequired:false,status:'FINISHED' as const,createdBy:state.adminId}));
  for(let i=0;i<sessions.length;i+=500)await db.examSession.createMany({data:sessions.slice(i,i+500)});
  const students:Array<{username:string,password:string}>=[];
  for(let offset=0;offset<100000;offset+=500){
    const rows=Array.from({length:500},(_,i)=>{
      const n=offset+i;
      return {accountId:randomUUID(),studentId:randomUUID(),attemptId:randomUUID(),username:prefix+'SV26'+String(n).padStart(5,'0'),studentCode:prefix+'26A'+String(n).padStart(5,'0'),sessionId:sessions[n%sessionCount].examSessionId};
    });
    await db.$transaction([
      db.account.createMany({data:rows.map(x=>({accountId:x.accountId,username:x.username,email:x.username.toLowerCase()+'@hvnh.edu.vn',type:'LOCAL',status:'ACTIVE',roleId:studentRole.roleId,password:hash}))}),
      db.profile.createMany({data:rows.map(x=>({accountId:x.accountId,fullName:x.username,faceEmbedding:[]}))}),
      db.student.createMany({data:rows.map(x=>({studentId:x.studentId,accountId:x.accountId,studentCode:x.studentCode,departmentId:department.departmentId}))}),
      db.examRegistration.createMany({data:rows.map(x=>({examSessionId:x.sessionId,studentCode:x.studentCode,fullName:x.username,candidateNumber:x.studentCode,status:'REGISTERED',isAccessGranted:true}))}),
      db.examAttempt.createMany({data:rows.map(x=>({examAttemptId:x.attemptId,studentId:x.studentId,examSessionId:x.sessionId,examId:exam.examId,examCode:'101',ip:'127.0.0.1',status:'COMPLETED',endTime:new Date()}))}),
      db.result.createMany({data:rows.map((x,i)=>({examAttemptId:x.attemptId,status:'PUBLISHED',scoreDetail:{totalScore:(offset+i)%11,maxScore:10}}))})
    ]);
    if(offset===0)students.push(...rows.map(x=>({username:x.username,password})));
    if(offset%10000===0)console.log('Created '+(offset+500)+' performance students/results');
  }
  await db.$executeRawUnsafe('ANALYZE');
  const credentials=staff.map(a=>({username:a.username,password}));
  writeFileSync(manifest,JSON.stringify({prefix,profile:large?'large':'lookup',admins:credentials.slice(0,50),staff:credentials,students,examSessionId:sessions[0].examSessionId,examSetId:set.examSetId}),{mode:0o600});
  console.log('Performance fixture ready: 100000 students/results, '+sessionCount+' sessions, 200 admins.');
}
async function main(){
  guard();
  if(process.argv[2]==='cleanup')await clean();
  else if(process.argv[2]==='seed')await seed();
  else throw new Error('Use seed or cleanup');
}
main().catch(e=>{console.error('Performance seed failed:',e instanceof Error?e.message:'unknown error');process.exitCode=1;}).finally(()=>db.$disconnect());
