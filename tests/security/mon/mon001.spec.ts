import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { useSecurityMon, setup, evidence, authorizationDenied, authorized } from './mon.security.helper';
import { listData } from '@helpers/integration/assertion.helper';
describe('MON001 - Security: Phân quyền giám sát ca thi',()=>{
 const fixture=useSecurityMon();
 it('SEC-MON001-01: Sinh viên và giảng viên ngoài ca không thể xem danh sách lượt thi',async()=>{
  const f=fixture(),log=evidence('SEC-MON001-01');
  try{
   const x=await setup(f),url='/exam-attempts/exam-sessions/'+x.s.examSessionId+'?limit=100',template='/exam-attempts/exam-sessions/:id';
   const teacher=await f.db.teacher.findFirstOrThrow({where:{account:{username:SEED_ACCOUNTS.TEACHER_2}}});
   expect(await f.db.examSessionTeacher.count({where:{examSessionId:x.s.examSessionId,teacherId:teacher.teacherId}})).toBe(0);
   const control=await f.http('get',url,SEED_ACCOUNTS.TEACHER_1);
   log.observe('TEACHER','GET',template,control);authorized(control);
   expect(listData(control).items.map((r:any)=>r.examAttemptId)).toEqual(expect.arrayContaining([x.own.examAttemptId,x.victim.examAttemptId]));
   for(const [role,user] of [['STUDENT',x.a.username],['UNASSIGNED_TEACHER',SEED_ACCOUNTS.TEACHER_2]] as const){
    const res=await f.http('get',url,user);log.observe(role,'GET',template,res);authorizationDenied(res);
    expect(JSON.stringify(res.body)).not.toContain(x.b.studentCode);
   }
  }finally{log.save();}
 },60000);
});
