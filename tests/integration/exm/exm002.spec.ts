import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { denied, examApi, ok, useFixture } from './exm.helper';

const storageIt = process.env.EXM_STORAGE_INTEGRATION === 'yes' ? it : it.skip;
const requireBe=createRequire(path.resolve(process.cwd(),'../itest_backend/package.json'));
function testBucket(){
  if(process.env.EXM_STORAGE_INTEGRATION!=='yes'||!process.env.EXM_TEST_STORAGE_BUCKET||!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)throw new Error('Set explicit dedicated EXM_TEST_STORAGE_BUCKET and test Supabase credentials');
  const {createClient}=requireBe('@supabase/supabase-js');
  return createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}}).storage.from(process.env.EXM_TEST_STORAGE_BUCKET);
}
async function listObjects(bucket:any){
  const names:string[]=[];
  for(let offset=0;;offset+=100){
    const {data,error}=await bucket.list('exams',{limit:100,offset,sortBy:{column:'name',order:'asc'}});
    if(error||!data)throw new Error('Unable to list dedicated test storage objects');
    names.push(...data.map((x:any)=>x.name));
    if(data.length<100)return names.sort();
  }
}
async function pdfBytes(url:string){
  const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
  expect(response.ok).toBe(true);expect(response.headers.get('content-type')).toMatch(/application\/pdf/i);
  return Buffer.from(await response.arrayBuffer());
}

describe('EXM002 - Integration: Danh sách và PDF đề thi', () => {
  const fixture = useFixture();

  it('IT-EXM002-01: Danh sách đề theo bộ đề khớp PostgreSQL và bộ lọc', async () => {
    const f = fixture();
    const set = await f.set();
    const a = await f.exam(set.examSetId, `${f.namespace}-visible-a`);
    const b = await f.exam(set.examSetId, `${f.namespace}-visible-b`, { status: 'PENDING' });
    const deleted=await f.exam(set.examSetId,`${f.namespace}-deleted`);
    await f.db.exam.update({where:{examId:deleted.exam.examId},data:{deletedAt:new Date()}});
    const otherSet = await f.set(`${f.namespace}-other-set`);
    await f.exam(otherSet.examSetId, `${f.namespace}-other-exam`);
    const response = await f.http('get', `${examApi}/exam-set/${set.examSetId}`).query({ search: f.namespace, page: 1, limit: 10 });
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
    const uploaded = ok(await f.http('post', '/storage/exam-pdf-exams').attach('file', file, { filename: 'exm-fixture.pdf', contentType: 'application/pdf' }));
    const set = await f.set();
    const seeded = await f.exam(set.examSetId);
    try {
      await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey: uploaded.objectKey } });
      const data = ok(await (await f.http('get', `${examApi}/${seeded.exam.examId}/pdf`)));
      expect(uploaded).toMatchObject({ objectKey: expect.stringMatching(/^exams\//), signedUrl: expect.stringMatching(/^https?:\/\//) });
      expect(data).toMatchObject({ examId: seeded.exam.examId, objectKey: uploaded.objectKey, pdfUrl: expect.stringMatching(/^https?:\/\//) });
    } finally {
      await f.http('delete', '/storage/exam-pdf').send({ filePath: uploaded.objectKey });
    }
  });

  storageIt('IT-EXM002-03: Multer từ chối PNG, PDF vượt 1 MB và thiếu file; bucket không đổi',async()=>{
    const f=fixture(),bucket=testBucket(),before=await listObjects(bucket);
    const cases=[
      {req:f.http('post','/storage/exam-pdf-exams').attach('file',Buffer.alloc(100*1024),{filename:'image.png',contentType:'image/png'}),status:400,message:/Chỉ được upload file PDF/i},
      {req:f.http('post','/storage/exam-pdf-exams').attach('file',Buffer.alloc(1048577),{filename:'large.pdf',contentType:'application/pdf'}),status:413,message:/file too large|kích thước/i},
      {req:f.http('post','/storage/exam-pdf-exams').send({}),status:400,message:/Vui lòng upload file/i}
    ];
    for(const item of cases){
      const res=await item.req;denied(res);expect(res.status).toBe(item.status);expect(res.body.message).toMatch(item.message);
      expect(await listObjects(bucket)).toEqual(before);
    }
  },60000);

  storageIt('IT-EXM002-04: Signed URL PDF còn hiệu lực và hết hạn sau 70 giây',async()=>{
    const f=fixture();testBucket();
    if(!process.env.EXM_PDF_FIXTURE||process.env.SUPABASE_SIGNED_URL_EXPIRES_IN!=='60')throw new Error('Set EXM_PDF_FIXTURE and backend expiry 60s');
    const file=readFileSync(process.env.EXM_PDF_FIXTURE);
    const uploaded=ok(await f.http('post','/storage/exam-pdf-exams').attach('file',file,{filename:'exm-expiry.pdf',contentType:'application/pdf'}));
    try{
      const set=await f.set(),seeded=await f.exam(set.examSetId);
      await f.db.exam.update({where:{examId:seeded.exam.examId},data:{objectKey:uploaded.objectKey}});
      const response=await f.http('get',examApi+'/'+seeded.exam.examId+'/pdf');
      const data=ok(response);expect(response.body.message).toBe('Lấy URL PDF đề thi thành công');
      expect(await pdfBytes(data.pdfUrl)).toEqual(file);
      await new Promise(r=>setTimeout(r,70000));
      const expired=await fetch(data.pdfUrl,{signal:AbortSignal.timeout(15000)});
      expect(expired.ok).toBe(false);expect([400,401,403,404]).toContain(expired.status);
    }finally{ok(await f.http('delete','/storage/exam-pdf').send({filePath:uploaded.objectKey}));}
  },120000);

  const storageFault = process.env.EXM_STORAGE_FAULT === 'yes' ? it : it.skip;
  storageFault('IT-EXM002-05: Storage lỗi được trả thành lỗi API', async () => {
    const f = fixture();
    const set = await f.set();
    const seeded = await f.exam(set.examSetId);
    await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { objectKey: `${f.namespace}/missing.pdf` } });
    denied(await (await f.http('get', `${examApi}/${seeded.exam.examId}/pdf`)));
  });
});
