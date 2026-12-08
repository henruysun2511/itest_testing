import { SesFixture, api, ok, denied, listData, draftKey } from '../ses/ses.helper';
import { openSse } from '../ses/ses.sse';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { withStudents } from '../reg/reg.helper';
export { api, ok, denied, listData, draftKey, withStudents, openSse };
export const teacher=SEED_ACCOUNTS.TEACHER_1;
export const student=SEED_ACCOUNTS.STUDENT_1;
export const attempts='/exam-attempts';
export const sleep=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
export const route=(id:string)=>api+'/'+id;
export const listRoute=(id:string)=>attempts+'/exam-sessions/'+id;
export const find=(f:SesFixture,id:string)=>f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:id}});
export const session=(f:SesFixture,id:string)=>f.db.examSession.findUniqueOrThrow({where:{examSessionId:id}});
export const stream=async(f:SesFixture,id:string)=>openSse(route(id)+'/events',await f.token(teacher));
export const studentStream=async(f:SesFixture,id:string,index=0)=>openSse(route(id)+'/student-events/'+f.students[index].studentId,await f.token(student));
export async function waitFor(check:()=>boolean|Promise<boolean>,ms=6000){
  const end=Date.now()+ms;
  while(!await check()){if(Date.now()>=end)throw new Error('ROM condition timed out');await sleep(50);}
}
export async function join(f:SesFixture,id:string,user=student as string){
  return (await f.http('post',route(id)+'/join',user)).req.set('X-Forwarded-For','10.0.0.15').set('Content-Type','multipart/form-data; boundary=rom-empty').send('--rom-empty--\r\n');
}
export async function setup(f:SesFixture,count=1,extra:Record<string,unknown>={}){
  const set=await f.set(count);const s=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS',...extra});return {s,set,e:set.exams[0]};
}
export function selected(f:SesFixture){return {studentIds:f.students.slice(0,2).map(x=>x.studentId),studentCodes:f.students.slice(0,2).map(x=>x.studentCode)};}
export async function pair(f:SesFixture,id:string,e:{examId:string;questionId:string}){
  const rows=[];for(let i=0;i<2;i++){await f.register(id,i);const a=await f.attempt(id,i,e.examId);const key=await f.draft(id,i,e.questionId);rows.push({a,key});}return rows;
}
// Clean presence/draft keys created by HTTP join as well as fixture-created keys.
export function useRomFixture(){
  let f:SesFixture;
  beforeEach(async()=>{f=new SesFixture();f.prefix='ITROM-'+f.prefix.slice(6);await f.init();});
  afterEach(async()=>{if(!f)return;try{
    if(f.db&&f.redis){const rows=await f.db.examAttempt.findMany({where:{examSession:{examSessionCode:{startsWith:f.prefix+'-'}}}});
      const keys=rows.flatMap(a=>['exam:presence:'+a.examAttemptId,draftKey(a.examSessionId,a.studentId)]);
      if(keys.length)await f.redis.del(...keys);}
  }finally{await f.cleanup();}});
  return ()=>f;
}
