import { MSG, denied, ok, useAttFixture, sleep } from './att.helper';

const near = (d: Date | string | null | undefined, ms: number, tol = 5000) => Math.abs(new Date(d as any).getTime() - ms) <= tol;

describe('ATT001 - Integration: Vào ca thi / bắt đầu lượt làm bài', () => {
  const fixture = useAttFixture();

  it('IT-ATT001-01: Vào thi lần đầu lưu lượt làm bài khớp với đề trả về', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'] }, { codes: ['201', '202'] }]);
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);

    const sentAt = Date.now();
    const res = await f.join(s.examSessionId, sv.username, '10.0.0.15');
    const data = ok(res);
    expect(res.body.message).toBe(MSG.JOINED);

    const row = await f.db.examAttempt.findUniqueOrThrow({ where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: s.examSessionId } } });
    expect(data.examAttemptId).toBe(row.examAttemptId);
    expect(data.randomExamId).toBe(row.examId);
    expect(data.examDetail.examCode).toBe(row.examCode);
    expect(row).toMatchObject({ status: 'IN_PROGRESS', ip: '10.0.0.15', consumedTime: 0 });
    expect(near(row.startTime, sentAt)).toBe(true);
    const exam = await f.db.exam.findUniqueOrThrow({ where: { examId: row.examId } });
    expect(exam.examCodes).toContain(row.examCode);
  });

  it('IT-ATT001-02: STUDENT_JOINED chỉ phát sau khi lượt làm bài đã lưu, độ trễ < 1 giây', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'] }]);
    const s = await f.session(set.examSetId);
    const sv = f.students[1];
    await f.register(s.examSessionId, sv);
    const sse = await f.sse(s.examSessionId);
    try {
      const sentAt = Date.now();
      const joinReq = f.join(s.examSessionId, sv.username).then((r) => r);
      const event = await sse.wait('STUDENT_JOINED');
      const latency = Date.now() - sentAt;
      const list = ok(await f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}`, 'gv01'));
      ok(await joinReq);
      await sleep(500);

      expect(sse.events.filter((e) => e.type === 'STUDENT_JOINED')).toHaveLength(1);
      expect(event.data).toEqual({ studentId: sv.studentId, studentCode: sv.studentCode });
      expect(JSON.stringify(list)).toContain(sv.studentId);
      expect(latency).toBeLessThan(1000);
    } finally {
      await sse.close();
    }
  });

  // Bị chặn: AppConfig.DOMAIN.API_PY hard-code 'https://api-face-fbv5.onrender.com' (app-config.constant.ts),
  // không cấu hình được qua biến môi trường → không thể thay bằng dịch vụ AI giả lập trong docker.
  it.skip('IT-ATT001-03: Vào thi có xác thực khuôn mặt qua API_PY giả lập [Bị chặn: API_PY hard-code]', () => undefined);

  it('IT-ATT001-04: Hai yêu cầu vào thi đồng thời chỉ tạo 1 lượt, yêu cầu còn lại 409', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'] }]);
    const s = await f.session(set.examSetId);
    const sv = f.students[2];
    await f.register(s.examSessionId, sv);
    await f.token(sv.username);
    const sse = await f.sse(s.examSessionId);
    try {
      const results = await Promise.all([f.join(s.examSessionId, sv.username), f.join(s.examSessionId, sv.username)]);
      await sleep(800);
      const okRes = results.filter((r) => r.status < 300);
      const rejected = results.filter((r) => r.status >= 300);

      expect(results.map((r) => r.status).filter((x) => x < 300)).toHaveLength(1);
      expect(okRes[0].body.message).toBe(MSG.JOINED);
      expect(results.map((r) => r.status).filter((x) => x >= 300)).toEqual([409]);
      expect(rejected[0].body.message).toBe('Dữ liệu đã tồn tại');
      expect(rejected[0].body.data?.examDetail).toBeUndefined();
      expect(await f.db.examAttempt.count({ where: { studentId: sv.studentId, examSessionId: s.examSessionId } })).toBe(1);
      expect(sse.events.filter((e) => e.type === 'STUDENT_JOINED')).toHaveLength(1);
    } finally {
      await sse.close();
    }
  });

  it('IT-ATT001-05: Vào lại lượt DISCONNECTED trả đúng đề/mã đề cũ, khôi phục nháp từ Redis', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'], layout: [[3]] }]);
    const exam = set.exams[0];
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId, { status: 'DISCONNECTED', examCode: '102' });
    const draft = exam.questionIds.map((questionId, i) => ({ questionId, answer: ['A', 'B', 'C'][i] }));
    await f.draft(s.examSessionId, sv, draft);
    const sse = await f.sse(s.examSessionId);
    try {
      const data = ok(await f.join(s.examSessionId, sv.username, '10.0.0.77'));
      const event = await sse.wait('STUDENT_JOINED');

      expect(data.examAttemptId).toBe(att.examAttemptId);
      expect(data.randomExamId).toBe(exam.examId);
      expect(data.examDetail.examCode).toBe('102');
      expect(data.cachedSubmission.answers).toHaveLength(3);
      expect(data.cachedSubmission.answers).toEqual(expect.arrayContaining(draft));
      const rows = await f.db.examAttempt.findMany({ where: { studentId: sv.studentId, examSessionId: s.examSessionId } });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ status: 'IN_PROGRESS', ip: '10.0.0.77' });
      expect(event.data.studentId).toBe(sv.studentId);
    } finally {
      await sse.close();
    }
  });

  it('IT-ATT001-06: 20 sinh viên vào thi nhận đề hợp lệ, không nhận đề đã xóa mềm', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'] }, { codes: ['201', '202'] }, { codes: ['301', '302'], deleted: true }]);
    const [examA, examB, examC] = set.exams;
    const s = await f.session(set.examSetId);
    const students = await f.extraStudents(20);
    for (const st of students) await f.register(s.examSessionId, st);

    const responses: any[] = [];
    for (const st of students) {
      const res = await f.join(s.examSessionId, st.username);
      expect(res.body.message).toBe(MSG.JOINED);
      responses.push({ st, data: res.body.data });
    }

    const rows = await f.db.examAttempt.findMany({ where: { examSessionId: s.examSessionId } });
    expect(rows).toHaveLength(20);
    const codesOf: Record<string, string[]> = { [examA.examId]: examA.codes, [examB.examId]: examB.codes };
    for (const { st, data } of responses) {
      const row = rows.find((r) => r.studentId === st.studentId)!;
      expect(row.examId).not.toBe(examC.examId);
      expect([examA.examId, examB.examId]).toContain(row.examId);
      expect(codesOf[row.examId]).toContain(row.examCode);
      expect(data.randomExamId).toBe(row.examId);
      expect(data.examDetail.examCode).toBe(row.examCode);
    }
    expect(new Set(rows.map((r) => r.examId)).size).toBeGreaterThanOrEqual(2);
    expect(new Set(rows.map((r) => r.examCode)).size).toBeGreaterThanOrEqual(2);
  }, 120000);

  it('IT-ATT001-07: Từ chối vào thi khi đã có lượt IN_PROGRESS / COMPLETED / PAUSE', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'] }]);
    const exam = set.exams[0];
    const s = await f.session(set.examSetId);
    const cases = [
      { st: f.students[0], status: 'IN_PROGRESS' },
      { st: f.students[1], status: 'COMPLETED' },
      { st: f.students[2], status: 'PAUSE' },
    ];
    const before: any[] = [];
    for (const c of cases) {
      await f.register(s.examSessionId, c.st);
      before.push(await f.attempt(s.examSessionId, c.st, exam.examId, { status: c.status, ip: '10.0.0.1' }));
    }
    const sse = await f.sse(s.examSessionId);
    try {
      for (const c of cases) {
        const res = await f.join(s.examSessionId, c.st.username, '10.0.0.99');
        expect(res.status).toBe(400);
        denied(res);
        expect(res.body.message).toBe(MSG.CANNOT_JOIN);
        expect(res.body.data?.examDetail).toBeUndefined();
      }
      await sleep(800);
      for (const [i, c] of cases.entries()) {
        const rows = await f.db.examAttempt.findMany({ where: { studentId: c.st.studentId, examSessionId: s.examSessionId } });
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ status: before[i].status, examId: before[i].examId, examCode: before[i].examCode, ip: '10.0.0.1' });
      }
      expect(sse.events.filter((e) => e.type === 'STUDENT_JOINED')).toHaveLength(0);
    } finally {
      await sse.close();
    }
  });
});

