import { api, answerKey, denied, draftKey, ok, useFixture } from './ses.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { openSse } from './ses.sse';

describe('SES004 - Integration: Trạng thái và thu bài',()=>{
  const fixture=useFixture();
  it('IT-SES004-02: Tạm dừng và tiếp tục cập nhật thời gian và SSE',async()=>{
    const f=fixture();const set=await f.set(1);const s=await f.session(set.examSetId,'PAUSE',{status:'IN_PROGRESS'});
    const start=new Date(Date.now()-600000);
    const a=await f.attempt(s.examSessionId,0,set.exams[0].examId,{startTime:start,lastResumedAt:start,consumedTime:0});
    const b=await f.attempt(s.examSessionId,1,set.exams[0].examId,{startTime:start,lastResumedAt:start,consumedTime:300,status:'DISCONNECTED'});
    const c=await f.attempt(s.examSessionId,2,set.exams[0].examId,{status:'COMPLETED',endTime:new Date()});
    const stream=await openSse(api+'/'+s.examSessionId+'/events',await f.token(SEED_ACCOUNTS.TEACHER_1));
    const find=(id:string)=>f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:id}});
    const session=()=>f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}});
    try{
      const before=Date.now();
      ok(await (await f.http('patch',api+'/'+s.examSessionId+'/pause-state')).req.send({isPaused:true}));
      const after=Date.now();
      const pa=await find(a.examAttemptId),pb=await find(b.examAttemptId);
      expect(pa.status).toBe('PAUSE');expect(pb.status).toBe('PAUSE');
      for(const [row,base] of [[pa,0],[pb,300]] as const){
        expect(row.consumedTime).toBeGreaterThanOrEqual(base+Math.floor((before-start.getTime())/1000)-2);
        expect(row.consumedTime).toBeLessThanOrEqual(base+Math.floor((after-start.getTime())/1000)+2);
      }
      expect(await find(c.examAttemptId)).toEqual(c);expect((await session()).status).toBe('PAUSE');
      expect(await stream.wait('ATTEMPT_PAUSED')).toMatchObject({examSessionId:s.examSessionId,data:{status:'PAUSE',updatedAttempts:expect.arrayContaining([{studentId:a.studentId,consumedTime:pa.consumedTime},{studentId:b.studentId,consumedTime:pb.consumedTime}])}});
      const resumeBefore=Date.now();
      ok(await (await f.http('patch',api+'/'+s.examSessionId+'/pause-state')).req.send({isPaused:'false'}));
      const resumeAfter=Date.now();
      for(const paused of [pa,pb]){
        const resumed=await find(paused.examAttemptId);
        expect(resumed).toMatchObject({status:'IN_PROGRESS',consumedTime:paused.consumedTime});
        expect(resumed.lastResumedAt!.getTime()).toBeGreaterThanOrEqual(resumeBefore-2000);
        expect(resumed.lastResumedAt!.getTime()).toBeLessThanOrEqual(resumeAfter+2000);
      }
      expect(await find(c.examAttemptId)).toEqual(c);expect((await session()).status).toBe('IN_PROGRESS');
      expect(await stream.wait('ATTEMPT_RESUMED')).toMatchObject({examSessionId:s.examSessionId,data:{status:'IN_PROGRESS'}});
    }finally{await stream.close();}
  },60000);
  it('IT-SES004-03: Đóng ca thu đủ ba bài, lưu điểm, xóa nháp và kết thúc SSE',async()=>{
    const f=fixture();const set=await f.set(1);const e=set.exams[0];const s=await f.session(set.examSetId,'CLOSE',{status:'IN_PROGRESS'});
    const attempts=[];const keys=[];
    for(let i=0;i<3;i++){await f.register(s.examSessionId,i);attempts.push(await f.attempt(s.examSessionId,i,e.examId));keys.push(await f.draft(s.examSessionId,i,e.questionId));}
    const stream=await openSse(api+'/'+s.examSessionId+'/events',await f.token(SEED_ACCOUNTS.TEACHER_1));
    try{
      const res=await (await f.http('post',api+'/'+s.examSessionId+'/close')).req;ok(res);expect(res.body.message).toBe('Đóng ca thi thành công');
      expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}})).status).toBe('FINISHED');
      for(const a of attempts){expect((await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).status).toBe('COMPLETED');expect((await f.db.result.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).scoreDetail).toMatchObject({totalScore:2});}
      for(const key of keys)expect(await f.redis.exists(key)).toBe(0);
      expect(await stream.wait('SESSION_STATUS_CHANGED')).toMatchObject({examSessionId:s.examSessionId,data:{status:'FINISHED'}});
      await stream.waitEnd();
    }finally{await stream.close();}
  },60000);
  it('IT-SES004-04: Thu bài thất bại một phần và thử đóng lại',async()=>{
    const f=fixture();const set=await f.set(2);const [good,bad]=set.exams;const s=await f.session(set.examSetId,'RETRY',{status:'IN_PROGRESS'});
    const attempts=[];
    for(let i=0;i<4;i++){const e=i<2?good:bad;await f.register(s.examSessionId,i);attempts.push(await f.attempt(s.examSessionId,i,e.examId));await f.draft(s.examSessionId,i,e.questionId);}
    const saved=await f.db.questionAnswer.findUniqueOrThrow({where:{questionId:bad.questionId}});
    await f.db.questionAnswer.delete({where:{questionId:bad.questionId}});await f.redis.del(answerKey(bad.examId));
    const route=api+'/'+s.examSessionId+'/close';
    try{
      const res=await (await f.http('post',route)).req;denied(res);expect(res.body.message).toContain('Không thể đóng ca thi: 2 thí sinh chưa được xử lý');
      expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}})).status).toBe('IN_PROGRESS');
      const rows=await f.db.examAttempt.findMany({where:{examSessionId:s.examSessionId},include:{result:true}});
      expect(rows.filter(x=>x.status==='COMPLETED').map(x=>x.examAttemptId).sort()).toEqual(attempts.slice(0,2).map(x=>x.examAttemptId).sort());
      const first=rows.filter(x=>x.status==='COMPLETED');
      await f.db.questionAnswer.create({data:saved});
      ok(await (await f.http('post',route)).req);
      expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}})).status).toBe('FINISHED');
      const final=await f.db.examAttempt.findMany({where:{examSessionId:s.examSessionId},include:{result:true}});
      expect(final).toHaveLength(4);
      for(const x of final){expect(x.status).toBe('COMPLETED');expect(x.result?.scoreDetail).toMatchObject({totalScore:2});}
      for(const x of first)expect(final.find(y=>y.examAttemptId===x.examAttemptId)).toEqual(x);
    }finally{
      if(!await f.db.questionAnswer.findUnique({where:{questionId:bad.questionId}}))await f.db.questionAnswer.create({data:saved});
    }
  },60000);
  it('IT-SES004-05: Từ chối chuyển trạng thái trái luồng',async()=>{
    const f=fixture();const set=await f.set(1);
    const a=await f.session(set.examSetId,'END',{status:'FINISHED'}),b=await f.session(set.examSetId,'ACTIVE',{status:'IN_PROGRESS'});
    for(let i=0;i<2;i++)await f.attempt(b.examSessionId,i,set.exams[0].examId);
    const old=await f.db.examAttempt.findMany({where:{examSessionId:b.examSessionId},orderBy:{examAttemptId:'asc'},include:{result:true}});
    for(const [s,status] of [[a,'IN_PROGRESS'],[b,'FINISHED']] as const){denied(await (await f.http('patch',api+'/'+s.examSessionId+'/status')).req.send({status}));expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:s.examSessionId}})).status).toBe(s.status);}
    expect(await f.db.examAttempt.findMany({where:{examSessionId:b.examSessionId},orderBy:{examAttemptId:'asc'},include:{result:true}})).toEqual(old);
  });
  it('IT-SES004-06: Pause/resume đồng bộ lưu nháp, nộp bài và SSE',async()=>{
    const f=fixture();const set=await f.set(1);const e=set.exams[0];const s=await f.session(set.examSetId,'SYNC',{status:'IN_PROGRESS'});
    await f.register(s.examSessionId,0);const a=await f.attempt(s.examSessionId,0,e.examId,{startTime:new Date(Date.now()-600000),lastResumedAt:new Date(Date.now()-600000)});
    const key=await f.draft(s.examSessionId,0,e.questionId);
    const stream=await openSse(api+'/'+s.examSessionId+'/events',await f.token(SEED_ACCOUNTS.TEACHER_1));
    const route=api+'/'+s.examSessionId+'/pause-state';const student=SEED_ACCOUNTS.STUDENT_1;
    try{
      ok(await (await f.http('patch',route,SEED_ACCOUNTS.TEACHER_1)).req.send({isPaused:true}));
      await stream.wait('ATTEMPT_PAUSED');
      const old=await f.redis.hgetall(key);const paused=await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId},include:{result:true}});
      expect(paused.status).toBe('PAUSE');
      const changes=[{questionId:e.questionId,answer:'B'}];
      denied(await (await f.http('post','/exam-attempts/draft',student)).req.send({examSessionId:s.examSessionId,changes}));
      denied(await (await f.http('post','/exam-attempts/'+s.examSessionId+'/submit',student)).req.send({answers:changes}));
      expect(await f.redis.hgetall(key)).toEqual(old);
      expect(await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId},include:{result:true}})).toEqual(paused);
      ok(await (await f.http('patch',route,SEED_ACCOUNTS.TEACHER_1)).req.send({isPaused:false}));
      await stream.wait('ATTEMPT_RESUMED');
      expect(await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).toMatchObject({status:'IN_PROGRESS',consumedTime:paused.consumedTime});
      ok(await (await f.http('post','/exam-attempts/draft',student)).req.send({examSessionId:s.examSessionId,changes}));
      expect(JSON.parse(await f.redis.hget(key,'qid:'+e.questionId))).toMatchObject({answer:'B'});
    }finally{await stream.close();}
  },60000);
});
