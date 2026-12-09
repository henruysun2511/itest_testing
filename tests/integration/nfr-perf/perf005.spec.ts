import { performance } from 'node:perf_hooks';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { usePerfFixture, setup, call, ok, openSse, teacher, studentUsers, sleep } from './perf.helper';
describe('PERF005 - SSE vi phạm',()=>{
 const fixture=usePerfFixture();
 it('IT-PERF005-01: Vi phạm đúng ca, đo thời gian và đóng SSE',async()=>{
  const f=fixture(),x=await setup(f),y=await setup(f),id=x.s.examSessionId;
  await f.db.examSessionTeacher.create({data:{examSessionId:y.s.examSessionId,teacherId:f.otherTeacher}});
  await f.register(id,0);const a=await f.attempt(id,0,x.e.examId,{status:'IN_PROGRESS'});
  const token=await f.token(studentUsers[0]);
  const first=await openSse('/exam-sessions/'+id+'/events',await f.token(teacher),60000);
  try{
   const second=await openSse('/exam-sessions/'+y.s.examSessionId+'/events',await f.token(SEED_ACCOUNTS.TEACHER_2),60000);
   try{
    const t0=performance.now();
    const eventPromise=first.wait('STUDENT_VIOLATION').then(event=>({event,elapsed:performance.now()-t0}));
    ok(await call(f,'post','/exam-attempts/'+a.examAttemptId+'/frauds',studentUsers[0],{fraudType:'TAB_SWITCHING'}));
    const {event,elapsed}=await eventPromise;console.info('PERF005-01 observed SSE latency ms:',elapsed);
    expect(event).toMatchObject({examSessionId:id,data:{studentId:a.studentId,violationType:'TAB_SWITCHING'}});
    expect(await f.db.fraudDetail.count({where:{examAttemptId:a.examAttemptId,fraudType:'TAB_SWITCHING'}})).toBe(1);
    await sleep(2000);expect(second.events.filter(v=>v.type==='STUDENT_VIOLATION')).toHaveLength(0);
    ok(await call(f,'post','/exam-sessions/'+id+'/close',teacher));await first.waitEnd();
   }finally{await second.close();}
  }finally{await first.close();}
 },90000);
});
