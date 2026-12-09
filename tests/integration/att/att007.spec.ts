import { infraFault, presenceKey, redisContainer, settle, sleep, until, useAttFixture, waitRedisReady } from './att.helper';

describe('ATT007 - Integration: Heartbeat và gián đoạn kết nối', () => {
  const fixture = useAttFixture();

  async function base(ip = '10.0.0.21') {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[2]] }]);
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, set.exams[0].examId);
    const hb = (fromIp = ip, user = sv.username, attemptId = att.examAttemptId) => f.http('post', `/exam-attempts/${attemptId}/heartbeat`, user, fromIp);
    const row = () => f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
    const frauds = (type: string) => f.db.fraudDetail.count({ where: { examAttemptId: att.examAttemptId, fraudType: type as any } });
    return { f, s, sv, att, hb, row, frauds, exam: set.exams[0] };
  }

  it('IT-ATT007-01: Heartbeat ghi khóa hiện diện với IP và TTL ≤ 10 giây, được làm mới', async () => {
    const { f, att, hb, row } = await base();
    const key = presenceKey(att.examAttemptId);
    let lastTtl = -1;
    for (let i = 0; i < 3; i++) {
      if (i > 0) {
        await sleep(5000);
        lastTtl = await f.redis.ttl(key);
      }
      expect((await hb()).status).toBe(200);
      expect(JSON.parse(await f.redis.get(key))).toEqual({ ip: '10.0.0.21' });
      const ttl = await f.redis.ttl(key);
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(10);
      if (i > 0) expect(ttl).toBeGreaterThan(lastTtl);
    }
    expect((await row()).status).toBe('IN_PROGRESS');
  }, 40000);

  it('IT-ATT007-02: Khóa hiện diện hết hạn → DISCONNECTED, ghi NETWORK_DISRUPTION, báo giám thị', async () => {
    const { f, s, sv, hb, row, frauds } = await base();
    await f.redis.config('SET', 'notify-keyspace-events', 'Ex'); // tiền điều kiện của sheet
    const sse = await f.sse(s.examSessionId);
    try {
      expect((await hb()).status).toBe(200);
      const after = await until(row, (a) => a.status === 'DISCONNECTED', 17000);
      expect(after.status).toBe('DISCONNECTED');
      expect(await frauds('NETWORK_DISRUPTION')).toBe(1);
      const violation = await sse.wait('STUDENT_VIOLATION');
      const disconnected = await sse.wait('ATTEMPT_DISCONNECTED');
      expect(violation.data.studentId).toBe(sv.studentId);
      expect(disconnected.data.studentId).toBe(sv.studentId);
    } finally {
      await sse.close();
    }
  }, 40000);

  it('IT-ATT007-03: Heartbeat trở lại khôi phục IN_PROGRESS; 3 lần mất kết nối ghi 3 vi phạm, nháp còn nguyên', async () => {
    const { f, s, sv, hb, row, frauds, exam } = await base();
    await f.redis.config('SET', 'notify-keyspace-events', 'Ex');
    const key = await f.draft(s.examSessionId, sv, [{ questionId: exam.questionIds[0], answer: 'A' }]);
    const beatsNeeded: number[] = [];

    for (let cycle = 1; cycle <= 3; cycle++) {
      expect((await hb()).status).toBe(200);
      expect((await until(row, (a) => a.status === 'DISCONNECTED', 20000)).status).toBe('DISCONNECTED');
      const sse = cycle === 1 ? await f.sse(s.examSessionId) : null;
      try {
        let beats = 0;
        let current = await row();
        while (current.status !== 'IN_PROGRESS' && beats < 3) {
          if (beats > 0) await sleep(5000);
          expect((await hb()).status).toBe(200);
          beats += 1;
          current = await row();
        }
        beatsNeeded.push(beats);
        expect(current.status).toBe('IN_PROGRESS');
        expect(current.lastResumedAt && Date.now() - current.lastResumedAt.getTime()).toBeLessThan(10000);
        if (sse) expect((await sse.wait('ATTEMPT_RESUMED')).data.updatedAttempts[0].studentId).toBe(sv.studentId);
      } finally {
        await sse?.close();
      }
    }

    const final = await row();
    expect(await frauds('NETWORK_DISRUPTION')).toBe(3);
    expect(final.warningCount).toBe(3);
    expect(final.fraudLevel).toBe('MEDIUM');
    expect(await f.redis.exists(key)).toBe(1);
    // Ghi nhận số heartbeat cần để khôi phục mỗi chu kỳ (tiêu chí tối đa cần xác nhận theo SRS).
    console.info('IT-ATT007-03 heartbeat cần để khôi phục mỗi chu kỳ:', beatsNeeded);
  }, 150000);

  it('IT-ATT007-04: Đổi IP chỉ ghi 1 vi phạm IP_CHANGED, giám thị nhận 1 sự kiện', async () => {
    const { f, s, hb, row, frauds } = await base('10.0.0.5');
    expect((await hb('10.0.0.5')).status).toBe(200);
    const sse = await f.sse(s.examSessionId);
    try {
      for (let i = 0; i < 3; i++) expect((await hb('10.0.0.9')).status).toBe(200);
      await sleep(800);
      expect(await frauds('IP_CHANGED')).toBe(1);
      expect(sse.events.filter((e) => e.type === 'STUDENT_VIOLATION')).toHaveLength(1);
      expect((await row()).status).toBe('IN_PROGRESS');
    } finally {
      await sse.close();
    }
  });

  infraFault('IT-ATT007-05: Redis dừng/khởi động lại: heartbeat lỗi không làm sập app, cơ chế phát hiện mất kết nối vẫn hoạt động', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[1]] }]);
    const s = await f.session(set.examSetId);
    const [a, b] = f.students;
    const atts: any[] = [];
    for (const st of [a, b]) {
      await f.register(s.examSessionId, st);
      atts.push(await f.attempt(s.examSessionId, st, set.exams[0].examId));
      await f.token(st.username);
    }
    const hb = (i: number) => settle(() => f.http('post', `/exam-attempts/${atts[i].examAttemptId}/heartbeat`, [a, b][i].username, '10.0.0.5'));
    for (const i of [0, 1]) expect((await hb(i)).status).toBe(200);
    // Redis chạy không lưu bền: tắt AOF/RDB trước khi dừng.
    await f.redis.config('SET', 'appendonly', 'no');
    await f.redis.config('SET', 'save', '');

    redisContainer('stop');
    let whileDown: any[] = [];
    try {
      whileDown = [await hb(0), await hb(1)];
      const alive = await settle(() => f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}/me`, a.username));
      expect(alive.status).toBe(200);
      await sleep(30000);
    } finally {
      redisContainer('start');
      await waitRedisReady(f.redis);
    }
    await sleep(20000);
    const afterRestart = [await hb(0), await hb(1)];
    const keysBack = [await f.redis.exists(presenceKey(atts[0].examAttemptId)), await f.redis.exists(presenceKey(atts[1].examAttemptId))];
    const rows = await Promise.all(atts.map((x) => f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: x.examAttemptId } })));
    const fraudCount = await f.db.fraudDetail.count({ where: { examAttemptId: { in: atts.map((x) => x.examAttemptId) } } });
    const resultCount = await f.db.result.count({ where: { examAttemptId: { in: atts.map((x) => x.examAttemptId) } } });

    // Bước 4: giữ heartbeat của A, ngừng heartbeat của B 15 giây.
    for (let t = 0; t < 5; t++) {
      await hb(0);
      await sleep(3000);
    }
    const bAfter = await until(() => f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: atts[1].examAttemptId } }), (x) => x.status === 'DISCONNECTED', 5000);

    const kind = (st: number | 'TIMEOUT') => (st === 'TIMEOUT' ? 'TIMEOUT' : st >= 500 ? '5xx' : st);
    expect({
      heartbeatWhileRedisDown: whileDown.map((r) => kind(r.status)),
      heartbeatAfterRestart: afterRestart.map((r) => r.status),
      presenceKeysRecreated: keysBack,
      attemptStatuses: rows.map((r) => r.status),
      fraudCount,
      resultCount,
      studentBAfter15sNoHeartbeat: bAfter.status,
    }).toEqual({
      heartbeatWhileRedisDown: ['5xx', '5xx'],
      heartbeatAfterRestart: [200, 200],
      presenceKeysRecreated: [1, 1],
      attemptStatuses: ['IN_PROGRESS', 'IN_PROGRESS'],
      fraudCount: 0,
      resultCount: 0,
      studentBAfter15sNoHeartbeat: 'DISCONNECTED',
    });
  }, 200000);

});

