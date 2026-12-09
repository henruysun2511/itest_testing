import { test, expect } from '../../../playwright/fixtures/rom.fixture';
import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { draftKey } from '../../integration/ses/ses.helper';

test('ST-ROM002-05 - Thu bài đồng thời hai thí sinh đã chọn',async({page,ses,actorPage})=>{
  test.setTimeout(180000);
  const set=await ses.set(1),exam=set.exams[0],session=await ses.session(set.examSetId,'ES-ROM-01',{status:'IN_PROGRESS',isCameraRequired:false,isLocked:false});
  const q=await ses.db.question.findUniqueOrThrow({where:{questionId:exam.questionId}});
  const options=[{label:'A',text:'Đáp án A'},{label:'B',text:'Đáp án B'}];
  await ses.db.question.update({where:{questionId:q.questionId},data:{options}});
  const ids=[q.questionId];
  for(let i=2;i<=10;i++){
    const extra=await ses.db.question.create({data:{groupId:q.groupId,questionNumber:i,content:'Câu kiểm thử '+i,questionType:'SINGLE_CHOICE',options}});
    ses.trackQuestion(extra.questionId);ids.push(extra.questionId);
    await ses.db.questionAnswer.create({data:{examId:exam.examId,questionId:extra.questionId,points:2,correctAnswer:['A']}});
  }
  await ses.register(session.examSessionId,0);await ses.register(session.examSessionId,1);
  const paused=await ses.attempt(session.examSessionId,1,exam.examId,{status:'PAUSE',consumedTime:60});
  const pausedKey=await ses.draft(session.examSessionId,1,q.questionId);
  const student=await actorPage(),take=new TakeExamPage(student),monitor=new MonitorExamPage(page);
  const key=draftKey(session.examSessionId,ses.students[0].studentId);
  await test.step('SV01 vào thi và làm đủ 10 câu, SV02 ở trạng thái PAUSE',async()=>{
    await loginInBrowser(student,SEED_ACCOUNTS.STUDENT_1,SEED_PASSWORD,'student');
    await take.joinFromSchedule(session.examSessionCode,session.examSessionId);
    await take.answerAllA(10);
    await expect.poll(async()=>{
      const raw=await ses.redis.hgetall(key);
      return ids.filter(id=>raw['qid:'+id]&&JSON.parse(raw['qid:'+id]).answer==='A').length;
    },{timeout:30000}).toBe(10);
    expect((await ses.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:paused.examAttemptId}})).status).toBe('PAUSE');
  });
  await test.step('Giám thị chọn hai thí sinh, xác nhận một yêu cầu thu bài',async()=>{
    await loginInBrowser(page,SEED_ACCOUNTS.TEACHER_1,SEED_PASSWORD,'teacher');
    await monitor.open(session.examSessionId,session.examSessionCode);
    // No per-row fallback. If bulk selection is absent, assertion fails with a clear reason.
    const response=await monitor.collectSelected(session.examSessionId,ses.students.slice(0,2).map(st=>st.studentCode));
    expect(response.ok()).toBe(true);expect((await response.json()).success).toBe(true);
    expect(response.request().postDataJSON()).toMatchObject({studentIds:expect.arrayContaining(ses.students.slice(0,2).map(st=>st.studentId)),studentCodes:expect.arrayContaining(ses.students.slice(0,2).map(st=>st.studentCode))});
    expect(response.request().postDataJSON().studentIds).toHaveLength(2);
    await expect.soft(page.getByText('Thu bài thành công',{exact:true})).toBeVisible({timeout:5000});
    await expect.soft(student.getByText(/Giám thị đã thu bài của bạn!/)).toBeVisible({timeout:5000});
    await take.assertResult(session.examSessionId,20);
    for(const st of ses.students.slice(0,2))await expect(monitor.row(st.studentCode)).toContainText('Đã nộp');
  });
  await test.step('Đối chiếu hai lượt, kết quả, đáp án và Redis',async()=>{
    const rows=await ses.db.examAttempt.findMany({where:{examSessionId:session.examSessionId},include:{result:true,studentAnswers:true}});
    expect(rows).toHaveLength(2);
    for(const row of rows){expect(row.status).toBe('COMPLETED');expect(row.result).not.toBeNull();expect(row.endTime).not.toBeNull();}
    const first=rows.find(r=>r.studentId===ses.students[0].studentId)!;
    expect(first.result?.scoreDetail).toMatchObject({totalScore:20,totalCorrect:10,totalQuestions:10});
    expect(first.studentAnswers).toHaveLength(10);
    expect(first.studentAnswers.map(a=>({questionId:a.questionId,answer:a.answerText}))).toEqual(expect.arrayContaining(ids.map(questionId=>({questionId,answer:'A'}))));
    expect(await ses.redis.exists(key,pausedKey)).toBe(0);
  });
});
