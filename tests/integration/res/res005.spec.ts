import { useResFixture, setup, resultRow, call, ok, denied, results, teacher, studentUsers, scores, score } from './res.helper';
import { withStudents } from '../reg/reg.helper';
describe('RES005 - Integration: Kết quả cá nhân và bảng điểm',()=>{
 const fixture=useResFixture();
 it('IT-RES005-01: Kết quả cá nhân theo JWT',async()=>{
  const f=fixture(),expected=[];
  for(let i=0;i<3;i++){const x=await setup(f);const {r}=await resultRow(f,x.s.examSessionId,x.e.examId,0,3+i,i===2?'NOT_GRADED':'PUBLISHED',new Date(Date.now()-i*60000));expected.push(r);}
  const other=await setup(f);await resultRow(f,other.s.examSessionId,other.e.examId,1,9,'PUBLISHED');
  const actual=ok(await call(f,'get',results+'/me',studentUsers[0]));
  const db=await f.db.result.findMany({where:{examAttempt:{studentId:f.students[0].studentId}},include:{examAttempt:{include:{examSession:true}}},orderBy:{examAttempt:{startTime:'desc'}}});
  expect(actual.map((v:any)=>v.resultId)).toEqual(db.map(r=>r.resultId));
  for(const r of db)expect(actual).toEqual(expect.arrayContaining([expect.objectContaining({resultId:r.resultId,studentId:f.students[0].studentId,scoreDetail:r.status==='PUBLISHED'?(r.scoreDetail??null):null,status:r.status,examSessionCode:r.examAttempt.examSession.examSessionCode,date:r.examAttempt.examSession.date.toISOString()})]));
  const fourthStudentRows=await f.db.result.findMany({where:{examAttempt:{studentId:f.students[3].studentId}},include:{examAttempt:{include:{examSession:true}}}});
  const fourthStudent=await call(f,'get',results+'/me',studentUsers[3]);
  const fourthStudentData=ok(fourthStudent);
  expect(fourthStudentData).toHaveLength(fourthStudentRows.length);
  for(const r of fourthStudentRows)expect(fourthStudentData).toEqual(expect.arrayContaining([expect.objectContaining({resultId:r.resultId,studentId:f.students[3].studentId,scoreDetail:r.status==='PUBLISHED'?(r.scoreDetail??null):null,status:r.status,examSessionCode:r.examAttempt.examSession.examSessionCode,date:r.examAttempt.examSession.date.toISOString()})]));
 });
 it('IT-RES005-02: Admin và teacher không xem kết quả cá nhân sinh viên',async()=>{
  const f=fixture(),x=await setup(f);await resultRow(f,x.s.examSessionId,x.e.examId,0);
  for(const user of [undefined,teacher]){const res=await call(f,'get',results+'/me',user);denied(res);expect(res.status).toBeLessThan(500);expect(res.body.data??null).toBeNull();}
 });
 // IT-RES005-03: manual browser check (ExamResultTab).
 it('IT-RES005-04: Chỉ công bố 10/12 kết quả, đúng thứ tự',async()=>{
  const f=fixture(),x=await setup(f);
  await withStudents(f,12,async students=>{
   const expected=[];
   for(let i=0;i<12;i++){
    const st=students[i];await f.db.examRegistration.create({data:{examSessionId:x.s.examSessionId,studentCode:st.studentCode,fullName:'RES '+i,candidateNumber:'R'+i}});
    const a=await f.db.examAttempt.create({data:{examSessionId:x.s.examSessionId,studentId:st.studentId,examId:x.e.examId,examCode:'101',ip:'127.0.0.1',status:'COMPLETED'}});
    const r=await f.db.result.create({data:{examAttemptId:a.examAttemptId,status:i<10?'PUBLISHED':'NOT_GRADED',scoreDetail:{totalScore:i%10}}});
    if(i<10)expected.push({resultId:r.resultId,studentCode:st.studentCode,totalScore:score(r)});
   }
   const actual=await scores(f,x.s.examSessionCode);expect(actual.map(v=>({resultId:v.resultId,studentCode:v.studentCode,totalScore:v.totalScore}))).toEqual(expected.sort((a,b)=>a.studentCode.localeCompare(b.studentCode)));
  });
 },60000);
});
