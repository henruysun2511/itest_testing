import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { api, answerKey, denied, draftKey, ok, useFixture } from './ses.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

describe('SES003 - Integration: Vào thi, khóa ca và cache', () => {
  const fixture=useFixture();
  const face=process.env.SES_FACE_OK && process.env.SES_FACE_OTHER && process.env.SES_FACE_EMBEDDING ? it : it.skip;
  face('IT-SES003-01: Xác thực khuôn mặt qua AI thật', async()=>{
    const f=fixture();const set=await f.set(1);const s=await f.session(set.examSetId,'FACE',{status:'IN_PROGRESS',isCameraRequired:true});
    const st=f.students[0];await f.register(s.examSessionId,0);
    const embedding=JSON.parse(readFileSync(process.env.SES_FACE_EMBEDDING!,'utf8'));
    if(!Array.isArray(embedding)||embedding.length!==128||!embedding.every(Number.isFinite))throw new Error('Expected a valid 128-value test embedding');
    const profile=await f.db.profile.findUniqueOrThrow({where:{accountId:st.accountId}});
    await f.db.profile.update({where:{accountId:st.accountId},data:{faceEmbedding:embedding}});
    try{
      const url=api+'/'+s.examSessionId+'/join';
      const bad=await (await f.http('post',url,SEED_ACCOUNTS.STUDENT_1)).req.attach('face',process.env.SES_FACE_OTHER!);
      denied(bad);expect(bad.body.message).toContain('Khuôn mặt không hợp lệ');
      const reg=()=>f.db.examRegistration.findUniqueOrThrow({where:{studentCode_examSessionId:{studentCode:st.studentCode,examSessionId:s.examSessionId}}});
      expect((await reg()).faceVerificationResult).toBe('FAILED');
      expect(await f.db.examAttempt.count({where:{examSessionId:s.examSessionId}})).toBe(0);
      const good=await (await f.http('post',url,SEED_ACCOUNTS.STUDENT_1)).req.attach('face',process.env.SES_FACE_OK!);
      ok(good);expect(good.body.message).toBe('Vào phòng thi thành công');
      expect((await reg()).faceVerificationResult).toBe('PASSED');
      const rows=await f.db.examAttempt.findMany({where:{examSessionId:s.examSessionId}});
      expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({studentId:st.studentId,status:'IN_PROGRESS',ip:expect.any(String)});
    }finally{await f.db.profile.update({where:{accountId:st.accountId},data:{faceEmbedding:profile.faceEmbedding}});}
  },60000);
  it('IT-SES003-02: Khóa, mở khóa, dữ liệu sai và mã ca không tồn tại',async()=>{
    const f=fixture();const set=await f.set(1);const s=await f.session(set.examSetId);
    const url=api+'/'+s.examSessionId;
    for(const [input,expected] of [['true',true],[false,false]] as const){
      ok(await (await f.http('patch',url+'/lock-state')).req.send({isLocked:input}));
      expect(ok(await (await f.http('get',url)).req).isLocked).toBe(expected);
      expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}})).isLocked).toBe(expected);
    }
    denied(await (await f.http('patch',url+'/lock-state')).req.send({isLocked:'yes'}));
    expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}})).isLocked).toBe(false);
    const missing=await (await f.http('patch',api+'/'+randomUUID()+'/lock-state')).req.send({isLocked:true});
    denied(missing);expect(missing.body.message).toContain('Không tìm thấy dữ liệu');
  });
  it('IT-SES003-03: Ca khóa từ chối người mới nhưng cho người đang thi lưu nháp',async()=>{
    const f=fixture();const set=await f.set(1);const e=set.exams[0];const s=await f.session(set.examSetId,'LOCK',{status:'IN_PROGRESS',isLocked:true});
    await f.register(s.examSessionId,0);await f.register(s.examSessionId,1);const a=await f.attempt(s.examSessionId,0,e.examId);
    const bad=await (await f.http('post',api+'/'+s.examSessionId+'/join',SEED_ACCOUNTS.STUDENT_2)).req;
    denied(bad);expect(await f.db.examAttempt.count({where:{examSessionId:s.examSessionId}})).toBe(1);
    ok(await (await f.http('post','/exam-attempts/'+a.examAttemptId+'/heartbeat',SEED_ACCOUNTS.STUDENT_1)).req);
    ok(await (await f.http('post','/exam-attempts/draft',SEED_ACCOUNTS.STUDENT_1)).req.send({examSessionId:s.examSessionId,changes:[{questionId:e.questionId,answer:'A'}]}));
    expect(JSON.parse(await f.redis.hget(draftKey(s.examSessionId,f.students[0].studentId),'qid:'+e.questionId))).toMatchObject({answer:'A'});
  });
  it('IT-SES003-04: TTL đáp án và chấm điểm khi cache miss',async()=>{
    const f=fixture();const set=await f.set(2);const e=set.exams[0];const body=f.body(set.examSetId,'CACHE',{duration:60});
    const s=ok(await (await f.http('post',api)).req.send(body));
    const key=answerKey(e.examId);const ttl=await f.redis.ttl(key);
    expect(Math.abs(ttl-Math.floor((Date.parse(body.date)+180*60000-Date.now())/1000))).toBeLessThanOrEqual(3);
    expect(await f.redis.get(key)).not.toBeNull();
    ok(await (await f.http('patch',api+'/'+s.examSessionId+'/status')).req.send({status:'IN_PROGRESS'}));
    await f.register(s.examSessionId,0);const a=await f.attempt(s.examSessionId,0,e.examId);
    await f.redis.del(key);expect(await f.redis.exists(key)).toBe(0);
    ok(await (await f.http('post','/exam-attempts/'+s.examSessionId+'/submit',SEED_ACCOUNTS.STUDENT_1)).req.send({answers:[{questionId:e.questionId,answer:'A'}]}));
    const result=await f.db.result.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}});
    expect(result.scoreDetail).toMatchObject({totalScore:2});
    if(await f.redis.exists(key)){const newTtl=await f.redis.ttl(key);expect(newTtl).toBeGreaterThan(0);expect(newTtl).toBeLessThanOrEqual(Math.floor((Date.parse(body.date)+180*60000-Date.now())/1000)+3);}
  });
  const fault=process.env.SES_DB_FAULT==='yes'?it:it.skip;
  fault('IT-SES003-05: Lỗi PostgreSQL khi khóa ca không làm đổi trạng thái',async()=>{
    const f=fixture();const set=await f.set(1);const s=await f.session(set.examSetId);const url=api+'/'+s.examSessionId;
    const req=(await f.http('patch',url+'/lock-state')).req.send({isLocked:true});
    const {withDatabasePaused}=await import('./ses.fault');
    await withDatabasePaused(async()=>{const res=await req;denied(res);expect(res.body.message).toEqual(expect.any(String));});
    await f.db.$disconnect();
    await f.db.$connect();
    expect(ok(await (await f.http('get',url)).req).isLocked).toBe(false);
    expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}})).isLocked).toBe(false);
  },90000);
});
