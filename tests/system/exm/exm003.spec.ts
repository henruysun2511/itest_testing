import { test, expect } from '../../../playwright/fixtures/ses.fixture';
import { StudentExamSessionPage } from '../../../playwright/pages/student/exam-session.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

const addedQuestionIds: string[] = [];
const createdSessionIds: string[] = [];

test.afterEach(async ({ ses }) => {
  if (createdSessionIds.length) {
    await ses.db.examSession.deleteMany({ where: { examSessionId: { in: createdSessionIds.splice(0) } } });
  }
  if (addedQuestionIds.length) {
    const ids = addedQuestionIds.splice(0);
    await ses.db.questionAnswer.deleteMany({ where: { questionId: { in: ids } } });
    await ses.db.question.deleteMany({ where: { questionId: { in: ids } } });
  }
});

test('ST-EXM003-02a - F5 giữ nguyên thứ tự câu hỏi và lựa chọn trong lượt thi mã 102', async ({ page, ses }) => {
  test.setTimeout(120000);
  const set = await ses.set(1);
  const exam = set.exams[0];
  const options = [
    { label: 'A', text: 'Option A' }, { label: 'B', text: 'Option B' },
    { label: 'C', text: 'Option C' }, { label: 'D', text: 'Option D' },
  ];
  await ses.db.exam.update({ where: { examId: exam.examId }, data: { examCodes: ['102'] } });
  await ses.db.question.update({ where: { questionId: exam.questionId }, data: { content: `${ses.prefix}-Q1`, options } });
  for (let n = 2; n <= 5; n++) {
    const question = await ses.db.question.create({ data: {
      groupId: (await ses.db.question.findUniqueOrThrow({ where: { questionId: exam.questionId } })).groupId,
      questionNumber: n, content: `${ses.prefix}-Q${n}`, questionType: 'SINGLE_CHOICE', options,
    } });
    addedQuestionIds.push(question.questionId);
    await ses.db.questionAnswer.create({ data: { examId: exam.examId, questionId: question.questionId, correctAnswer: ['A'], points: 2 } });
  }

  const code = `${ses.prefix}-F5-102`;
  const created = await (await ses.http('post', '/exam-sessions')).req.send({
    examSessionCode: code, examSetId: set.examSetId, date: new Date(Date.now() + 86400000).toISOString(),
    room: 'ST-EXM-F5', duration: 90, isCameraRequired: false, teacherIds: [ses.teacher],
  });
  expect(created.status).toBeLessThan(300);
  expect(created.body.success).toBe(true);
  const sessionId = created.body.data.examSessionId as string;
  createdSessionIds.push(sessionId);
  await ses.db.examSession.update({
    where: { examSessionId: sessionId },
    data: { status: 'IN_PROGRESS', date: new Date(Date.now() - 60000) },
  });
  await ses.register(sessionId, 0);

  await loginInBrowser(page, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD, 'student');
  const ui = new StudentExamSessionPage(page);
  await ui.open();
  expect((await ui.search(ses.prefix)).ok()).toBe(true);
  const joined = await ui.join(code, sessionId);
  expect(joined.ok()).toBe(true);
  const attempt = await ses.db.examAttempt.findUniqueOrThrow({
    where: { studentId_examSessionId: { studentId: ses.students[0].studentId, examSessionId: sessionId } },
  });
  await expect(page).toHaveURL(new RegExp(`/student/examSession/takeExam/${sessionId}\\?`));
  const readState = async () => {
    await expect(page.getByText(`${ses.prefix}-Q1`, { exact: true })).toBeVisible();
    const cards = page.locator('.ant-card.mb-8');
    const texts = await cards.locator('div.text-slate-700, div.text-\\[17px\\]').allTextContents();
    const questionOrder = texts.map(text => text.trim()).filter(text => text.startsWith(`${ses.prefix}-Q`));
    const firstQuestion = cards.filter({ hasText: `${ses.prefix}-Q1` }).first();
    const optionOrder = (await firstQuestion.locator('label.ant-radio-wrapper').allTextContents()).map(text => text.replace(/\\s+/g, ' ').trim());
    return { questionOrder, optionOrder };
  };

  const before = await readState();
  expect(before.questionOrder).toEqual(Array.from({ length: 5 }, (_, i) => `${ses.prefix}-Q${i + 1}`));
  expect(before.optionOrder).toHaveLength(4);
  expect(attempt.examCode).toBe('102');
  await page.reload();
  const after = await readState();
  expect(after).toEqual(before);
});
