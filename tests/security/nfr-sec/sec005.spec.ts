import {
  SEED_ACCOUNTS,
  SEED_PASSWORD,
  authorizationDenied,
  denied,
  evidence,
  useSecuritySec,
} from './sec.security.helper';

describe('NFR-SEC005 - Security: Kiểm tra tệp tải lên & Signed URL', () => {
  const fixture = useSecuritySec();

  it('SEC-SEC005-03: Từ chối tệp mã độc ngụy trang phần mở rộng và Content-Type', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC005-03');
    try {
      const { username: stuUser, studentCode } = await f.createAccount({ suffix: 'upstu', roleName: 'STUDENT' });
      const { session } = await f.createInProgressSessionWithExam(f.teacherId, studentCode!, true);

      const phpBuffer = Buffer.from('<?php system($_GET["c"]); ?>', 'utf8');
      const resMedia = await (await f.http('post', '/cloudinaries/media', SEED_ACCOUNTS.TEACHER_1)).req.attach(
        'file',
        phpBuffer,
        { filename: 'shell.jpg', contentType: 'image/jpeg' }
      );
      log.observe('TEACHER', 'POST', '/cloudinaries/media', resMedia);
      expect(resMedia.status).toBe(400);
      denied(resMedia);

      const htmlBuffer = Buffer.from('<html><body><script>alert(1)</script></body></html>', 'utf8');
      const resPdf = await (await f.http('post', '/storage/exam-pdf-exams', SEED_ACCOUNTS.TEACHER_1)).req.attach(
        'file',
        htmlBuffer,
        { filename: 'exam.pdf', contentType: 'application/pdf' }
      );
      log.observe('TEACHER', 'POST', '/storage/exam-pdf-exams', resPdf);
      expect(resPdf.status).toBe(400);
      denied(resPdf);

      const exeBuffer = Buffer.from('MZ\x90\x00\x03\x00\x00\x00fake-executable', 'binary');
      const resJoin = await (
        await f.http('post', `/exam-sessions/${session.examSessionId}/join`, stuUser, SEED_PASSWORD)
      ).req.attach('file', exeBuffer, { filename: 'face.png', contentType: 'image/png' });
      log.observe('STUDENT', 'POST', '/exam-sessions/:examsessionid/join', resJoin);
      expect(resJoin.status).toBe(400);
      denied(resJoin);
    } finally {
      log.save();
    }
  });

  it('SEC-SEC005-04: Từ chối tệp ảnh > 5 MB và tệp PDF > 1 MB tại các endpoint upload', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC005-04');
    try {
      const { username: stuUser, studentCode } = await f.createAccount({ suffix: 'szstu', roleName: 'STUDENT' });
      const { session } = await f.createInProgressSessionWithExam(f.teacherId, studentCode!, true);

      const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const over5MbImg = Buffer.alloc(5 * 1024 * 1024 + 1);
      pngHeader.copy(over5MbImg);

      const resJoinOver = await (
        await f.http('post', `/exam-sessions/${session.examSessionId}/join`, stuUser, SEED_PASSWORD)
      ).req
        .timeout({ response: 30000, deadline: 35000 })
        .attach('file', over5MbImg, { filename: 'over5mb.png', contentType: 'image/png' });
      log.observe('STUDENT', 'POST', '/exam-sessions/:examsessionid/join', resJoinOver);
      expect([400, 413]).toContain(resJoinOver.status);
      expect(resJoinOver.body?.success ?? false).toBe(false);

      const pdfHeader = Buffer.from('%PDF-1.4\n', 'utf8');
      const over1MbPdf = Buffer.alloc(1024 * 1024 + 1);
      pdfHeader.copy(over1MbPdf);

      const resPdfOver = await (await f.http('post', '/storage/exam-pdf-exams', SEED_ACCOUNTS.TEACHER_1)).req
        .timeout({ response: 30000, deadline: 35000 })
        .attach('file', over1MbPdf, { filename: 'over1mb.pdf', contentType: 'application/pdf' });
      log.observe('TEACHER', 'POST', '/storage/exam-pdf-exams', resPdfOver);
      expect([400, 413]).toContain(resPdfOver.status);
      expect(resPdfOver.body?.success ?? false).toBe(false);

      const sixMbImg = Buffer.alloc(6 * 1024 * 1024);
      pngHeader.copy(sixMbImg);

      const resMediaOver = await (await f.http('post', '/cloudinaries/media', SEED_ACCOUNTS.TEACHER_1)).req
        .timeout({ response: 30000, deadline: 35000 })
        .attach('file', sixMbImg, { filename: 'media6mb.png', contentType: 'image/png' });
      log.observe('TEACHER', 'POST', '/cloudinaries/media', resMediaOver);
      expect([400, 413]).toContain(resMediaOver.status);

      const resAvatarOver = await (await f.http('post', '/cloudinaries/avatars', SEED_ACCOUNTS.ADMIN)).req
        .timeout({ response: 30000, deadline: 35000 })
        .attach('file', sixMbImg, { filename: 'avatar6mb.png', contentType: 'image/png' });
      log.observe('ADMIN', 'POST', '/cloudinaries/avatars', resAvatarOver);
      expect([400, 413]).toContain(resAvatarOver.status);
    } finally {
      log.save();
    }
  });

  it('SEC-SEC005-06: STUDENT không thể tạo Signed URL để tải tệp đề thi hoặc bucket khác', async () => {
    const f = fixture();
    const log = evidence('SEC-SEC005-06');
    try {
      const res1 = await (await f.http('post', '/storage/signed-url', SEED_ACCOUNTS.STUDENT_1)).req.send({
        bucket: 'exams',
        filePath: 'exams/00000000-0000-0000-0000-000000000000.pdf',
        expiresIn: 31536000,
      });
      log.observe('STUDENT', 'POST', '/storage/signed-url', res1);
      authorizationDenied(res1);

      const res2 = await (await f.http('post', '/storage/signed-url', SEED_ACCOUNTS.STUDENT_1)).req.send({
        bucket: 'other-bucket',
        filePath: 'secret/file.pdf',
      });
      log.observe('STUDENT', 'POST', '/storage/signed-url', res2);
      authorizationDenied(res2);
    } finally {
      log.save();
    }
  });
});
