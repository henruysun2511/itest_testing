import { authorizationDenied } from '@helpers/security/assertion.helper';
import { evidence, presenceKey, sleep, useAttSecurity } from './att.security.helper';

describe('ATT007 - Security: heartbeat', () => {
  const fixture = useAttSecurity();

  it('SEC-ATT007-01: sinh viên A không gửi được heartbeat thay cho lượt của sinh viên B (IDOR)', async () => {
    const f = fixture(), log = evidence('SEC-ATT007-01');
    try {
      await f.redis.config('SET', 'notify-keyspace-events', 'Ex'); // tiền điều kiện hạ tầng
      const set = await f.set([{ codes: ['101'], layout: [[2]] }]);
      const s = await f.session(set.examSetId, { duration: 60 });
      const [a, b] = f.students;
      await f.register(s.examSessionId, a);
      await f.register(s.examSessionId, b);
      const attB = await f.attempt(s.examSessionId, b, set.exams[0].examId, { ip: '10.0.0.5' });
      const url = `/exam-attempts/${attB.examAttemptId}/heartbeat`;

      // B đang thi: heartbeat hợp lệ của chính B tạo khóa hiện diện (IP 10.0.0.5)
      expect((await f.http('post', url, b.username, '10.0.0.5')).status).toBe(200);

      // A (IP khác) gửi heartbeat vào lượt của B — mọi yêu cầu phải bị từ chối
      const attempts = [];
      for (let i = 0; i < 3; i++) {
        const res = await f.http('post', url, a.username, '9.9.9.9');
        log.observe('STUDENT', 'POST', '/exam-attempts/:id/heartbeat', res);
        attempts.push(res);
        await sleep(1000);
      }
      attempts.forEach(authorizationDenied);
      expect(await f.db.fraudDetail.count({ where: { examAttemptId: attB.examAttemptId, fraudType: 'IP_CHANGED' } })).toBe(0);

      // B mất mạng (không gửi heartbeat nữa): khóa hiện diện hết hạn → Mất kết nối, không bị che giấu
      await sleep(15000);
      const after = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attB.examAttemptId } });
      expect(await f.redis.exists(presenceKey(attB.examAttemptId))).toBe(0);
      expect(after.status).toBe('DISCONNECTED');
    } finally {
      log.save();
    }
  });
});
