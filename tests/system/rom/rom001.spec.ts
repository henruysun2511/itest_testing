import { test, expect } from '../../../playwright/fixtures/rom.fixture';
import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-ROM001-01 - Thí sinh vào thi, giám thị nhận cập nhật trực tuyến',async({page,ses,actorPage})=>{
  test.setTimeout(120000);
  const set=await ses.set(1),session=await ses.session(set.examSetId,'ES-ROM-01',{status:'IN_PROGRESS',isCameraRequired:false,isLocked:false});
  await ses.register(session.examSessionId,0);
  const sv=ses.students[0],where={examSessionId:session.examSessionId,studentId:sv.studentId};
  const student=await actorPage();
  const monitor=new MonitorExamPage(page),take=new TakeExamPage(student);
  await test.step('Giám thị đăng nhập và mở SSE thật',async()=>{
    expect(await ses.db.examAttempt.count({where})).toBe(0);
    await loginInBrowser(page,SEED_ACCOUNTS.TEACHER_1,SEED_PASSWORD,'teacher');
    await monitor.open(session.examSessionId,session.examSessionCode);
    await monitor.detailTable();
    await expect(monitor.row(sv.studentCode)).toHaveCount(0);
  });
  await test.step('Sinh viên vào thi, giám thị cập nhật không reload',async()=>{
    await loginInBrowser(student,SEED_ACCOUNTS.STUDENT_1,SEED_PASSWORD,'student');
    const navigations:string[]=[];
    page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations.push(frame.url());});
    // Watch both transient notifications concurrently with the real join action.
    await Promise.all([
      expect(student.getByText('Vào phòng thi thành công',{exact:true})).toBeVisible({timeout:30000}),
      expect(page.getByText(sv.studentCode+' vừa tham gia phòng/vào ca thi.',{exact:true})).toBeVisible({timeout:30000}),
      take.joinFromSchedule(session.examSessionCode,session.examSessionId),
    ]);
    const rows=await ses.db.examAttempt.findMany({where});
    expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({status:'IN_PROGRESS',examId:set.exams[0].examId});
    expect(rows[0].ip).toBeTruthy();
    await expect(monitor.row(sv.studentCode)).toBeVisible();
    await expect(monitor.row(sv.studentCode)).toContainText(rows[0].ip!);
    expect(navigations).toEqual([]);
  });
});
