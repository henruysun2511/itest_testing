import { useFixture, ok, denied, examApi } from '../../integration/exm/exm.helper';
import { SEED_ACCOUNTS } from '../../../helpers/database/seed.constants';

const storageIt = process.env.SYSTEM_STORAGE_INTEGRATION === 'yes' ? it : it.skip;

describe('ST-EXM002-07b - System: student cannot access the original exam PDF', () => {
  const fixture = useFixture('ITEXM');

  storageIt('denies the student PDF request and keeps admin access', async () => {
    const f = fixture();
    const set = await f.set();
    const seeded = await f.exam(set.examSetId, `${f.namespace}-private-pdf`);
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n%%EOF', 'ascii');
    const upload = ok(await (await f.http('post', '/storage/exam-pdf-exams'))
      .attach('file', pdf, { filename: 'system-access-check.pdf', contentType: 'application/pdf' }));

    try {
      await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey: upload.objectKey } });
      const studentResponse = await f.http('get', `${examApi}/${seeded.exam.examId}/pdf`, SEED_ACCOUNTS.STUDENT_1);
      denied(studentResponse);
      expect(studentResponse.body.data?.pdfUrl).toBeUndefined();

      const adminResponse = await f.http('get', `${examApi}/${seeded.exam.examId}/pdf`);
      const data = ok(adminResponse);
      expect(data.pdfUrl).toMatch(/^https?:\/\//);
    } finally {
      await (await f.http('delete', '/storage/exam-pdf')).send({ filePath: upload.objectKey });
    }
  });
});
