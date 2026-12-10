import { denied, examApi, ok, useFixture } from './exm.helper';
import { useAttFixture, answerKey, orderOf } from '../att/att.helper';
import { createExamBody } from '@helpers/integration/exam-payload.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

const questionList = (parts:any[]) => parts.flatMap(p=>p.questionGroup.flatMap((g:any)=>g.questions));
const optionsSet = (options:any) => Array.isArray(options) ? options.map(v=>JSON.stringify(v)).sort() : options;
const canonical = (parts:any[]) => questionList(parts).map((q:any)=>({id:q.questionId,content:q.content,options:optionsSet(q.options)})).sort((a:any,b:any)=>a.id.localeCompare(b.id));

describe('EXM003 - Integration: Đảo đề và chấm điểm',()=>{
  const fixture=useAttFixture('ITEXM');
  it('IT-EXM003-01: Vào thi và vào lại giữ nguyên mã đề và thứ tự',async()=>{
    const f=fixture(),set=await f.set([{codes:['101','102'],layout:[[4,4],[4,4]]}]),e=set.exams[0],s=await f.session(set.examSetId);
    const original=ok(await f.http('get','/exams/'+e.examId+'/detail'));
    const observed=new Set<string>();
    // Real backend chooses a random code. Bound the number of independent joins; never silently pass if a variant is missing.
    const students=[...f.students,...await f.extraStudents(16)];
    for(const st of students){
      await f.register(s.examSessionId,st);
      const first=ok(await f.join(s.examSessionId,st.username));
      const code=first.examDetail.examCode;
      expect(['101','102']).toContain(code);
      expect(first.randomExamId).toBe(e.examId);
      if(code==='101')expect(orderOf(first.examDetail.parts)).toEqual(orderOf(original.parts));
      await f.db.examAttempt.update({where:{examAttemptId:first.examAttemptId},data:{status:'DISCONNECTED'}});
      const again=ok(await f.join(s.examSessionId,st.username));
      expect(again.examAttemptId).toBe(first.examAttemptId);
      expect(again.examDetail.examCode).toBe(code);
      expect(orderOf(again.examDetail.parts)).toEqual(orderOf(first.examDetail.parts));
      expect(await f.db.examAttempt.count({where:{studentId:st.studentId,examSessionId:s.examSessionId}})).toBe(1);
      observed.add(code);
      if(observed.size===2)break;
    }
    expect([...observed].sort()).toEqual(['101','102']);
  },120000);
  it('IT-EXM003-02: 40 câu nguyên vẹn, cùng lượt có thứ tự ổn định',async()=>{
    const f=fixture(),set=await f.set([{codes:['101','102'],layout:[[10,10],[10,10]]}]),e=set.exams[0];
    const route='/exams/exam-content',s=await f.session(set.examSetId);
    const [student1,student2]=f.students;
    await f.register(s.examSessionId,student1);
    await f.register(s.examSessionId,student2);
    const att1=await f.attempt(s.examSessionId,student1,e.examId,{examCode:'101',status:'IN_PROGRESS'});
    const att2=await f.attempt(s.examSessionId,student2,e.examId,{examCode:'102',status:'IN_PROGRESS'});
    // Protected content is accessible only with the matching student's real attempt.
    // Current Backend controller consumes GET body, not query.
    const {makeRequest}=await import('@helpers/integration/http.helper');
    const read=async(examAttemptId:string,username:string)=>ok(await makeRequest('get',route,await f.token(username)).send({examAttemptId,examId:e.examId}));
    const a=await read(att1.examAttemptId,student1.username),b=await read(att1.examAttemptId,student1.username),c=await read(att2.examAttemptId,student2.username),d=ok(await f.http('get','/exams/'+e.examId+'/detail'));
    // A real attempt ID still must not grant access to another student's content.
    const unrelated=await makeRequest('get',route,await f.token(student1.username)).send({examAttemptId:att2.examAttemptId,examId:e.examId});
    expect(unrelated.status).toBe(403);
    expect(unrelated.body.success).toBe(false);
    expect(unrelated.body.data??null).toBeNull();
    expect(orderOf(a.parts)).toEqual(orderOf(b.parts));
    for(const item of [a,b,c,d]){
      const rows=questionList(item.parts);
      expect(rows).toHaveLength(40);
      expect(new Set(rows.map((q:any)=>q.questionId))).toEqual(new Set(e.questionIds));
      expect(canonical(item.parts)).toEqual(canonical(d.parts));
    }
    const db=await f.db.question.findMany({where:{questionId:{in:e.questionIds}}});
    expect(canonical(d.parts)).toEqual(db.map(q=>({id:q.questionId,content:q.content,options:optionsSet(q.options)})).sort((a,b)=>a.id.localeCompare(b.id)));
  },60000);
  it('IT-EXM003-03: Hai biến thể đề có điểm đúng và nhất quán',async()=>{
    const f=fixture(),set=await f.set([{codes:['101','102'],layout:[[5,5]]}]),e=set.exams[0],s=await f.session(set.examSetId);
    const [a,b]=f.students;
    const answers=e.questionIds.map((questionId,i)=>({questionId,answer:i<8?'A':'B'}));
    const results=[];
    for(const [st,code] of [[a,'101'],[b,'102']] as const){
      await f.register(s.examSessionId,st);
      const att=await f.attempt(s.examSessionId,st,e.examId,{examCode:code,status:'IN_PROGRESS'});
      const res=await f.send('post','/exam-attempts/'+s.examSessionId+'/submit',st.username,{answers:code==='101'?answers:[...answers].reverse()});
      ok(res);expect(res.body.message).toBe('Nộp bài thành công');
      const r=await f.db.result.findUniqueOrThrow({where:{examAttemptId:att.examAttemptId}});
      expect(r).toMatchObject({status:'PUBLISHED',scoreDetail:{totalScore:8,totalCorrect:8,totalQuestions:10}});
      expect(await f.db.studentAnswer.count({where:{examAttemptId:att.examAttemptId}})).toBe(10);
      results.push(r.scoreDetail);
    }
    expect(results[0]).toEqual(results[1]);expect(await f.redis.exists(answerKey(e.examId))).toBe(1);
  });
});
describe('EXM003 - Integration: hasEssay và validation',()=>{
  const fixture=useFixture();
  it('IT-EXM003-04: hasEssay trong bản ghi đề khớp loại câu tự luận', async () => {
    const f = fixture(); const set = await f.set();
    const essay = await f.exam(set.examSetId, `${f.namespace}-essay`, { questionType: 'ESSAY', hasEssay: true });
    const choice = await f.exam(set.examSetId, `${f.namespace}-choice`, { hasEssay: false });
    const student = await f.db.student.findFirstOrThrow({ where: { account: { username: SEED_ACCOUNTS.STUDENT_1 } } });
    const submit = async (examId: string, questionId: string, code: string) => {
      const session = await f.db.examSession.create({ data: {
        examSessionCode: `${f.namespace}-${code}`, examSetId: set.examSetId, createdBy: f.adminId,
        date: new Date(Date.now() - 60000), room: 'ITEST-EXM', duration: 60,
        isCameraRequired: false, status: 'IN_PROGRESS'
      } });
      f.sessionIds.push(session.examSessionId);
      await f.db.examRegistration.create({ data: {
        examSessionId: session.examSessionId, studentCode: student.studentCode,
        fullName: 'Integration student', candidateNumber: code, isAccessGranted: true
      } });
      const attempt = await f.db.examAttempt.create({ data: {
        examSessionId: session.examSessionId, studentId: student.studentId, examId,
        examCode: '101', ip: '127.0.0.1'
      } });
      const response = await f.http('post', `/exam-attempts/${session.examSessionId}/submit`, SEED_ACCOUNTS.STUDENT_1)
        .send({ answers: [{ questionId, answer: 'A' }] });
      ok(response);
      return f.db.result.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } });
    };
    const essayResult = await submit(essay.exam.examId, essay.question.questionId, 'ESSAY');
    const choiceResult = await submit(choice.exam.examId, choice.question.questionId, 'CHOICE');
    expect(essayResult.status).toBe('NOT_GRADED');
    expect(choiceResult.status).toBe('PUBLISHED');
  });

  it('IT-EXM003-05: examCodes rỗng bị từ chối trước khi lưu',async()=>{
    const f=fixture(),set=await f.set(),body=createExamBody(set.examSetId,f.namespace+'-invalid-code',2);
    const before=[await f.db.exam.count(),await f.db.part.count(),await f.db.question.count()];
    for(const examCodes of [[],['']]){
      const res=await f.http('post',examApi).send({...body,examCodes});
      // Track unexpected persisted data for cleanup before failing assertions.
      const rows=await f.db.exam.findMany({where:{title:body.title,examSetId:set.examSetId}});
      for(const row of rows){if(!f.examIds.includes(row.examId))f.examIds.push(row.examId);const q=await f.db.question.findMany({where:{group:{part:{examId:row.examId}}}});f.questionIds.push(...q.map(v=>v.questionId));}
      denied(res);expect(res.status).toBe(400);expect(res.body.message).toMatch(/examCodes/i);
      expect([await f.db.exam.count(),await f.db.part.count(),await f.db.question.count()]).toEqual(before);
    }
  });
});
