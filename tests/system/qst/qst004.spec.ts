import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { environment } from '../../../config/environment';
import { AdminExamCreatePage } from '../../../playwright/pages/admin/exam-create.page';
import { test, expect } from '../exm/exm.system.fixture';
import { installParsedDraft, tinyPdf, tinyPng } from './qst.system.helpers';

test('ST-QST004-01a - Upload, preview, save and reopen five images', async ({ page, exm }) => {
  test.setTimeout(120000);
  test.skip(process.env.SYSTEM_MEDIA_INTEGRATION !== 'yes', 'Requires the configured Cloudinary test account');
  test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');

  const set = await exm.set();
  const title = `${exm.namespace}-five-media`;
  const token = await exm.token(SEED_ACCOUNTS.ADMIN);
  const uploadedPublicIds: string[] = [];
  let pdfObjectKey: string | undefined;
  await installParsedDraft(page, 1);
  await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  const editor = new AdminExamCreatePage(page);
  await editor.open();
  await editor.fillBasics({ title, codes: ['STQ4'], examSetName: set.name });

  try {
    const pdf = await editor.uploadPdf(tinyPdf);
    pdfObjectKey = pdf.data.objectKey;
    const part = page.locator('div.mb-10.bg-white').first();
    const fileInputs = part.locator('input[type="file"]');
    for (let index = 1; index <= 5; index++) {
      const responsePromise = page.waitForResponse(response => response.request().method() === 'POST'
        && new URL(response.url()).pathname.endsWith('/cloudinaries/media'));
      await fileInputs.first().setInputFiles({
        name: `system-image-${index}.png`, mimeType: 'image/png', buffer: tinyPng,
      });
      const response = await responsePromise;
      expect(response.ok()).toBe(true);
      const body = await response.json();
      expect(body.success).toBe(true);
      uploadedPublicIds.push(body.data.public_id);
      await expect(part.locator('img[alt="media"]')).toHaveCount(index);
    }

    await editor.fillAnswerAndPoints();
    const saveResponse = await editor.save();
    expect(saveResponse.ok()).toBe(true);
    const saveBody = await saveResponse.json();
    expect(saveBody.success).toBe(true);
    exm.examIds.push(saveBody.data.examId);
    const saved = await exm.db.exam.findUniqueOrThrow({
      where: { examId: saveBody.data.examId },
      include: { parts: { include: { questionGroup: { include: { questions: true } } } } },
    });
    exm.questionIds.push(...saved.parts.flatMap(part => part.questionGroup.flatMap(group => group.questions.map(question => question.questionId))));
    expect(saved.parts).toHaveLength(1);
    expect(saved.parts[0].mediaUrls).toHaveLength(5);
    expect(saved.parts[0].mediaUrls.every(url => url.startsWith('https://'))).toBe(true);

    const detailResponse = await page.request.get(`${environment.backendUrl}/exams/${saved.examId}/detail`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(detailResponse.ok()).toBe(true);
    const detail = await detailResponse.json();
    expect(detail.data.parts[0].mediaUrls).toHaveLength(5);
  } finally {
    for (const publicId of uploadedPublicIds) {
      await page.request.delete(`${environment.backendUrl}/cloudinaries/media`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { publicId, resourceType: 'image' },
      });
    }
    if (pdfObjectKey) {
      await page.request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
        headers: { Authorization: `Bearer ${token}` }, data: { filePath: pdfObjectKey },
      });
    }
  }
});
