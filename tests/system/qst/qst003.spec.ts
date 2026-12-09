import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { environment } from '../../../config/environment';
import { AdminExamCreatePage } from '../../../playwright/pages/admin/exam-create.page';
import { test, expect } from '../../../playwright/fixtures/qst.fixture';
import { installParsedDraft, tinyPdf } from './qst.system.helpers';

test('ST-QST003-05a - Đổi loại câu hỏi nhiều đáp án, điền khuyết, tự luận rồi lưu', async ({ page, exm, actorPage }) => {
  test.setTimeout(60000);
  test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');
  const set = await exm.set();
  const title = `${exm.namespace}-question-type-editor`;
  const adminToken = await exm.token(SEED_ACCOUNTS.ADMIN);
  let objectKey: string | undefined;

  await installParsedDraft(page, 1);
  await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  const editor = new AdminExamCreatePage(page);
  await editor.open();
  await editor.fillBasics({ title, codes: ['STQ1'], examSetName: set.name });

  try {
    const upload = await editor.uploadPdf(tinyPdf);
    objectKey = upload.data.objectKey;
    await expect(editor.questionBlocks()).toHaveCount(1);
    const question = editor.questionBlocks().first();
    const typeSelect = question.locator('.ant-select').first();

    await typeSelect.click();
    await page.getByRole('option', { name: 'Trắc nghiệm nhiều đáp án', exact: true }).click();
    await expect(question.locator('.ant-select').nth(1)).toHaveClass(/ant-select-multiple/);

    await question.locator('.ant-select').first().click();
    await page.getByRole('option', { name: 'Điền vào chỗ trống', exact: true }).click();
    await expect(question.getByPlaceholder('Nhập nội dung đáp án...')).toBeVisible();

    await question.locator('.ant-select').first().click();
    await page.getByRole('option', { name: 'Tự luận', exact: true }).click();
    await expect(question.getByText('Gợi ý / Từ khóa đáp án', { exact: true })).toBeVisible();
    await expect(question.locator('.grid .ant-tag')).toHaveCount(0);
    await question.getByPlaceholder('Nhập nội dung đáp án...').fill('system essay keyword');
    await question.locator('input[type="number"]').fill('2');
    await page.getByRole('checkbox', { name: /Đề thi có phần tự luận/ }).check();

    const saveRequest = editor.save();
    const response = await saveRequest;
    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.success).toBe(true);
    exm.examIds.push(body.data.examId);
    await expect(page.getByText('Tạo đề thi thành công! Dữ liệu đề được giữ nguyên.', { exact: true })).toBeVisible();

    const saved = await exm.db.exam.findUniqueOrThrow({
      where: { examId: body.data.examId },
      include: { parts: { include: { questionGroup: { include: { questions: true } } } } },
    });
    const savedQuestion = saved.parts[0].questionGroup[0].questions[0];
    exm.questionIds.push(savedQuestion.questionId);
    expect(savedQuestion.questionType).toBe('ESSAY');
    expect(await exm.db.questionAnswer.findUniqueOrThrow({ where: { questionId: savedQuestion.questionId } }))
      .toMatchObject({ correctAnswer: ['system essay keyword'], points: 2 });
    const session = await exm.prepareStudentView(set.examSetId, saved.examId);
    const student = await actorPage();
    await loginInBrowser(student, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD, 'student');
    await new TakeExamPage(student).joinFromSchedule(session.examSessionCode, session.examSessionId);
    await student.getByRole('tab', { name: /TỰ LUẬN/ }).click();
    await expect(student.getByText(savedQuestion.content, { exact: true })).toBeVisible();
    await expect(student.locator('.ant-tabs-tabpane-active textarea')).toBeVisible();
    await expect(student.locator('.ant-tabs-tabpane-active input[type=radio]')).toHaveCount(0);
  } finally {
    if (objectKey) {
      await page.request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
        headers: { Authorization: `Bearer ${adminToken}` }, data: { filePath: objectKey },
      });
    }
  }
});
