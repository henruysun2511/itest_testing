import { SEED_PASSWORD } from '@helpers/database/seed.constants';
import { ok, useFixture } from './sec.helper';

describe('NFR-SEC007 - Integration: Vòng đời ảnh khuôn mặt trong hàng đợi xác thực', () => {
  const fixture = useFixture();

  it('IT-SEC007-01: Job xác thực khuôn mặt không lưu giữ lâu dài imageBuffer trong Redis sau khi xử lý', async () => {
    const f = fixture();
    const { username, studentId, studentCode } = await f.createAccount({ suffix: 'face', roleName: 'STUDENT' });
    const { session, exam } = await f.createInProgressSessionWithExam(f.teacherId, studentCode!, true);
    const attempt = await f.db.examAttempt.create({
      data: { examSessionId: session.examSessionId, studentId: studentId!, examId: exam.examId, examCode: '101', ip: '127.0.0.1' },
    });

    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
    const res = await (await f.http('post', '/exam-attempts/exam-sessions/verify-face', username, SEED_PASSWORD)).req
      .field('examAttemptId', attempt.examAttemptId)
      .field('occurredAt', new Date().toISOString())
      .attach('face', fakeJpeg, { filename: 'face.jpg', contentType: 'image/jpeg' });

    expect(res.status).toBeLessThan(500);
    await new Promise((r) => setTimeout(r, 1000));

    const keys: string[] = await f.redis.keys('bull:*:face-verification:*');
    for (const k of keys) {
      if ((await f.redis.type(k)) !== 'hash') continue;
      const val = await f.redis.hgetall(k);
      if (val && typeof val.data === 'string' && val.data.includes(attempt.examAttemptId)) {
        expect(val.data).not.toContain('imageBuffer');
      }
    }
  });
});
