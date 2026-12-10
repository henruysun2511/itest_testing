import { test, expect, addFifthStudent } from '../../../playwright/fixtures/ses.fixture';
import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

test('ST-SES004-04 - Đóng ca, tự động thu ba bài và giữ hai kết quả cũ', async ({ page, ses }) => {
  test.setTimeout(150000);
  await addFifthStudent(ses);
  const set = await ses.set(1);
  const exam = set.exams[0];
  const session = await ses.session(set.examSetId, 'KTPM-2612-01', { status: 'IN_PROGRESS' });
  const keys: string[] = [];
  const submitted: string[] = [];
  await test.step('Chuẩn bị năm thí sinh đúng trạng thái gốc', async () => {
    for (let i = 0; i < 5; i++) {
      await ses.register(session.examSessionId, i);
      const completed = i >= 3;
      const attempt = await ses.attempt(session.examSessionId, i, exam.examId, {
        status: completed ? 'COMPLETED' : i === 2 ? 'DISCONNECTED' : 'IN_PROGRESS',
        startTime: new Date(Date.now() - 600000), lastResumedAt: new Date(Date.now() - 600000),
        endTime: completed ? new Date() : null, consumedTime: completed ? 600 : 0,
      });
      if (completed) {
        submitted.push(attempt.examAttemptId);
        const score = i === 3 ? 2 : 0;
        await ses.db.studentAnswer.create({ data: { examAttemptId: attempt.examAttemptId,
          questionId: exam.questionId, answerText: i === 3 ? 'A' : 'B', fileUrls: [] } });
        await ses.db.result.create({ data: { examAttemptId: attempt.examAttemptId, status: 'PUBLISHED',
          scoreDetail: { totalScore: score, totalCorrect: score / 2, totalQuestions: 1, maxScore: 2,
            percent: score === 2 ? 100 : 0, parts: [{ partIndex: 1, score, maxScore: 2 }] } } });
      } else {
        keys.push(await ses.draft(session.examSessionId, i, exam.questionId));
      }
    }
  });
  const rows = () => ses.db.examAttempt.findMany({
    where: { examSessionId: session.examSessionId }, include: { result: true, studentAnswers: true },
    orderBy: { examAttemptId: 'asc' },
  });
  const before = await rows();
  expect(before).toHaveLength(5);
  expect(before.filter(row => row.status === 'IN_PROGRESS')).toHaveLength(2);
  expect(before.filter(row => row.status === 'DISCONNECTED')).toHaveLength(1);
  expect(before.filter(row => row.status === 'COMPLETED')).toHaveLength(2);
  expect(before.filter(row => row.result)).toHaveLength(2);
  const monitor = new MonitorExamPage(page);
  let streamEnded = false;
  await test.step('Giám thị đóng ca từ giao diện', async () => {
    await loginInBrowser(page, SEED_ACCOUNTS.TEACHER_1, SEED_PASSWORD, 'teacher');
    const sse = await monitor.open(session.examSessionId, session.examSessionCode);
    // Observe actual browser stream; never close it ourselves to manufacture success.
    void sse.finished().then(error => { streamEnded = error === null; }).catch(() => {});
    const response = await monitor.close(session.examSessionId);
    expect(response.ok()).toBe(true);
    expect((await response.json()).success).toBe(true);
    await expect.soft(page.getByText('Đã kết thúc ca thi và thu bài thành công', { exact: true })).toBeVisible({ timeout: 5000 });
    await expect.soft(page.locator('header').getByText('FINISHED', { exact: true })).toBeVisible({ timeout: 20000 });
    await expect.soft(page.getByRole('button', { name: 'Kết thúc & Thu bài', exact: true })).toHaveCount(0);
  });
  await test.step('Kiểm tra năm kết quả và dữ liệu sau thu bài', async () => {
    expect((await ses.db.examSession.findUniqueOrThrow({ where: { examSessionId: session.examSessionId } })).status).toBe('FINISHED');
    const after = await rows();
    expect(after).toHaveLength(5);
    for (const row of after) {
      expect(row.status).toBe('COMPLETED');
      expect(row.result).not.toBeNull();
      if (submitted.includes(row.examAttemptId)) {
        expect(row).toEqual(before.find(old => old.examAttemptId === row.examAttemptId));
      } else {
        expect(row.endTime).not.toBeNull();
        expect(row.result?.status).toBe('PUBLISHED');
        expect(row.result?.scoreDetail).toMatchObject({ totalScore: 2 });
        expect(row.studentAnswers).toEqual(expect.arrayContaining([
          expect.objectContaining({ questionId: exam.questionId, answerText: 'A' }),
        ]));
      }
    }
    for (const key of keys) expect(await ses.redis.exists(key)).toBe(0);
    await expect.configure({ soft: true }).poll(() => streamEnded, { timeout: 10000 }).toBe(true);
    await expect.soft(page.getByText('Trực tuyến', { exact: true })).toHaveCount(0, { timeout: 10000 });
  });
  await test.step('Mở chức năng bảng điểm và xác minh đủ năm sinh viên', async () => {
    const pending = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    const response = await monitor.exportResults(session.examSessionId);
    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(5);
    expect(body.data.map((item: { studentCode: string }) => item.studentCode).sort())
      .toEqual(ses.students.map(student => student.studentCode).sort());
    const file = await pending;
    expect(file).not.toBeNull();
    expect(file!.suggestedFilename()).toBe('Bang_Diem_' + session.examSessionCode + '.xlsx');
    expect(await file!.failure()).toBeNull();
    const path = test.info().outputPath('bang-diem.xlsx');
    await file!.saveAs(path);
    await test.info().attach('Bảng điểm', { path, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  });
});
