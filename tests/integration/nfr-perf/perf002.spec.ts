import { usePerfFixture, readJsonl, checkExternalSession, draftKey, call, ok, normalizeAnswer } from './perf.helper';
describe('PERF002 - Toàn vẹn bản nháp sau quá tải',()=>{
 const fixture=usePerfFixture();
 // IT-PERF002-01 is manual: compare k6 join evidence and SSE against DB.
 const evidence=process.env.PERF_EXTERNAL_EVIDENCE==='yes'&&process.env.PERF_DRAFT_OK_JSONL?it:it.skip;
 evidence('IT-PERF002-02: Đối chiếu draft đã xác nhận từ k6',async()=>{
  const f=fixture(),rows=readJsonl(process.env.PERF_DRAFT_OK_JSONL!);
  const id=process.env.PERF_EVIDENCE_SESSION_ID!;
  const session=await checkExternalSession(f,id);expect(session.status).toBe('IN_PROGRESS');
  const last=new Map<string,any>();
  for(const row of rows){
   expect(row.examSessionId).toBe(id);expect(typeof row.studentId).toBe('string');expect(typeof row.questionId).toBe('string');
   const ts=typeof row.timestamp==='number'?row.timestamp:Date.parse(row.timestamp);expect(Number.isFinite(ts)).toBe(true);
   const key=row.studentId+'|'+row.questionId,old=last.get(key);
   if(!old||ts>=old.ts)last.set(key,{...row,ts});
  }
  expect(last.size).toBeGreaterThan(0);
  const attempts=await f.db.examAttempt.findMany({where:{examSessionId:id}});
  const byStudent=new Map(attempts.map(a=>[a.studentId,a.examAttemptId]));
  for(const row of last.values()){
   expect(byStudent.has(row.studentId)).toBe(true);
   const raw=await f.redis.hget(draftKey(id,row.studentId),'qid:'+row.questionId);
   expect(raw).not.toBeNull();expect(JSON.parse(raw).answer).toEqual(row.answer);
  }
  // Explicit opt-in closes the external dedicated test session; no cleanup of external evidence.
  ok(await call(f,'post','/exam-sessions/'+id+'/close',undefined,undefined,300000));
  expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:id}})).status).toBe('FINISHED');
  for(const row of last.values()){
   const saved=await f.db.studentAnswer.findMany({where:{examAttemptId:byStudent.get(row.studentId)!,questionId:row.questionId}});
   expect(saved).toHaveLength(1);expect(saved[0].answerText).toBe(normalizeAnswer(row.answer));
  }
 },600000);
});
