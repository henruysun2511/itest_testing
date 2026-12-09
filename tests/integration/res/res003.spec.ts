import { useResFixture, setup, resultRow, assign, call, ok, denied, grad, teacher, teacher2, readResult, grade, submit, scores, score, fault, rejectResultWrite } from './res.helper';
describe('RES003 - Integration: Công bố kết quả',()=>{
 const fixture=useResFixture();
 it('IT-RES003-01: Nộp trắc nghiệm công bố ngay',async()=>{
  const f=fixture(),x=await setup(f);await f.register(x.s.examSessionId,0);const a=await f.attempt(x.s.examSessionId,0,x.e.examId);
  ok(await submit(f,x.s.examSessionId,0,[{questionId:x.e.questionId,answer:'A'}]));
  const r=await f.db.result.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}});
  expect(r.status).toBe('PUBLISHED');expect(score(r)).toBe(2);
  expect(await scores(f,x.s.examSessionCode)).toEqual([expect.objectContaining({resultId:r.resultId,studentCode:f.students[0].studentCode,totalScore:2})]);
 });
 it('IT-RES003-02: Vòng đời NOT_GRADED đến PUBLISHED',async()=>{
  const f=fixture(),x=await setup(f,true);
  try{
   await f.register(x.s.examSessionId,0);const a=await f.attempt(x.s.examSessionId,0,x.e.examId);
   ok(await submit(f,x.s.examSessionId,0,[{questionId:x.e.questionId,answer:'A'},...x.qs.map(questionId=>({questionId,answer:'Essay'}))]));
   const r=await f.db.result.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}});expect(r.status).toBe('NOT_GRADED');
   const g=await assign(f,r.resultId,f.teacher,'REVIEWER','GRADING'),b=await assign(f,r.resultId,f.otherTeacher,'FINAL_APPROVER','GRADING');
   expect(await scores(f,x.s.examSessionCode)).toEqual([]);
   await grade(f,g.resultGradingId,x.qs,teacher);expect((await readResult(f,r.resultId)).status).toBe('NOT_GRADED');expect(await scores(f,x.s.examSessionCode)).toEqual([]);
   await grade(f,b.resultGradingId,x.qs,teacher2);expect((await readResult(f,r.resultId)).status).toBe('PUBLISHED');
   expect(await scores(f,x.s.examSessionCode)).toEqual([expect.objectContaining({resultId:r.resultId,totalScore:5.5})]);
  }finally{await x.dispose();}
 });
 it('IT-RES003-03: Quyền bảng điểm theo teacher_courses',async()=>{
  const f=fixture(),a=await setup(f),courseId=await f.course([f.otherTeacher]),b=await setup(f,false,courseId);
  await resultRow(f,a.s.examSessionId,a.e.examId,0,2,'PUBLISHED');await resultRow(f,b.s.examSessionId,b.e.examId,0,2,'PUBLISHED');
  expect(await scores(f,a.s.examSessionCode,teacher)).toHaveLength(1);
  const res=await call(f,'get',grad+'/exam-sessions/'+b.s.examSessionCode+'/scores',teacher);denied(res);expect(res.body.message).toMatch(/không hợp lệ|không được phép/i);
  await f.db.teacherCourse.create({data:{teacherId:f.teacher,courseId}});
  expect(await scores(f,b.s.examSessionCode,teacher)).toHaveLength(1);
 });
 fault('IT-RES003-04: Submit rollback khi results lỗi',async()=>{
  const f=fixture(),x=await setup(f);await f.register(x.s.examSessionId,0);const a=await f.attempt(x.s.examSessionId,0,x.e.examId);
  const before=await f.db.studentAnswer.findMany({where:{examAttemptId:a.examAttemptId}});
  await rejectResultWrite(f,a.examAttemptId,async()=>{
   const res=await submit(f,x.s.examSessionId,0,[{questionId:x.e.questionId,answer:'A'}]);denied(res);expect(res.body.message).toMatch(/Hệ thống lỗi khi nộp bài/i);
  });
  expect(await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).toEqual(a);
  expect(await f.db.result.count({where:{examAttemptId:a.examAttemptId}})).toBe(0);expect(await f.db.studentAnswer.findMany({where:{examAttemptId:a.examAttemptId}})).toEqual(before);
 });
});
