import { test, expect } from '../../../playwright/fixtures/rom.fixture';
import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { draftKey } from '../../integration/ses/ses.helper';

test('ST-ROM003-02a - Giám thị tạm dừng ca, sinh viên không chọn được đáp án',async({page,ses,actorPage})=>{
  test.setTimeout(120000);
  const set=await ses.set(1),exam=set.exams[0],session=await ses.session(set.examSetId,'ES-ROM-01',{status:'IN_PROGRESS',isCameraRequired:false,isLocked:false});
  await ses.db.question.update({where:{questionId:exam.questionId},data:{options:[{label:'A',text:'Đáp án A'},{label:'B',text:'Đáp án B'}]}});
  await ses.register(session.examSessionId,0);
  const student=await actorPage(),take=new TakeExamPage(student),monitor=new MonitorExamPage(page);
  const sv=ses.students[0],key=draftKey(session.examSessionId,sv.studentId);
  await test.step('Sinh viên vào thi và giám thị mở màn hình giám sát',async()=>{
    await loginInBrowser(student,SEED_ACCOUNTS.STUDENT_1,SEED_PASSWORD,'student');
    await take.joinFromSchedule(session.examSessionCode,session.examSessionId);
    await expect(take.optionA()).toBeEnabled();await expect(take.optionA()).not.toBeChecked();
    await loginInBrowser(page,SEED_ACCOUNTS.TEACHER_1,SEED_PASSWORD,'teacher');
    await monitor.open(session.examSessionId,session.examSessionCode);
  });
  await test.step('Tạm dừng ca bằng giao diện, xác minh sự kiện và khóa đáp án',async()=>{
    const before=await ses.redis.hget(key,'qid:'+exam.questionId);
    const [response]=await Promise.all([
      monitor.pauseSession(session.examSessionId),
      expect(student.getByText('Ca thi đã bị tạm dừng bởi giám thị!',{exact:true})).toBeVisible({timeout:20000}),
    ]);
    expect(response.ok()).toBe(true);expect((await response.json()).success).toBe(true);
    expect(response.request().postDataJSON()).toMatchObject({isPaused:true});
    await take.assertPaused();
    expect(await ses.redis.hget(key,'qid:'+exam.questionId)).toBe(before);
  });
  await test.step('Đối chiếu trạng thái ca và lượt thi trong PostgreSQL',async()=>{
    expect((await ses.db.examSession.findUniqueOrThrow({where:{examSessionId:session.examSessionId}})).status).toBe('PAUSE');
    const rows=await ses.db.examAttempt.findMany({where:{examSessionId:session.examSessionId,studentId:sv.studentId}});
    expect(rows).toHaveLength(1);expect(rows[0].status).toBe('PAUSE');
  });
});
