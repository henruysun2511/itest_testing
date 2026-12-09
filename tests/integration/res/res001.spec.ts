import { useResFixture, setup, resultRow, assign, call, ok, denied, results, grad, teacher, teacher2, readResult, readGrading, grade, gradeBody, submit, score, answerKey, fault, rejectResultWrite } from './res.helper';
describe('RES001 - Integration: Chấm điểm',()=>{
 const fixture=useResFixture();
 it('IT-RES001-01: Đọc câu tự luận và fileUrls',async()=>{
  const f=fixture(),x=await setup(f,true);
  try{
   const {a,r}=await resultRow(f,x.s.examSessionId,x.e.examId,0),g=await assign(f,r.resultId,f.teacher);
   const rows=[{questionId:x.qs[0],answerText:'Bài làm',fileUrls:[]},{questionId:x.qs[1],answerText:null,fileUrls:['https://example.test/a','https://example.test/b']}];
   await f.db.studentAnswer.createMany({data:[...rows,{questionId:x.e.questionId,answerText:'A',fileUrls:[]}].map(v=>({...v,examAttemptId:a.examAttemptId}))});
   const d=ok(await call(f,'get',results+'/'+r.resultId+'/essay-answers/grading',teacher));
   expect(d).toMatchObject({resultGradingId:g.resultGradingId,studentCode:f.students[0].studentCode,fullName:'Test student',currentScore:2});
   expect(d.answers).toHaveLength(2);rows.forEach((v,i)=>expect(d.answers[i]).toMatchObject({...v,questionType:'ESSAY'}));
   const no=await resultRow(f,x.s.examSessionId,x.e.examId,1);
   expect(ok(await call(f,'get',results+'/'+no.r.resultId+'/essay-answers/grading',teacher)).answers).toEqual([]);
  }finally{await x.dispose();}
 });
 it('IT-RES001-02: Bắt đầu chấm idempotent',async()=>{
  const f=fixture(),x=await setup(f),{r}=await resultRow(f,x.s.examSessionId,x.e.examId,0),g=await assign(f,r.resultId,f.teacher);
  for(const updated of [true,false]){
   const res=await call(f,'patch',grad+'/essay/start',teacher,{resultGradingId:g.resultGradingId});
   expect(ok(res)).toMatchObject({status:'GRADING',updated});expect(res.body.message).toBe('Bắt đầu chấm tự luận thành công');
   expect((await readGrading(f,g.resultGradingId)).status).toBe('GRADING');
  }
 });
 it('IT-RES001-03: Reviewer và final approver lưu điểm',async()=>{
  const f=fixture(),x=await setup(f,true);
  try{
   const {r}=await resultRow(f,x.s.examSessionId,x.e.examId,0),a=await assign(f,r.resultId,f.teacher,'REVIEWER','GRADING'),b=await assign(f,r.resultId,f.otherTeacher,'FINAL_APPROVER','GRADING');
   await grade(f,a.resultGradingId,x.qs,teacher);
   expect(await readGrading(f,a.resultGradingId)).toMatchObject({status:'COMPLETED',totalScore:3.5,comment:'Khá',gradedAt:expect.any(Date)});
   expect(await readResult(f,r.resultId)).toEqual(r);
   await grade(f,b.resultGradingId,x.qs,teacher2);
   const final=await readResult(f,r.resultId);
   expect(await readGrading(f,b.resultGradingId)).toMatchObject({status:'COMPLETED',totalScore:3.5});
   expect(final).toMatchObject({status:'PUBLISHED',scoreDetail:{totalScore:5.5,maxScore:6,correctCount:1,essayScores:expect.any(Array),publishedAt:expect.any(String)}});
   expect(ok(await call(f,'get',results+'/'+r.resultId)).scoreDetail).toEqual(final.scoreDetail);
  }finally{await x.dispose();}
 });
 it('IT-RES001-04: Chấm tự động khi cache miss/hit',async()=>{
  const f=fixture(),x=await setup(f,true);
  try{
   // Add seven objective questions so the fixture has eight objective and two essay questions.
   const q=await f.db.question.findUniqueOrThrow({where:{questionId:x.e.questionId}}),extra:string[]=[];
   try{
    await f.db.questionAnswer.update({where:{questionId:x.e.questionId},data:{points:1}});
    for(let n=4;n<=10;n++){
     const v=await f.db.question.create({data:{groupId:q.groupId,questionNumber:n,content:'Objective '+n,questionType:n===4?'MULTIPLE_CHOICE':'SINGLE_CHOICE',options:['A','B','C','D']}});
     extra.push(v.questionId);await f.db.questionAnswer.create({data:{examId:x.e.examId,questionId:v.questionId,points:1,correctAnswer:n===4?['B','D']:['A']}});
    }
    const answers=[{questionId:x.e.questionId,answer:'A'},...extra.map((questionId,i)=>({questionId,answer:i===0?['B','D']:'A'})),{questionId:x.qs[0],answer:'Essay'},{questionId:x.qs[1],answer:'Essay 2',fileUrls:['https://example.test/a']}];
    await f.redis.del(answerKey(x.e.examId));const observed=[];
    for(let i=0;i<2;i++){
     await f.register(x.s.examSessionId,i);const a=await f.attempt(x.s.examSessionId,i,x.e.examId);
     ok(await submit(f,x.s.examSessionId,i,answers));
     const r=await f.db.result.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}});
     expect(r.status).toBe('NOT_GRADED');expect(score(r)).toBe(8);
     expect((await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).status).toBe('COMPLETED');
     const saved=await f.db.studentAnswer.findMany({where:{examAttemptId:a.examAttemptId}});
     expect(saved).toHaveLength(10);expect(saved.find(v=>v.questionId===x.qs[1])?.fileUrls).toEqual(['https://example.test/a']);
     expect(await f.redis.exists(answerKey(x.e.examId))).toBe(1);observed.push(r.scoreDetail);
    }
    expect(observed[1]).toEqual(observed[0]);
   }finally{await f.db.question.deleteMany({where:{questionId:{in:extra}}});}
  }finally{await x.dispose();}
 },60000);
 fault('IT-RES001-05: Rollback khi cập nhật results lỗi',async()=>{
  const f=fixture(),x=await setup(f,true);
  try{
   const {a,r}=await resultRow(f,x.s.examSessionId,x.e.examId,0);await assign(f,r.resultId,f.teacher,'REVIEWER','COMPLETED');
   const g=await assign(f,r.resultId,f.otherTeacher,'FINAL_APPROVER','GRADING');
   await rejectResultWrite(f,a.examAttemptId,async()=>denied(await call(f,'patch',grad+'/essay/grade',teacher2,gradeBody(g.resultGradingId,x.qs))));
   expect(await readGrading(f,g.resultGradingId)).toEqual(g);expect(await readResult(f,r.resultId)).toEqual(r);
  }finally{await x.dispose();}
 });
 it('IT-RES001-06: ValidationPipe từ chối điểm sai',async()=>{
  const f=fixture(),x=await setup(f,true);
  try{
   const {r}=await resultRow(f,x.s.examSessionId,x.e.examId,0),g=await assign(f,r.resultId,f.teacher,'REVIEWER','GRADING');
   for(const body of [{resultGradingId:g.resultGradingId,scoreDetail:[],totalScore:0},{resultGradingId:g.resultGradingId,scoreDetail:[{questionId:x.qs[0],score:-1}],totalScore:-1}]){
    const res=await call(f,'patch',grad+'/essay/grade',teacher,body);expect(res.status).toBe(400);denied(res);expect(res.body.message).toMatch(/scoreDetail|score|totalScore/i);
    expect(await readGrading(f,g.resultGradingId)).toEqual(g);
   }
  }finally{await x.dispose();}
 });
});
