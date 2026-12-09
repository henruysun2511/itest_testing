import { randomUUID } from 'node:crypto';
import { SesFixture, ok, denied, listData, answerKey, studentUsers } from '../ses/ses.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
export { ok, denied, listData, answerKey, studentUsers };
export const results='/results', grad='/result-gradings', teacher=SEED_ACCOUNTS.TEACHER_1, teacher2=SEED_ACCOUNTS.TEACHER_2;
export function useResFixture(){
  let f:SesFixture;
  beforeEach(async()=>{f=new SesFixture();f.prefix='ITRES-'+randomUUID().slice(0,8);await f.init();});
  afterEach(async()=>{await f?.cleanup();});
  return ()=>f;
}
export async function call(f:SesFixture,method:'get'|'post'|'patch',url:string,user?:string,body?:unknown){
  const {req}=await f.http(method,url,user);
  return body===undefined?await req:await req.send(body as object);
}
export const readResult=(f:SesFixture,id:string)=>f.db.result.findUniqueOrThrow({where:{resultId:id}});
export const readGrading=(f:SesFixture,id:string)=>f.db.resultGrading.findUniqueOrThrow({where:{resultGradingId:id}});
export const score=(r:{scoreDetail:unknown})=>(r.scoreDetail as {totalScore:number}).totalScore;
export async function setup(f:SesFixture,essay=false,courseId?:string){
  const set=await f.set(1,courseId), e=set.exams[0];
  const s=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS'});
  const qs:string[]=[];
  if(essay){
    await f.db.exam.update({where:{examId:e.examId},data:{hasEssay:true}});
    const q=await f.db.question.findUniqueOrThrow({where:{questionId:e.questionId}});
    for(let i=2;i<=3;i++){
      const x=await f.db.question.create({data:{groupId:q.groupId,questionNumber:i,content:'Essay '+i,questionType:'ESSAY',options:[]}});
      qs.push(x.questionId);
      await f.db.questionAnswer.create({data:{examId:e.examId,questionId:x.questionId,points:2,correctAnswer:[]}});
    }
  }
  return {s,e,qs,dispose:async()=>{if(qs.length)await f.db.question.deleteMany({where:{questionId:{in:qs}}});}};
}
export async function resultRow(f:SesFixture,sid:string,eid:string,i:number,totalScore=2,status:'NOT_GRADED'|'PUBLISHED'='NOT_GRADED',startTime=new Date()){
  await f.register(sid,i);
  const a=await f.attempt(sid,i,eid,{status:'COMPLETED',endTime:new Date(),startTime});
  const r=await f.db.result.create({data:{examAttemptId:a.examAttemptId,status,scoreDetail:{totalScore,maxScore:6,correctCount:1}}});
  return {a,r};
}
export async function assign(f:SesFixture,resultId:string,teacherId:string,role:'REVIEWER'|'FINAL_APPROVER'='REVIEWER',status:'ASSIGNED'|'GRADING'|'COMPLETED'='ASSIGNED'){
  return f.db.resultGrading.create({data:{resultId,teacherId,role,status}});
}
export const gradeBody=(id:string,qs:string[])=>({resultGradingId:id,scoreDetail:qs.map((questionId,i)=>({questionId,score:i===0?1.5:2})),totalScore:3.5,comment:'Khá'});
export async function grade(f:SesFixture,id:string,qs:string[],user:string){return ok(await call(f,'patch',grad+'/essay/grade',user,gradeBody(id,qs)));}
export async function submit(f:SesFixture,sid:string,i:number,answers:unknown[]){return call(f,'post','/exam-attempts/'+sid+'/submit',studentUsers[i],{answers});}
export async function rejectResultWrite<T>(f:SesFixture,attemptId:string,run:()=>Promise<T>){
  if(process.env.RES_DB_TRIGGER!=='yes')throw new Error('RES_DB_TRIGGER=yes required');
  const name='res_'+randomUUID().replace(/-/g,'');
  if(!/^[0-9a-f-]{36}$/i.test(attemptId))throw new Error('Invalid fixture attempt ID');
  await f.db.$executeRawUnsafe('CREATE FUNCTION "'+name+'"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.exam_attempt_id = \''+attemptId+'\' THEN RAISE EXCEPTION \'RES injected result write failure\'; END IF; RETURN NEW; END; $$');
  try{
    await f.db.$executeRawUnsafe('CREATE TRIGGER "'+name+'" BEFORE INSERT OR UPDATE ON results FOR EACH ROW EXECUTE FUNCTION "'+name+'"()');
    try{return await run();}finally{await f.db.$executeRawUnsafe('DROP TRIGGER IF EXISTS "'+name+'" ON results');}
  }finally{await f.db.$executeRawUnsafe('DROP FUNCTION IF EXISTS "'+name+'"()');}
}
export const fault=process.env.RES_DB_TRIGGER==='yes'?it:it.skip;
export async function scores(f:SesFixture,code:string,user?:string){const a=ok(await call(f,'get',grad+'/exam-sessions/'+code+'/scores',user));expect(Array.isArray(a)).toBe(true);return a as any[];}
