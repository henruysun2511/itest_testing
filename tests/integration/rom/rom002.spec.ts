import { randomUUID } from 'node:crypto';
import { api, attempts, denied, draftKey, find, listData, listRoute, ok, pair, route, selected, setup, sleep, stream, studentStream, teacher, useRomFixture, waitFor, withStudents } from './rom.helper';

describe('ROM002 - Integration: Điều khiển lượt thi', () => {
  const fixture = useRomFixture();
  it('IT-ROM002-01: Lọc, phân trang và đối chiếu SQL', async () => {
    const f = fixture();const {s,e}=await setup(f);const id=s.examSessionId;
    await withStudents(f,12,async students=>{
      const statuses=['IN_PROGRESS','IN_PROGRESS','IN_PROGRESS','IN_PROGRESS','IN_PROGRESS','IN_PROGRESS','PAUSE','PAUSE','DISCONNECTED','DISCONNECTED','COMPLETED','TRANSFERRED'] as const;
      for(let i=0;i<students.length;i++){
        const st=students[i];await f.db.examRegistration.create({data:{examSessionId:id,studentCode:st.studentCode,fullName:'ROM Student '+i,candidateNumber:'R'+i,isAccessGranted:true}});
        await f.db.examAttempt.create({data:{examSessionId:id,studentId:st.studentId,examId:e.examId,examCode:'101',ip:'127.0.0.1',status:statuses[i],fraudLevel:i<3?'HIGH':null}});
      }
      const pages=[];for(const page of [1,2]){
        const res=await (await f.http('get',listRoute(id),teacher)).req.query({status:'IN_PROGRESS',page,limit:5});
        expect(res.body.message).toBe('Lấy danh sách lượt thi theo ca thi thành công');const data=listData(res);
        expect(data.items).toHaveLength(page===1?5:1);expect(data.meta.total).toBe(6);pages.push(...data.items);
      }
      const expected=await f.db.examAttempt.findMany({where:{examSessionId:id,status:'IN_PROGRESS'}});
      expect(expected).toHaveLength(6);expect(pages.map(x=>x.studentId).sort()).toEqual(expected.map(x=>x.studentId).sort());
      const regs=await f.db.examRegistration.findMany({where:{examSessionId:id}});
      for(const item of pages){const st=students.find(x=>x.studentId===item.studentId)!;const reg=regs.find(x=>x.studentCode===st.studentCode)!;expect(item).toMatchObject({studentCode:reg.studentCode,fullName:reg.fullName,candidateNumber:reg.candidateNumber});}
      const high=listData(await (await f.http('get',listRoute(id),teacher)).req.query({fraudLevel:'HIGH',page:1,limit:10}));
      expect(high.items).toHaveLength(3);expect(high.meta.total).toBe(await f.db.examAttempt.count({where:{examSessionId:id,fraudLevel:'HIGH'}}));
    });
  }, 60000);
  it('IT-ROM002-02: Pause/resume cá nhân và consumed time', async () => {
    const f = fixture();const {s,e}=await setup(f);await f.register(s.examSessionId,0);
    const start=new Date(Date.now()-600000);const a=await f.attempt(s.examSessionId,0,e.examId,{startTime:start,lastResumedAt:start,consumedTime:0});
    const path = attempts + '/' + s.examSessionId + '/' + a.studentId + '/pause-state';
    // Retain the same connection across the full 60-second pause.
    const events = await stream(f, s.examSessionId, 110000);
    try {
      const pauseResponse = await (await f.http('patch', path, teacher)).req.send({isPaused:true});
      ok(pauseResponse);
      expect(pauseResponse.body.message).toBe('Thay đổi trạng thái thành công');
      const paused = await find(f, a.examAttemptId);
      expect(paused.status).toBe('PAUSE');
      expect(Math.abs(paused.consumedTime-600)).toBeLessThanOrEqual(2);
      await events.wait('ATTEMPT_PAUSED');

      await sleep(60000);
      const before = Date.now();
      const resumeResponse = await (await f.http('patch', path, teacher)).req.send({isPaused:'false'});
      ok(resumeResponse);
      expect(resumeResponse.body.message).toBe('Thay đổi trạng thái thành công');
      const resumed = await find(f, a.examAttemptId);
      expect(resumed).toMatchObject({status:'IN_PROGRESS',consumedTime:paused!.consumedTime});
      expect(resumed.lastResumedAt!.getTime()).toBeGreaterThanOrEqual(before-1000);
      expect(resumed.lastResumedAt!.getTime()).toBeLessThanOrEqual(Date.now()+1000);
      await events.wait('ATTEMPT_RESUMED');
    } finally {
      await events.close();
    }
  }, 120000);
  it('IT-ROM002-03: Thu bài từ Redis, chấm điểm và SSE', async () => {
    const f = fixture();const {s,e}=await setup(f);const rows=await pair(f,s.examSessionId,e);const events=await stream(f,s.examSessionId);
    try{const res=await (await f.http('post',attempts+'/'+s.examSessionId+'/force-submit/selected',teacher)).req.send(selected(f));ok(res);expect(res.body.message).toBe('Thu bài thành công');
      for(const {a,key} of rows){const actual=await find(f,a.examAttemptId);expect(actual.status).toBe('COMPLETED');expect(actual.endTime).not.toBeNull();expect((await f.db.result.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).scoreDetail).toMatchObject({totalScore:2});expect(await f.db.studentAnswer.count({where:{examAttemptId:a.examAttemptId}})).toBeGreaterThan(0);expect(await f.redis.exists(key)).toBe(0);}
      await waitFor(()=>events.events.filter(x=>x.type==='TEACHER_COLLECTED').length>=2);
      expect(events.events.filter(x=>x.type==='TEACHER_COLLECTED').map(x=>x.data.studentId).sort()).toEqual(rows.map(x=>x.a.studentId).sort());
    }finally{await events.close();}
  }, 60000);
  it('IT-ROM002-04: Thi lại xóa kết quả cũ, đổi đề và SSE', async () => {
    const f = fixture();const {s,e,set}=await setup(f,2);await f.register(s.examSessionId,0);
    const a=await f.attempt(s.examSessionId,0,e.examId,{status:'COMPLETED',endTime:new Date(),warningCount:2,fraudLevel:'HIGH'});
    await f.db.result.create({data:{examAttemptId:a.examAttemptId,scoreDetail:{totalScore:2}}});
    await f.db.studentAnswer.create({data:{examAttemptId:a.examAttemptId,questionId:e.questionId,answerText:'A',fileUrls:[]}});
    const key=await f.draft(s.examSessionId,0,e.questionId);const events=await studentStream(f,s.examSessionId);
    try{const res=await (await f.http('patch',attempts+'/retake-permission',teacher)).req.send({studentId:a.studentId,studentCode:f.students[0].studentCode,examSessionId:s.examSessionId});ok(res);expect(res.body.message).toBe('Cấp quyền thi lại thành công');
      expect(await find(f,a.examAttemptId)).toMatchObject({status:'IN_PROGRESS',examId:set.exams[1].examId,warningCount:0,fraudLevel:null});
      expect(await f.db.result.count({where:{examAttemptId:a.examAttemptId}})).toBe(0);expect(await f.db.studentAnswer.count({where:{examAttemptId:a.examAttemptId}})).toBe(0);expect(await f.redis.exists(key)).toBe(0);
      expect(await events.wait('RETAKE_GRANTED')).toMatchObject({examSessionId:s.examSessionId,data:{studentId:a.studentId,examId:set.exams[1].examId}});
      // Browser refresh of the exam page requires separate evidence.
    }finally{await events.close();}
  }, 60000);
  const fault=process.env.ROM_DB_TRIGGER==='yes'?it:it.skip;
  fault('IT-ROM002-05: Thu nhiều bài lỗi một phần phải rollback cả hai', async () => {
    const f = fixture();const {s,e}=await setup(f);const rows=await pair(f,s.examSessionId,e);const before=await Promise.all(rows.map(async({a,key})=>({row:await find(f,a.examAttemptId),draft:await f.redis.hgetall(key)})));
    const name='rom_'+randomUUID().replace(/-/g,'');const id=rows[1].a.examAttemptId;
    // Generated identifiers and UUID come only from this isolated fixture.
    await f.db.$executeRawUnsafe(`CREATE FUNCTION "${name}"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.exam_attempt_id = '${id}' THEN RAISE EXCEPTION 'ROM injected result failure'; END IF; RETURN NEW; END; $$`);
    try{await f.db.$executeRawUnsafe(`CREATE TRIGGER "${name}" BEFORE INSERT OR UPDATE ON results FOR EACH ROW EXECUTE FUNCTION "${name}"()`);
      try{const events=await stream(f,s.examSessionId);try{
        const res=await (await f.http('post',attempts+'/'+s.examSessionId+'/force-submit/selected',teacher)).req.send(selected(f));denied(res);expect(res.body.message).not.toBe('Thu bài thành công');
        await sleep(1000);expect(events.events.filter(x=>x.type==='TEACHER_COLLECTED')).toHaveLength(0);
        for(let i=0;i<rows.length;i++){const {a,key}=rows[i];expect(await find(f,a.examAttemptId)).toEqual(before[i].row);expect(await f.db.result.count({where:{examAttemptId:a.examAttemptId}})).toBe(0);expect(await f.redis.hgetall(key)).toEqual(before[i].draft);}
      }finally{await events.close();}}finally{await f.db.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${name}" ON results`);}
    }finally{await f.db.$executeRawUnsafe(`DROP FUNCTION IF EXISTS "${name}"()`);}
  }, 60000);
});
