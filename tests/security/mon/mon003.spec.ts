import { isDeepStrictEqual } from 'node:util';
import { useSecurityMon, setup, snapshot, evidence, authorized } from './mon.security.helper';
describe('MON003 - Security: IDOR ghi nhận vi phạm',()=>{
 const fixture=useSecurityMon();
 it('SEC-MON003-01: Năm yêu cầu vi phạm trái quyền không thay đổi lượt nạn nhân',async()=>{
  const f=fixture(),log=evidence('SEC-MON003-01');
  try{
   const x=await setup(f),template='/exam-attempts/:id/frauds',route=(id:string)=>'/exam-attempts/'+id+'/frauds';
   const before=await snapshot(f,x.victim.examAttemptId);
   expect(before.attempt.warningCount).toBe(0);expect(before.attempt.fraudLevel).toBeNull();
   const responses=[];
   for(let i=0;i<5;i++)responses.push(await f.send('post',route(x.victim.examAttemptId),x.a.username,{fraudType:'FACE_MISMATCH'}));
   const after=await snapshot(f,x.victim.examAttemptId);
   for(const res of responses){
    log.observe('STUDENT','POST',template,res,{unchanged:isDeepStrictEqual(before,after)});
    expect([403,404]).toContain(res.status);expect(res.body?.success).toBe(false);expect(res.body?.data??null).toBeNull();
   }
   expect(after).toEqual(before);
   const positive=await f.send('post',route(x.own.examAttemptId),x.a.username,{fraudType:'FACE_MISMATCH'});
   log.observe('STUDENT','POST',template,positive);authorized(positive);
   const own=await snapshot(f,x.own.examAttemptId);
   expect(own.attempt.warningCount).toBe(1);expect(own.frauds).toEqual(expect.arrayContaining([expect.objectContaining({fraudType:'FACE_MISMATCH'})]));
  }finally{log.save();}
 },60000);
});
