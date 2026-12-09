import { performance } from 'node:perf_hooks';
import { usePerfFixture, setup, call, ok, draftKey, readJsonl, checkExternalSession, normalizeAnswer, openSse, teacher, waitFor } from './perf.helper';
import { withStudents } from '../reg/reg.helper';
describe('PERF004 - Toàn vẹn nộp bài và đóng ca',()=>{
 const fixture=usePerfFixture();
 const evidence=process.env.PERF_EXTERNAL_EVIDENCE==='yes'&&process.env.PERF_SUBMIT_OK_JSONL?it:it.skip;
 evidence('IT-PERF004-01: Đối chiếu kết quả nộp 500 từ k6',async()=>{
  const f=fixture(),id=process.env.PERF_EVIDENCE_SESSION_ID!,rows=readJsonl(process.env.PERF_SUBMIT_OK_JSONL!);
  await checkExternalSession(f,id);
  const unique=new Map<string,any>();
  for(const row of rows){expect(row.examSessionId).toBe(id);expect(typeof row.studentId).toBe('string');expect(Array.isArray(row.answers)).toBe(true);expect(row.answers.length).toBeGreaterThan(0);if(unique.has(row.studentId))expect(row.answers).toEqual(unique.get(row.studentId).answers);unique.set(row.studentId,row);}
  expect(unique.size).toBeGreaterThan(0);expect(unique.size).toBeLessThanOrEqual(500);
  const attempts=await f.db.examAttempt.findMany({where:{examSessionId:id,status:'COMPLETED'},include:{result:true}});
  expect(attempts).toHaveLength(unique.size);
  expect(new Set(attempts.map(a=>a.studentId)).size).toBe(unique.size);
  for(const a of attempts){
   expect(a.result).not.toBeNull();const row=unique.get(a.studentId);expect(row).toBeDefined();
   expect(await f.db.result.count({where:{examAttemptId:a.examAttemptId}})).toBe(1);
   const saved=await f.db.studentAnswer.findMany({where:{examAttemptId:a.examAttemptId}});
   expect(saved).toHaveLength(row.answers.length);
   for(const ans of row.answers)expect(saved).toEqual(expect.arrayContaining([expect.objectContaining({questionId:ans.questionId,answerText:normalizeAnswer(ans.answer),fileUrls:ans.fileUrls??[]})]));
  }
 },300000);
 const load=process.env.PERF_CLOSE_200==='yes'?it:it.skip;
 load('IT-PERF004-02: Đóng ca 200 lượt, 30 câu nháp mỗi lượt',async()=>{
  const f=fixture(),x=await setup(f),id=x.s.examSessionId;
  const q=await f.db.question.findUniqueOrThrow({where:{questionId:x.e.questionId}}),extra:string[]=[];
  try{
   for(let i=2;i<=30;i++){
    const v=await f.db.question.create({data:{groupId:q.groupId,questionNumber:i,content:'PERF '+i,questionType:'SINGLE_CHOICE',options:['A','B']}});
    extra.push(v.questionId);await f.db.questionAnswer.create({data:{examId:x.e.examId,questionId:v.questionId,points:2,correctAnswer:['A']}});
   }
   const qs=[q.questionId,...extra];
   await withStudents(f,200,async students=>{
    const ids:string[]=[],keys:string[]=[];
    try{
     for(let i=0;i<students.length;i++){
      const st=students[i];
      await f.db.examRegistration.create({data:{examSessionId:id,studentCode:st.studentCode,fullName:'PERF '+i,candidateNumber:'P'+i,isAccessGranted:true}});
      const a=await f.db.examAttempt.create({data:{examSessionId:id,studentId:st.studentId,examId:x.e.examId,examCode:'101',ip:'127.0.0.1',status:'IN_PROGRESS'}});
      ids.push(a.examAttemptId);const key=draftKey(id,st.studentId);keys.push(key);
      const fields=Object.fromEntries(qs.map(questionId=>['qid:'+questionId,JSON.stringify({questionId,answer:'A'})]));
      await f.redis.hset(key,fields);await f.redis.expire(key,3600);
     }
     expect(await f.db.result.count({where:{examAttemptId:{in:ids}}})).toBe(0);
     const events=await openSse('/exam-sessions/'+id+'/events',await f.token(teacher),360000);
     try{
      const t=performance.now();ok(await call(f,'post','/exam-sessions/'+id+'/close',teacher,undefined,300000));console.info('PERF004-02 close ms:',performance.now()-t);
      expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:id}})).status).toBe('FINISHED');
      expect(await f.db.examAttempt.count({where:{examAttemptId:{in:ids},status:'COMPLETED'}})).toBe(200);
      expect(await f.db.result.count({where:{examAttemptId:{in:ids}}})).toBe(200);
      for(const a of ids){
       const saved=await f.db.studentAnswer.findMany({where:{examAttemptId:a}});
       expect(saved.map(v=>v.questionId).sort()).toEqual([...qs].sort());expect(saved.every(v=>v.answerText==='A')).toBe(true);
      }
      await waitFor(async()=>await f.redis.exists(...keys)===0,30000);
      expect(await events.wait('SESSION_STATUS_CHANGED')).toMatchObject({data:{status:'FINISHED'}});await events.waitEnd();
     }finally{await events.close();}
    }finally{
     if(keys.length)await f.redis.del(...keys);
     // Remove fixture attempts before temporary student accounts are deleted.
     await f.db.examSession.deleteMany({where:{examSessionId:id}});
    }
   });
  }finally{await f.db.question.deleteMany({where:{questionId:{in:extra}}});}
 },600000);
});
