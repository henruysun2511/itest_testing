import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { makeRequest } from '@helpers/integration/http.helper';
import { faceQueue, fakeJpeg } from '../../integration/mon/mon.helper';
import { useSecurityMon, setup, snapshot, evidence, authorized } from './mon.security.helper';
const faceEnabled=process.env.INTEGRATION_ALLOW_FACE_FIXTURES==='yes'?it:it.skip;
describe('MON002 - Security: IDOR xác thực khuôn mặt',()=>{
 const fixture=useSecurityMon();
 faceEnabled('SEC-MON002-01: Ba yêu cầu ảnh vào lượt người khác không tạo vi phạm hay job',async()=>{
  const f=fixture(),log=evidence('SEC-MON002-01');
  try{
   const x=await setup(f,true),route='/exam-attempts/exam-sessions/verify-face';
   const file=readFileSync(process.env.MON_FACE_OTHER||'fixtures/face/face_other.jpg');
   expect(file.length).toBeGreaterThan(0);expect(file.length).toBeLessThanOrEqual(50*1024);
   const token=await f.token(x.a.username);
   const upload=(id:string,bytes:Buffer)=>makeRequest('post',route,token).field('examAttemptId',id).field('occurredAt',new Date().toISOString()).attach('face',bytes,{filename:'security.jpg',contentType:'image/jpeg'});
   const q=await faceQueue();
   try{
    expect((await q.workers()).length).toBeGreaterThan(0);
    // Pause only the isolated queue so an unexpected authorization failure cannot send biometric bytes to AI.
    // Positive control confirms valid request shape and queue routing.
    const positive=await upload(x.own.examAttemptId,fakeJpeg(30*1024));
    log.observe('STUDENT','POST',route,positive);authorized(positive);
    expect((await q.waiting()).filter((j:any)=>j.data?.examAttemptId===x.own.examAttemptId)).toHaveLength(1);
    const before=await snapshot(f,x.victim.examAttemptId),responses=[];
    for(let i=0;i<3;i++)responses.push(await upload(x.victim.examAttemptId,file));
    await new Promise(r=>setTimeout(r,10000));
    const after=await snapshot(f,x.victim.examAttemptId);
    const jobs=(await q.waiting()).filter((j:any)=>j.data?.examAttemptId===x.victim.examAttemptId);
    for(const res of responses){
     log.observe('STUDENT','POST',route,res,{unchanged:isDeepStrictEqual(before,after),count:jobs.length});
     expect([403,404]).toContain(res.status);expect(res.body?.success).toBe(false);expect(res.body?.data??null).toBeNull();
    }
    expect(jobs).toHaveLength(0);expect(after).toEqual(before);
   }finally{await q.close([x.own.examAttemptId,x.victim.examAttemptId]);}
  }finally{log.save();}
 },90000);
});
