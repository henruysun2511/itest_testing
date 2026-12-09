import { useMonFixture } from './mon.helper';
import { openSse } from '../ses/ses.sse';
import { listData } from '../ses/ses.helper';
import { MSG, draftKey, ok, sleep } from '../att/att.helper';

const handlingUrl = (attemptId: string) => `/exam-session-handlings/${attemptId}`;
const minutesAgo = (m: number) => new Date(Date.now() - m * 60000);

describe('MON004 - Integration: Quản lý vi phạm và quyết định xử lý', () => {
  const fixture = useMonFixture();

  async function base() {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[5]] }]);
    const s = await f.session(set.examSetId);
    const [s1, s2] = f.students;
    await f.register(s.examSessionId, s1);
    await f.register(s.examSessionId, s2);
    const e1 = await f.attempt(s.examSessionId, s1, set.exams[0].examId);
    const e2 = await f.attempt(s.examSessionId, s2, set.exams[0].examId);
    const gv01 = (await f.db.account.findUniqueOrThrow({ where: { username: 'gv01' } })).accountId;
    const handlings = () => f.db.examSessionHandling.count({ where: { examSessionId: s.examSessionId } });
    const e2Row = () => f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: e2.examAttemptId } });
    const body = (extra: Record<string, any> = {}) => ({ studentId: s2.studentId, examSessionId: s.examSessionId, reason: 'Sử dụng điện thoại', type: 'SUSPENSION', ...extra });
    return { f, set, s, s1, s2, e1, e2, gv01, handlings, e2Row, body };
  }

  it('IT-MON004-01: Danh sách vi phạm lọc ca thi + mã sinh viên (không phân biệt hoa thường) + phân trang, sắp xếp giảm dần', async () => {
    const { f, set, s, s1, s2, e1, e2 } = await base();
    const other = await f.session(set.examSetId);
    await f.register(other.examSessionId, s1);
    const eOther = await f.attempt(other.examSessionId, s1, set.exams[0].examId);
    const add = async (examAttemptId: string, n: number, offset: number) => {
      for (let i = 0; i < n; i++) await f.db.fraudDetail.create({ data: { examAttemptId, fraudType: 'TAB_SWITCHING', occurredAt: minutesAgo(offset + i) } });
    };
    await add(e1.examAttemptId, 7, 0);
    await add(e2.examAttemptId, 18, 100);
    await add(eOther.examAttemptId, 5, 200);
    const q = (page: number) => `/fraud-details?examSessionId=${s.examSessionId}&studentCode=${s1.studentCode.toLowerCase()}&page=${page}&limit=5&sortOrder=desc`;

    const r1 = await f.http('get', q(1), 'gv01');
    expect(r1.status).toBe(200);
    expect(r1.body.message).toBe('Get fraud details successfully');
    const p1 = listData(r1);
    const p2 = listData(await f.http('get', q(2), 'gv01'));

    expect(p1.meta.total).toBe(7);
    expect([p1.items.length, p2.items.length]).toEqual([5, 2]);
    const all = [...p1.items, ...p2.items];
    const times = all.map((x: any) => new Date(x.occurredAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(all.every((x: any) => x.studentCode === s1.studentCode && x.examSessionId === s.examSessionId)).toBe(true);
    expect(all.some((x: any) => x.examSessionId === other.examSessionId)).toBe(false);
  });

  it('IT-MON004-02: Chi tiết vi phạm trả đúng dữ liệu liên kết; mã không tồn tại trả 404', async () => {
    const { f, s, s1, e1 } = await base();
    const fraud = await f.db.fraudDetail.create({ data: { examAttemptId: e1.examAttemptId, fraudType: 'WINDOW_BLUR' } });
    const profile = await f.db.profile.findUniqueOrThrow({ where: { accountId: s1.accountId } });

    const res = await f.http('get', `/fraud-details/${fraud.fraudDetailId}`, 'gv01');
    expect(res.body.message).toBe('Get fraud detail successfully');
    expect(ok(res)).toMatchObject({
      fraudDetailId: fraud.fraudDetailId, examAttemptId: e1.examAttemptId, examSessionId: s.examSessionId,
      examSessionCode: s.examSessionCode, fraudType: 'WINDOW_BLUR', studentCode: s1.studentCode, fullName: profile.fullName,
    });
    const missing = await f.http('get', '/fraud-details/00000000-0000-4000-8000-000000000000', 'gv01');
    expect({ http: missing.status, message: missing.body.message }).toEqual({ http: 404, message: 'Fraud detail not found' });
  });

  it('IT-MON004-03: Quyết định đình chỉ lưu bản ghi, đổi lượt sang COMPLETED và gửi sự kiện tới kênh riêng sinh viên (phần API)', async () => {
    const { f, s, s2, e2, gv01, body } = await base();
    const studentSse = await openSse(`/exam-sessions/${s.examSessionId}/student-events/${s2.studentId}`, await f.token(s2.username));
    try {
      const res = await f.send('post', handlingUrl(e2.examAttemptId), 'gv01', body());
      ok(res);
      expect(res.body.message).toBe('Tạo xử lý ca thi thành công');
      const evt = await studentSse.wait('SUSPENSION');
      const rows = await f.db.examSessionHandling.findMany({ where: { examSessionId: s.examSessionId, studentId: s2.studentId } });

      expect(rows).toHaveLength(1);
      expect(rows[0].createdBy).toBe(gv01);
      expect(rows[0].createdAt).toBeInstanceOf(Date);
      expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: e2.examAttemptId } })).status).toBe('COMPLETED');
      expect(evt.type).toBe('SUSPENSION');
    } finally {
      await studentSse.close();
    }
  });

  it('IT-MON004-04: Mã lượt trên đường dẫn không tồn tại → hoàn tác quyết định, 404, sinh viên không nhận sự kiện', async () => {
    const { f, s, s2, handlings, e2Row, body } = await base();
    const n = await handlings();
    const studentSse = await openSse(`/exam-sessions/${s.examSessionId}/student-events/${s2.studentId}`, await f.token(s2.username));
    try {
      const res = await f.send('post', handlingUrl('00000000-0000-4000-8000-000000000000'), 'gv01', body({ type: 'STOP_FOR_SESSION_TRANSFER' }));
      await sleep(800);
      expect({ http: res.status, message: res.body.message }).toEqual({ http: 404, message: 'Không tìm thấy dữ liệu' });
      expect(await handlings()).toBe(n);
      expect((await e2Row()).status).toBe('IN_PROGRESS');
      expect(studentSse.events).toHaveLength(0);
    } finally {
      await studentSse.close();
    }
  });

  it('IT-MON004-05: Danh sách quyết định lọc theo ca thi, mã sinh viên, loại xử lý', async () => {
    const { f, set, s, gv01 } = await base();
    const [a, b, c] = f.students;
    const other = await f.session(set.examSetId);
    const mk = (sessionId: string, studentId: string, type: string) =>
      f.db.examSessionHandling.create({ data: { examSessionId: sessionId, studentId, type: type as any, reason: 'ITMON ' + type, createdBy: gv01 } });
    for (const [st, type] of [[a, 'WARNING'], [b, 'WARNING'], [c, 'WARNING'], [a, 'REPRIMAND'], [b, 'SUSPENSION'], [c, 'STOP_FOR_SESSION_TRANSFER']] as const) await mk(s.examSessionId, st.studentId, type);
    await mk(other.examSessionId, a.studentId, 'WARNING');
    await mk(other.examSessionId, b.studentId, 'REPRIMAND');

    const warn = listData(await f.http('get', `/exam-session-handlings?examSessionId=${s.examSessionId}&type=WARNING`, 'gv01'));
    expect(warn.items).toHaveLength(3);
    expect(warn.items.every((x: any) => x.examSessionId === s.examSessionId && x.type === 'WARNING')).toBe(true);

    const byStudent = listData(await f.http('get', `/exam-session-handlings?studentCode=${b.studentCode}&limit=100`, 'gv01'));
    const dbB = await f.db.examSessionHandling.count({ where: { student: { studentCode: { contains: b.studentCode, mode: 'insensitive' } } } });
    expect(byStudent.items.length).toBe(dbB);
    expect(byStudent.items.every((x: any) => x.studentCode === b.studentCode)).toBe(true);

    const expel = await f.http('get', '/exam-session-handlings?type=EXPEL', 'gv01');
    expect(expel.status).toBe(400);
    for (const x of warn.items) for (const k of ['reason', 'type', 'studentCode', 'examSessionCode', 'teacherName', 'createdAt']) expect(x[k]).toBeTruthy();
  });

  it('IT-MON004-06: Sau quyết định đình chỉ, sinh viên không lưu nháp / nộp bài được nữa', async () => {
    const { f, s, s2, e2, body, set } = await base();
    const studentSse = await openSse(`/exam-sessions/${s.examSessionId}/student-events/${s2.studentId}`, await f.token(s2.username));
    try {
      ok(await f.send('post', handlingUrl(e2.examAttemptId), 'gv01', body({ reason: 'Vi phạm quy chế' })));
      await studentSse.wait('SUSPENSION');
      expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: e2.examAttemptId } })).status).toBe('COMPLETED');
    } finally {
      await studentSse.close();
    }
    const q1 = set.exams[0].questionIds[0];
    const draft = await f.send('post', '/exam-attempts/draft', s2.username, { examSessionId: s.examSessionId, changes: [{ questionId: q1, answer: 'A' }] });
    const submit = await f.send('post', `/exam-attempts/${s.examSessionId}/submit`, s2.username, { answers: [{ questionId: q1, answer: 'A' }] });

    expect({
      draftRejected: draft.status >= 400,
      draftStoredInRedis: await f.redis.exists(draftKey(s.examSessionId, s2.studentId)),
      submit: { http: submit.status, message: submit.body.message },
      results: await f.db.result.count({ where: { examAttemptId: e2.examAttemptId } }),
    }).toEqual({ draftRejected: true, draftStoredInRedis: 0, submit: { http: 404, message: MSG.SAFE }, results: 0 });
  });

  it('IT-MON004-07: Dữ liệu quyết định không hợp lệ bị từ chối 400, không lưu, không đổi trạng thái', async () => {
    const { f, s, e2, handlings, e2Row, body } = await base();
    const n = await handlings();
    const { examSessionId: _drop, ...noSession } = body({ type: 'WARNING' });
    const cases: Array<[string, string, Record<string, any>]> = [
      ['a: reason chỉ khoảng trắng', e2.examAttemptId, body({ reason: ' ', type: 'WARNING' })],
      ['b: type=EXPEL', e2.examAttemptId, body({ type: 'EXPEL' })],
      ['c: studentId=abc', e2.examAttemptId, body({ studentId: 'abc', type: 'WARNING' })],
      ['d: thiếu examSessionId', e2.examAttemptId, noSession],
      ['e: examAttemptId=abc', 'abc', body({ type: 'WARNING' })],
    ];
    const observed = [];
    for (const [label, attemptId, payload] of cases) {
      const res = await f.send('post', handlingUrl(attemptId), 'gv01', payload);
      observed.push({ label, http: res.status });
    }
    expect(observed).toEqual(cases.map(([label]) => ({ label, http: 400 })));
    expect(await handlings()).toBe(n);
    expect((await e2Row()).status).toBe('IN_PROGRESS');
    void s;
  });

  it('IT-MON004-08: Ca thi không IN_PROGRESS → 400; người lập không phải giám thị được phân công → 403', async () => {
    const { f, set, s, s2, e2 } = await base();
    const s3 = f.students[2];
    const paused = await f.session(set.examSetId, { status: 'PAUSE' });
    const finished = await f.session(set.examSetId, { status: 'FINISHED' });
    const ePaused = await f.attempt(paused.examSessionId, s3, set.exams[0].examId);
    const eFinished = await f.attempt(finished.examSessionId, s3, set.exams[0].examId);
    const payload = (sessionId: string, studentId: string) => ({ studentId, examSessionId: sessionId, reason: 'Nhắc nhở', type: 'WARNING' });
    const count = () => f.db.examSessionHandling.count({ where: { examSessionId: { in: [s.examSessionId, paused.examSessionId, finished.examSessionId] } } });
    const before = await count();

    const a = await f.send('post', handlingUrl(ePaused.examAttemptId), 'gv01', payload(paused.examSessionId, s3.studentId));
    const b = await f.send('post', handlingUrl(eFinished.examAttemptId), 'gv01', payload(finished.examSessionId, s3.studentId));
    const c = await f.send('post', handlingUrl(e2.examAttemptId), 'gv02', payload(s.examSessionId, s2.studentId));
    const d = await f.send('post', handlingUrl(e2.examAttemptId), 'admin', payload(s.examSessionId, s2.studentId));

    expect([a, b, c, d].map((r) => ({ http: r.status, message: r.body.message }))).toEqual([
      { http: 400, message: MSG.SAFE }, { http: 400, message: MSG.SAFE }, { http: 403, message: MSG.SAFE }, { http: 403, message: MSG.SAFE },
    ]);
    expect(await count()).toBe(before);
  });

  it('IT-MON004-09: Sinh viên không có lượt trong ca bị từ chối 404', async () => {
    const { f, s, e2, handlings, e2Row } = await base();
    const s9 = f.students[3];
    const n = await handlings();
    const res = await f.send('post', handlingUrl(e2.examAttemptId), 'gv01', { studentId: s9.studentId, examSessionId: s.examSessionId, reason: 'Sử dụng tài liệu', type: 'WARNING' });
    expect({ http: res.status, message: res.body.message }).toEqual({ http: 404, message: 'Thí sinh không thuộc ca thi này' });
    expect(await handlings()).toBe(n);
    expect((await e2Row()).status).toBe('IN_PROGRESS');
  });

  it('IT-MON004-10: Đình chỉ phải chốt kết quả: COMPLETED, end_time, đúng 1 bản ghi results (chính sách điểm cần thống nhất)', async () => {
    const { f, s, s2, e2, body, set } = await base();
    const key = await f.draft(s.examSessionId, s2, set.exams[0].questionIds.map((questionId) => ({ questionId, answer: 'A' })));

    ok(await f.send('post', handlingUrl(e2.examAttemptId), 'gv01', body()));
    const row = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: e2.examAttemptId } });

    expect({
      status: row.status,
      endTimeSet: row.endTime !== null,
      results: await f.db.result.count({ where: { examAttemptId: e2.examAttemptId } }),
    }).toEqual({ status: 'COMPLETED', endTimeSet: true, results: 1 });
    // Ghi nhận cho chính sách đình chỉ (BR-MON-004-07): số student_answers và bản nháp còn lại.
    console.info('IT-MON004-10 student_answers:', await f.db.studentAnswer.count({ where: { examAttemptId: e2.examAttemptId } }), '| draft key exists:', await f.redis.exists(key));
  });
});
