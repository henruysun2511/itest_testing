import { readFileSync } from 'node:fs';
import { api, denied, find, join, ok, pair, route, session, setup, sleep, stream, student, studentStream, teacher, useRomFixture } from './rom.helper';

describe('ROM001 - Integration: Vào phòng thi và SSE', () => {
  const fixture = useRomFixture();
  it('IT-ROM001-01: Vào thi lần đầu, DB và SSE', async () => {
    const f = fixture();const {s,e}=await setup(f);await f.register(s.examSessionId,0);
    const events=await stream(f,s.examSessionId);
    try{
      const res=await join(f,s.examSessionId);const data=ok(res);
      expect(res.body.message).toBe('Vào phòng thi thành công');
      expect(data).toMatchObject({examAttemptId:expect.any(String),randomExamId:e.examId,examDetail:expect.anything()});
      const rows=await f.db.examAttempt.findMany({where:{examSessionId:s.examSessionId,studentId:f.students[0].studentId}});
      expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({examAttemptId:data.examAttemptId,status:'IN_PROGRESS',ip:'10.0.0.15',examCode:'101'});
      expect(await events.wait('STUDENT_JOINED')).toMatchObject({examSessionId:s.examSessionId,data:{studentCode:f.students[0].studentCode}});
    }finally{await events.close();}
  });
  it('IT-ROM001-02: SSE chỉ nhận sự kiện đúng ca thi', async () => {
    const f = fixture();const {s,set}=await setup(f);const other=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS'});
    const events=await stream(f,s.examSessionId);
    try{
      ok(await (await f.http('patch',route(other.examSessionId)+'/pause-state')).req.send({isPaused:true}));
      // Preserve Excel expectation even though source currently rejects IN_PROGRESS -> IN_PROGRESS.
      ok(await (await f.http('patch',route(s.examSessionId)+'/status')).req.send({status:'IN_PROGRESS'}));
      const event=await events.wait('SESSION_STATUS_CHANGED');
      expect(event).toMatchObject({examSessionId:s.examSessionId,type:'SESSION_STATUS_CHANGED',data:{status:'IN_PROGRESS'},timestamp:expect.any(String)});
      await sleep(2000);expect(events.events.every(x=>x.examSessionId===s.examSessionId)).toBe(true);
    }finally{await events.close();}
  });
  it('IT-ROM001-03: Đóng ca, lưu kết quả và đóng cả hai luồng', async () => {
    const f = fixture();const {s,e}=await setup(f);const rows=await pair(f,s.examSessionId,e);
    const gv=await stream(f,s.examSessionId);
    try{const sv=await studentStream(f,s.examSessionId);try{
      const res=await (await f.http('post',route(s.examSessionId)+'/close',teacher)).req;ok(res);expect(res.body.message).toBe('Đóng ca thi thành công');
      expect((await session(f,s.examSessionId)).status).toBe('FINISHED');
      for(const {a} of rows){expect((await find(f,a.examAttemptId)).status).toBe('COMPLETED');expect(await f.db.result.count({where:{examAttemptId:a.examAttemptId}})).toBe(1);}
      expect(await gv.wait('SESSION_STATUS_CHANGED')).toMatchObject({data:{status:'FINISHED'}});
      await gv.waitEnd();await sv.waitEnd();
    }finally{await sv.close();}}finally{await gv.close();}
  }, 60000);
  const face=process.env.ROM_AI_500==='yes'&&process.env.ROM_FACE_FILE&&process.env.ROM_FACE_EMBEDDING?it:it.skip;
  face('IT-ROM001-04: AI HTTP 500 không tạo lượt hoặc SSE', async () => {
    const f = fixture();const {s}=await setup(f,1,{isCameraRequired:true});const reg=await f.register(s.examSessionId,0);
    const accountId=f.students[0].accountId;const profile=await f.db.profile.findUniqueOrThrow({where:{accountId}});
    const embedding=JSON.parse(readFileSync(process.env.ROM_FACE_EMBEDDING!,'utf8'));
    if(!Array.isArray(embedding)||embedding.length!==128||!embedding.every(Number.isFinite))throw new Error('Invalid synthetic embedding');
    await f.db.profile.update({where:{accountId},data:{faceEmbedding:embedding}});
    try{const events=await stream(f,s.examSessionId);try{
      const res=await (await f.http('post',route(s.examSessionId)+'/join',student)).req.attach('face',process.env.ROM_FACE_FILE!);
      denied(res);expect(res.body.message).toContain('Failed to verify face with AI service');
      expect(await f.db.examAttempt.count({where:{examSessionId:s.examSessionId}})).toBe(0);
      expect((await f.db.examRegistration.findUniqueOrThrow({where:{examRegistrationId:reg.examRegistrationId}})).faceVerificationResult).toBe(reg.faceVerificationResult);
      await sleep(2000);expect(events.events.filter(x=>x.type==='STUDENT_JOINED')).toHaveLength(0);
    }finally{await events.close();}}finally{await f.db.profile.update({where:{accountId},data:{faceEmbedding:profile.faceEmbedding}});}
  }, 60000);
  it('IT-ROM001-05: Multer giới hạn ảnh 5 MiB', async () => {
    const f = fixture();const {s}=await setup(f,1,{isCameraRequired:true});await f.register(s.examSessionId,0);
    const accountId=f.students[0].accountId;const profile=await f.db.profile.findUniqueOrThrow({where:{accountId}});
    // Empty embedding makes service rejection distinguishable from Multer rejection without contacting AI.
    await f.db.profile.update({where:{accountId},data:{faceEmbedding:[]}});
    try{
      const image=(n:number)=>{const b=Buffer.alloc(n);b[0]=255;b[1]=216;b[2]=255;return b;};
      const upload=async(n:number)=>(await f.http('post',route(s.examSessionId)+'/join',student)).req.attach('face',image(n),{filename:'test.jpg',contentType:'image/jpeg'});
      const big=await upload(5242881);expect(big.status).toBe(413);expect(big.body.message).toMatch(/file too large/i);
      expect(await f.db.examAttempt.count({where:{examSessionId:s.examSessionId}})).toBe(0);
      const edge=await upload(5242880);expect(edge.status).not.toBe(413);expect(edge.body.message).not.toMatch(/file too large/i);
      denied(edge);expect(await f.db.examAttempt.count({where:{examSessionId:s.examSessionId}})).toBe(0);
    }finally{await f.db.profile.update({where:{accountId},data:{faceEmbedding:profile.faceEmbedding}});}
  });
});
