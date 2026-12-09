import request from 'supertest';
import { readFileSync } from 'node:fs';
import { observeFaceJob } from '@helpers/integration/face-lifecycle.helper';
import { environment } from '@config/environment';
import { infraFault, ok, redisContainer, settle, sleep, waitRedisReady } from '../att/att.helper';
import { fakeJpeg, faceQueue, useMonFixture } from './mon.helper';

const VERIFY = '/exam-attempts/exam-sessions/verify-face';
const OCCURRED = '2026-03-14T01:30:00.000Z';

describe('MON002 - Integration: Xác thực khuôn mặt định kỳ', () => {
  const fixture = useMonFixture();

  async function base(status = 'IN_PROGRESS') {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
    const s = await f.session(set.examSetId, { isCameraRequired: true });
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, set.exams[0].examId, { status });
    const upload = async (opts: { file?: Buffer; filename?: string; contentType?: string; examAttemptId?: string; occurredAt?: string }) => {
      let req = request(environment.backendUrl).post(VERIFY).set('Authorization', 'Bearer ' + (await f.token(sv.username))).timeout({ response: 15000, deadline: 20000 });
      req = req.field('examAttemptId', opts.examAttemptId ?? att.examAttemptId).field('occurredAt', opts.occurredAt ?? OCCURRED);
      if (opts.file) req = req.attach('face', opts.file, { filename: opts.filename ?? 'face_sv01.jpg', contentType: opts.contentType ?? 'image/jpeg' });
      return req;
    };
    return { f, s, sv, att, upload };
  }

  it('IT-MON002-01: API xác thực định kỳ phản hồi ngay và tạo đúng job trong hàng đợi BullMQ', async () => {
    const { f, sv, att, upload } = await base();
    await f.token(sv.username);
    const q = await faceQueue();
    try {
      const file = fakeJpeg(30 * 1024);
      const t = Date.now();
      const res = await upload({ file });
      const elapsed = Date.now() - t;
      ok(res);
      expect(res.body.message).toBe('Xác thực khuôn mặt thành công');
      expect(elapsed).toBeLessThan(500);

      const jobs = (await q.waiting()).filter((j: any) => j.data?.examAttemptId === att.examAttemptId);
      expect(jobs).toHaveLength(1);
      expect(jobs[0].data).toMatchObject({ examAttemptId: att.examAttemptId, accountId: sv.accountId, imageBuffer: file.toString('base64') });
      expect(new Date(jobs[0].data.occurredAt).toISOString()).toBe(OCCURRED);
      expect(jobs[0].opts.attempts).toBe(2);
    } finally {
      await q.close([att.examAttemptId]);
    }
  });

  const worker=process.env.FACE_WORKER_INTEGRATION==='yes'?it:it.skip;
  worker('IT-MON002-02: Worker xử lý ảnh không khớp, ghi FACE_MISMATCH và SSE',async()=>{
    const {f,s,sv,att,upload}=await base();
    if(!process.env.MON_FACE_OTHER||!process.env.MON_FACE_EMBEDDING)throw new Error('Provide controlled mismatch image and reference embedding');
    const embedding=JSON.parse(readFileSync(process.env.MON_FACE_EMBEDDING,'utf8'));
    expect(embedding).toHaveLength(128);expect(embedding.every(Number.isFinite)).toBe(true);
    const profile=await f.db.profile.findUniqueOrThrow({where:{accountId:sv.accountId}});
    await f.db.profile.update({where:{accountId:sv.accountId},data:{faceEmbedding:embedding}});
    const stream=await f.sse(s.examSessionId);
    try{
      await observeFaceJob(att.examAttemptId,async()=>{ok(await upload({file:readFileSync(process.env.MON_FACE_OTHER!),filename:'face_other.jpg'}));},'completed');
      const fraud=await f.db.fraudDetail.findMany({where:{examAttemptId:att.examAttemptId,fraudType:'FACE_MISMATCH'}});
      expect(fraud).toHaveLength(1);
      expect((await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:att.examAttemptId}})).warningCount).toBe(att.warningCount+1);
      expect(await stream.wait('STUDENT_VIOLATION')).toMatchObject({data:{violationType:'FACE_MISMATCH',studentCode:sv.studentCode}});
    }finally{try{await stream.close();}finally{await f.db.profile.update({where:{accountId:sv.accountId},data:{faceEmbedding:profile.faceEmbedding??[]}});}}
  },90000);

  infraFault('IT-MON002-03 (trường hợp b – Redis/hàng đợi lỗi): bài thi không gián đoạn, giám thị được thông báo', async () => {
    const { f, s, sv, att, upload } = await base();
    const q = await faceQueue(); // tạm dừng để không gửi ảnh tới AI thật khi Redis chạy lại
    let sse: Awaited<ReturnType<typeof f.sse>> | undefined;
    let verify: any;
    let me: any;
    try {
      await f.token(sv.username);
      sse = await f.sse(s.examSessionId);
      redisContainer('stop');
      try {
        verify = await settle(() => upload({ file: fakeJpeg(30 * 1024) }));
        me = await settle(() => f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}/me`, sv.username));
      } finally {
        redisContainer('start');
        await waitRedisReady(f.redis);
      }
      await sleep(3000);
      const row = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
      expect(row.warningCount).toBe(att.warningCount);
      expect({
        verifyFaceResponded: verify.status !== 'TIMEOUT',
        meStatus: me.status,
        attemptStatus: row.status,
        proctorNotified: sse.events.some(event => event.type === 'FACE_VERIFICATION_UNAVAILABLE' && event.data?.examAttemptId === att.examAttemptId && event.data?.studentId === sv.studentId),
      }).toEqual({ verifyFaceResponded: true, meStatus: 200, attemptStatus: 'IN_PROGRESS', proctorNotified: true });
    } finally {
      await sse?.close().catch(() => undefined);
      await q.close([att.examAttemptId]);
    }
  }, 90000);

  it('IT-MON002-04: Tệp/tham số sai bị từ chối trước khi vào hàng đợi', async () => {
    const { att, upload } = await base();
    const q = await faceQueue();
    try {
      const before = (await q.waiting()).length;
      const gif = await upload({ file: Buffer.from('GIF89a' + 'x'.repeat(100)), filename: 'anim.gif', contentType: 'image/gif' });
      const pdf = await upload({ file: Buffer.from('%PDF-1.4' + 'x'.repeat(100)), filename: 'doc.pdf', contentType: 'application/pdf' });
      const big = await upload({ file: fakeJpeg(6 * 1024 * 1024), filename: 'big.jpg' });
      const badId = await upload({ file: fakeJpeg(30 * 1024), examAttemptId: 'abc' });
      const badDate = await upload({ file: fakeJpeg(30 * 1024), occurredAt: 'hom-nay' });

      for (const r of [gif, pdf]) {
        expect(r.status).toBe(400);
        expect(r.body.message).toBe('Chỉ được upload ảnh JPG, PNG, WEBP!');
      }
      expect(big.status).toBe(413);
      expect(badId.status).toBe(400);
      expect(JSON.stringify(badId.body)).toContain('examAttemptId must be a UUID');
      expect(badDate.status).toBe(400);
      expect(JSON.stringify(badDate.body)).toContain('occurredAt must be a Date instance');
      expect((await q.waiting()).length).toBe(before);
    } finally {
      await q.close([att.examAttemptId]);
    }
  });

  it('IT-MON002-05: Ảnh khuôn mặt không bị lưu lâu dài trong Redis sau khi job xử lý xong / thất bại', async () => {
    const { f, att, upload } = await base();
    const q = await faceQueue();
    try {
      ok(await upload({ file: fakeJpeg(30 * 1024) }));
      const job = (await q.waiting()).find((j: any) => j.data?.examAttemptId === att.examAttemptId);
      const workers = await q.workers();
      expect({
        jobStoresImageBuffer: typeof job?.data?.imageBuffer === 'string' && job.data.imageBuffer.length > 0,
        workersConsumingQueue: workers.length > 0,
        // removeOnFail = số job lỗi được GIỮ LẠI (kèm imageBuffer) → trường hợp b vẫn lưu ảnh trong Redis
        failedJobsRemoved: job?.opts?.removeOnFail === true || job?.opts?.removeOnFail === 0,
        completedJobsRemoved: job?.opts?.removeOnComplete === true,
      }).toEqual({ jobStoresImageBuffer: true, workersConsumingQueue: true, failedJobsRemoved: true, completedJobsRemoved: true });
      expect(await f.db.profile.count({ where: { avatar: { contains: att.examAttemptId } } })).toBe(0);
    } finally {
      await q.close([att.examAttemptId]);
    }
  });

  it('IT-MON002-06: Vi phạm NO_FACE_DETECTED / MULTIPLE_FACES_DETECTED được ghi và báo giám thị (phần API)', async () => {
    const { f, s, sv, att } = await base();
    const sse = await f.sse(s.examSessionId);
    try {
      for (const fraudType of ['NO_FACE_DETECTED', 'MULTIPLE_FACES_DETECTED']) {
        ok(await f.send('post', `/exam-attempts/${att.examAttemptId}/frauds`, sv.username, { fraudType }));
      }
      await sleep(500);
      const frauds = await f.db.fraudDetail.findMany({ where: { examAttemptId: att.examAttemptId } });
      const row = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
      const violations = sse.events.filter((e) => e.type === 'STUDENT_VIOLATION').map((e) => e.data.violationType);

      expect(frauds.map((x) => x.fraudType).sort()).toEqual(['MULTIPLE_FACES_DETECTED', 'NO_FACE_DETECTED']);
      expect(row.warningCount).toBe(frauds.length);
      expect(violations.sort()).toEqual(['MULTIPLE_FACES_DETECTED', 'NO_FACE_DETECTED']);
    } finally {
      await sse.close();
    }
  });
});
