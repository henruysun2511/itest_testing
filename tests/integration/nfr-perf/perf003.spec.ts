import { performance } from 'node:perf_hooks';
import { usePerfFixture, setup, call, ok, draftKey, studentUsers, waitFor } from './perf.helper';
import { join } from '../rom/rom.helper';
describe('PERF003 - Lưu và khôi phục nháp',()=>{
 const fixture=usePerfFixture();
 it('IT-PERF003-01: Delta draft và cachedSubmission',async()=>{
  const f=fixture(),x=await setup(f),id=x.s.examSessionId;
  const q=await f.db.question.findUniqueOrThrow({where:{questionId:x.e.questionId}});
  const extra:string[]=[];
  try{
   await f.db.question.update({where:{questionId:q.questionId},data:{options:['A','B','C','D']}});
   for(const [n,questionType] of [[2,'MULTIPLE_CHOICE'],[3,'ESSAY']] as const){
    const item=await f.db.question.create({data:{groupId:q.groupId,questionNumber:n,content:'PERF '+n,questionType,options:questionType==='ESSAY'?[]:['A','B','C','D']}});
    extra.push(item.questionId);
    await f.db.questionAnswer.create({data:{examId:x.e.examId,questionId:item.questionId,points:2,correctAnswer:questionType==='ESSAY'?[]:['A','D']}});
   }
   await f.db.exam.update({where:{examId:x.e.examId},data:{hasEssay:true}});
   await f.register(id,0);const a=await f.attempt(id,0,x.e.examId,{status:'IN_PROGRESS'});
   const final=[{questionId:q.questionId,answer:'C'},{questionId:extra[0],answer:['A','D']},{questionId:extra[1],answer:'Nội dung tự luận '.repeat(30).slice(0,500)}];
   for(const changes of [[{questionId:q.questionId,answer:'A'}],final.slice(0,2),final.slice(2)]){
    const t=performance.now();ok(await call(f,'post','/exam-attempts/draft',studentUsers[0],{examSessionId:id,changes}));console.info('PERF003-01 draft ms:',performance.now()-t);
   }
   const raw=await f.redis.hgetall(draftKey(id,f.students[0].studentId));
   expect(Object.keys(raw)).toHaveLength(3);
   for(const row of final)expect(JSON.parse(raw['qid:'+row.questionId])).toMatchObject(row);
   ok(await call(f,'post','/exam-attempts/'+a.examAttemptId+'/heartbeat',studentUsers[0]));
   await waitFor(async()=>(await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).status==='DISCONNECTED',25000);
   const resumed=ok(await join(f,id,studentUsers[0]));expect(resumed.examAttemptId).toBe(a.examAttemptId);
   expect(resumed.cachedSubmission.answers).toHaveLength(3);
   expect(resumed.cachedSubmission.answers).toEqual(expect.arrayContaining(final.map(v=>expect.objectContaining(v))));
  }finally{await f.db.question.deleteMany({where:{questionId:{in:extra}}});}
 },90000);
});
