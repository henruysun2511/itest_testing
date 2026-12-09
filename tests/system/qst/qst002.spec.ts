import { AdminExamListPage } from '../../../playwright/pages/admin/exam-list.page';
import { readFile } from 'node:fs/promises';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { environment } from '../../../config/environment';
import { AdminExamCreatePage } from '../../../playwright/pages/admin/exam-create.page';
import { test, expect } from '../../../playwright/fixtures/qst.fixture';

test('ST-QST002-01a - Admin creates an exam from PDF with AI', async ({ page, exm }) => {
  test.setTimeout(180000);
  test.skip(process.env.SYSTEM_AI_INTEGRATION !== 'yes', 'Requires the configured Gemini integration and source PDF');
  test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');
  const pdfPath = process.env.SYSTEM_QST_EXAM_PDF;
  test.skip(!pdfPath, 'Set SYSTEM_QST_EXAM_PDF to the approved five-question fixture PDF');

  const set = await exm.set();
  const title = `${exm.namespace}-ai-created-exam`;
  const token = await exm.token(SEED_ACCOUNTS.ADMIN);
  let objectKey: string | undefined;
  await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  const editor = new AdminExamCreatePage(page);
  await editor.open();
  await editor.fillBasics({ title, codes: ['STQ2'], examSetName: set.name });

  try {
    const upload = await editor.uploadPdf({ name: 'system-ai-fixture.pdf', mimeType: 'application/pdf', buffer: await readFile(pdfPath!) });
    objectKey = upload.data.objectKey;
    const parsed = await editor.analyzePdf();
    expect(parsed.success).toBe(true);
    const data = parsed.data;
    expect(data.parts).toHaveLength(1);
    expect(data.parts[0].questionGroups).toHaveLength(2);
    expect(data.parts[0].questions).toHaveLength(5);
    await expect(editor.questionBlocks()).toHaveCount(5);
    await editor.fillAnswerAndPoints();
    const response = await editor.save();
    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.success).toBe(true);
    exm.examIds.push(body.data.examId);

    const saved = await exm.db.exam.findUniqueOrThrow({
      where: { examId: body.data.examId },
      include: { parts: { include: { questionGroup: { include: { questions: { include: { answers: true } } } } } } },
    });
    expect(saved.status).toBe('ACCEPTED');
    expect(saved.parts).toHaveLength(1);
    expect(saved.parts[0].questionGroup).toHaveLength(2);
    const questions = saved.parts.flatMap(part => part.questionGroup.flatMap(group => group.questions));
    expect(questions).toHaveLength(5);
    questions.forEach(question => exm.questionIds.push(question.questionId));
    const answers = await exm.db.questionAnswer.findMany({ where: { examId: saved.examId, questionId: { in: questions.map(q => q.questionId) } } });
    expect(answers).toHaveLength(5);
    for (const answer of answers) { expect(answer.correctAnswer).toEqual(['A']); expect(answer.points).toBe(2); }
    const list = new AdminExamListPage(page);
    await list.find(title);
    await expect(list.row(saved.examId)).toContainText(title);
    await expect(list.row(saved.examId)).toContainText('Đã duyệt');
  } finally {
    if (objectKey) {
      await page.request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
        headers: { Authorization: `Bearer ${token}` }, data: { filePath: objectKey },
      });
    }
  }
});
