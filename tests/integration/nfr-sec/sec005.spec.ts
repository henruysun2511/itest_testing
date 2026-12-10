import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { ok, useFixture } from './sec.helper';

describe('NFR-SEC005 - Integration: Tải tệp PDF đề thi tới Supabase & signed URL', () => {
  const fixture = useFixture();

  const storage = process.env.SEC_STORAGE_INTEGRATION === 'yes' &&
    process.env.INTEGRATION_ALLOW_EXTERNAL === 'yes' ? it : it.skip;
  storage('IT-SEC005-01: Upload PDF đề thi tạo objectKey UUID và signedUrl trả về application/pdf', async () => {
    const f = fixture();
    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

    const res = await (await f.http('post', '/storage/exam-pdf-exams', SEED_ACCOUNTS.TEACHER_1)).req.attach(
      'file',
      pdfBuffer,
      { filename: 'exam.pdf', contentType: 'application/pdf' }
    );
    const data = ok(res);
    expect(data.objectKey).toMatch(/^exams\/[0-9a-f-]{36}\.pdf$/);
    expect(data.signedUrl).toEqual(expect.any(String));

    try {
      const signedResp = await fetch(data.signedUrl);
      expect(signedResp.ok).toBe(true);
      expect(signedResp.headers.get('content-type')).toContain('application/pdf');
    } finally {
      await (await f.http('delete', '/storage/exam-pdf', SEED_ACCOUNTS.TEACHER_1)).req.send({
        filePath: data.objectKey,
      });
    }
  });
});
