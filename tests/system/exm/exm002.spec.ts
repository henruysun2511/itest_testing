import { SEED_ACCOUNTS } from '../../../helpers/database/seed.constants';
import { environment } from '../../../config/environment';
import { test, expect } from './exm.system.fixture';

test('ST-EXM002-07b - Student không được nhận PDF URL gốc của đề', async ({ request, exm }) => {
  test.setTimeout(45000);
  test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');

  const set = await exm.set();
  const seeded = await exm.exam(set.examSetId, `${exm.namespace}-private-pdf`);
  const adminToken = await exm.token(SEED_ACCOUNTS.ADMIN);
  const studentToken = await exm.token(SEED_ACCOUNTS.STUDENT_1);
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n%%EOF', 'ascii');
  const uploadedResponse = await request.post(`${environment.backendUrl}/storage/exam-pdf-exams`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    multipart: { file: { name: 'system-access-check.pdf', mimeType: 'application/pdf', buffer: pdf } },
  });
  expect(uploadedResponse.ok()).toBe(true);
  const uploadedBody = await uploadedResponse.json();
  expect(uploadedBody.success).toBe(true);
  const objectKey = uploadedBody.data.objectKey as string;
  await exm.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey } });

  try {
    const studentResponse = await request.get(`${environment.backendUrl}/exams/${seeded.exam.examId}/pdf`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    expect(studentResponse.status()).toBeGreaterThanOrEqual(400);
    const studentBody = await studentResponse.json();
    expect(studentBody.data?.pdfUrl).toBeUndefined();

    const adminResponse = await request.get(`${environment.backendUrl}/exams/${seeded.exam.examId}/pdf`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(adminResponse.ok()).toBe(true);
    expect((await adminResponse.json()).data.pdfUrl).toMatch(/^https?:\/\//);
  } finally {
    await request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { filePath: objectKey },
    });
  }
});
