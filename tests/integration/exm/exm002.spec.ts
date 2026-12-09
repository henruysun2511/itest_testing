import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { denied, examApi, ok, useFixture } from './exm.helper';

const storageIt = process.env.EXM_STORAGE_INTEGRATION === 'yes' ? it : it.skip;

describe('EXM002 - Integration: Danh sách và PDF đề thi', () => {
  const fixture = useFixture();

  it('IT-EXM002-01: Danh sách đề theo bộ đề khớp PostgreSQL và bộ lọc', async () => {
    const f = fixture();
    const set = await f.set();
    const a = await f.exam(set.examSetId, `${f.namespace}-visible-a`);
    const b = await f.exam(set.examSetId, `${f.namespace}-visible-b`, { status: 'PENDING' });
    const otherSet = await f.set(`${f.namespace}-other-set`);
    await f.exam(otherSet.examSetId, `${f.namespace}-other-exam`);
    const response = await (await f.http('get', `${examApi}/exam-set/${set.examSetId}`)).query({ search: f.namespace, page: 1, limit: 10 });
    const data = ok(response);
    const items = Array.isArray(data) ? data : data.data;
    const rows = await f.db.exam.findMany({ where: { examSetId: set.examSetId, deletedAt: null, title: { contains: f.namespace } } });
    expect(items.map((x: any) => x.examId).sort()).toEqual(rows.map(x => x.examId).sort());
    expect(items.map((x: any) => x.examId).sort()).toEqual([a.exam.examId, b.exam.examId].sort());
    expect(response.body.meta?.total ?? data.meta?.total).toBe(rows.length);
  });

  storageIt('IT-EXM002-02: Upload PDF lên Supabase rồi cấp signed URL từ objectKey của đề', async () => {
    const f = fixture();
    if (!process.env.EXM_PDF_FIXTURE) throw new Error('Set EXM_PDF_FIXTURE to a local PDF integration fixture');
    const file = readFileSync(process.env.EXM_PDF_FIXTURE);
    const uploaded = ok(await (await f.http('post', '/storage/exam-pdf-exams')).attach('file', file, { filename: 'exm-fixture.pdf', contentType: 'application/pdf' }));
    const set = await f.set();
    const seeded = await f.exam(set.examSetId);
    try {
      await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey: uploaded.objectKey } });
      const data = ok(await (await f.http('get', `${examApi}/${seeded.exam.examId}/pdf`)));
      expect(uploaded).toMatchObject({ objectKey: expect.stringMatching(/^exams\//), signedUrl: expect.stringMatching(/^https?:\/\//) });
      expect(data).toMatchObject({ examId: seeded.exam.examId, objectKey: uploaded.objectKey, pdfUrl: expect.stringMatching(/^https?:\/\//) });
    } finally {
      await (await f.http('delete', '/storage/exam-pdf')).send({ filePath: uploaded.objectKey });
    }
  });

  it('IT-EXM002-03: PDF URL API trả lỗi khi không có đề hoặc objectKey', async () => {
    const f = fixture();
    const missing = await (await f.http('get', `${examApi}/${randomUUID()}/pdf`));
    denied(missing);
    const set = await f.set();
    const seeded = await f.exam(set.examSetId);
    await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey: '' } });
    denied(await (await f.http('get', `${examApi}/${seeded.exam.examId}/pdf`)));
  });

  it('IT-EXM002-04: exam detail giữ nguyên liên kết tới PDF đã lưu', async () => {
    const f = fixture();
    const set = await f.set();
    const seeded = await f.exam(set.examSetId);
    const objectKey = `${f.namespace}/detail.pdf`;
    await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey } });
    const data = ok(await (await f.http('get', `${examApi}/${seeded.exam.examId}/detail`)));
    expect(data).toMatchObject({ examId: seeded.exam.examId, title: seeded.exam.title });
    expect(await f.db.exam.findUniqueOrThrow({ where: { examId: seeded.exam.examId } })).toMatchObject({ objectKey });
  });

  const storageFault = process.env.EXM_STORAGE_FAULT === 'yes' ? it : it.skip;
  storageFault('IT-EXM002-05: Storage lỗi được trả thành lỗi API', async () => {
    const f = fixture();
    const set = await f.set();
    const seeded = await f.exam(set.examSetId);
    await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey: `${f.namespace}/missing.pdf` } });
    denied(await (await f.http('get', `${examApi}/${seeded.exam.examId}/pdf`)));
  });
});
