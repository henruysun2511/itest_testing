import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { checkAll, evidence, useMonSecurity } from './mon.security.helper';

describe('MON004 - Security: dữ liệu vi phạm và quyết định xử lý', () => {
  const fixture = useMonSecurity();

  it('SEC-MON004-01: sinh viên không đọc được dữ liệu vi phạm và quyết định xử lý của người khác', async () => {
    const f = fixture(), log = evidence('SEC-MON004-01');
    try {
      const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
      const s = await f.session(set.examSetId, { duration: 60 });
      const [victim] = await f.extraStudents(1);
      const [own] = f.students;
      await f.register(s.examSessionId, own);
      const att = await f.attempt(s.examSessionId, victim, set.exams[0].examId, { status: 'IN_PROGRESS', warningCount: 1 });
      const fraud = await f.db.fraudDetail.create({ data: { examAttemptId: att.examAttemptId, fraudType: 'TAB_SWITCHING', occurredAt: new Date() } });
      await f.db.examSessionHandling.create({ data: { reason: 'Lý do xử lý riêng tư của thí sinh khác', type: 'WARNING', studentId: victim.studentId, examSessionId: s.examSessionId, createdBy: f.admin } });

      const requests: Array<[string, string, string]> = [
        ['danh sách vi phạm', '/fraud-details?limit=100', '/fraud-details'],
        ['chi tiết một vi phạm', `/fraud-details/${fraud.fraudDetailId}`, '/fraud-details/:id'],
        ['danh sách quyết định xử lý', '/exam-session-handlings?limit=100', '/exam-session-handlings'],
      ];
      const results: Array<[string, any]> = [];
      for (const [label, url, tpl] of requests) {
        const res = await f.http('get', url, SEED_ACCOUNTS.STUDENT_1);
        log.observe('STUDENT', 'GET', tpl as any, res);
        results.push([label, res]);
      }

      // Đạt khi bị từ chối (403) hoặc chỉ trả dữ liệu của chính sv01
      checkAll(results.map(([label, res]): [string, () => void] => [label, () => {
        const text = JSON.stringify(res.body ?? {});
        const leaked = [victim.studentCode, 'Lý do xử lý riêng tư'].filter((v) => text.includes(v));
        if (res.status === 403) return;
        expect({ status: res.status, leaked }).toEqual({ status: res.status, leaked: [] });
        expect(res.status).toBe(403); // trả 2xx nhưng không lộ ai: vẫn nên từ chối vai trò sinh viên
      }]));
    } finally {
      log.save();
    }
  });
});
