import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { listData } from '@helpers/integration/assertion.helper';
import { useSecurityMon, setup, evidence, authorized } from './mon.security.helper';
describe('MON004 - Security: Bảo mật dữ liệu vi phạm',()=>{
 const fixture=useSecurityMon();
 it('SEC-MON004-01: Sinh viên không đọc được vi phạm và quyết định của người khác',async()=>{
  const f=fixture(),log=evidence('SEC-MON004-01');
  try{
   const x=await setup(f),reason=f.prefix+'-private-reason';
   const victim=await f.db.fraudDetail.create({data:{examAttemptId:x.victim.examAttemptId,fraudType:'WINDOW_BLUR'}});
   await f.db.fraudDetail.create({data:{examAttemptId:x.own.examAttemptId,fraudType:'TAB_SWITCHING'}});
   const teacherAccount=await f.db.account.findUniqueOrThrow({where:{username:SEED_ACCOUNTS.TEACHER_1}});
   const h=await f.db.examSessionHandling.create({data:{examSessionId:x.s.examSessionId,studentId:x.b.studentId,type:'WARNING',reason,createdBy:teacherAccount.accountId}});
   const profile=await f.db.profile.findUniqueOrThrow({where:{accountId:x.b.accountId}});
   const routes=[['/fraud-details?limit=100','/fraud-details'],['/fraud-details/'+victim.fraudDetailId,'/fraud-details/:id'],['/exam-session-handlings?limit=100','/exam-session-handlings']] as const;
   const controls=[['/fraud-details?examSessionId='+x.s.examSessionId,'/fraud-details',victim.fraudDetailId,'fraudDetailId'],['/exam-session-handlings?examSessionId='+x.s.examSessionId,'/exam-session-handlings',h.studentId,'studentId']] as const;
   // API DTO may expose studentCode rather than studentId for handling list.
   const fraud=await f.http('get',routes[1][0],SEED_ACCOUNTS.TEACHER_1);
   log.observe('TEACHER','GET',routes[1][1],fraud);expect(authorized(fraud)).toMatchObject({fraudDetailId:victim.fraudDetailId,studentCode:x.b.studentCode});
   const handling=await f.http('get',controls[1][0],SEED_ACCOUNTS.TEACHER_1);
   log.observe('TEACHER','GET',controls[1][1],handling);expect(listData(handling).items).toEqual(expect.arrayContaining([expect.objectContaining({studentCode:x.b.studentCode,reason})]));
   const responses=[];
   for(const [url,template] of routes){const res=await f.http('get',url,x.a.username);log.observe('STUDENT','GET',template,res);responses.push(res);}
   for(const [i,res] of responses.entries()){
    if(res.status===200){
     expect(i).not.toBe(1);
     const rows=listData(res).items;expect(rows.every((r:any)=>r.studentCode===x.a.studentCode)).toBe(true);
     const serialized=JSON.stringify(rows);
     for(const value of [x.b.studentCode,x.b.studentId,reason,profile.fullName])if(value)expect(serialized).not.toContain(value);
    }else{expect([403,404]).toContain(res.status);expect(res.body?.success).toBe(false);expect(res.body?.data??null).toBeNull();}
   }
   expect(await f.db.fraudDetail.findUniqueOrThrow({where:{fraudDetailId:victim.fraudDetailId}})).toEqual(victim);
   expect(await f.db.examSessionHandling.findUniqueOrThrow({where:{examSessionHandlingId:h.examSessionHandlingId}})).toEqual(h);
  }finally{log.save();}
 },60000);
});
