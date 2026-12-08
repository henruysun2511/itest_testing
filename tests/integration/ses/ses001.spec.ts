import { randomUUID } from 'node:crypto';
import { api, answerKey, denied, ok, useFixture } from './ses.helper';

describe('SES001 - Integration: Tạo ca thi', () => {
  const fixture = useFixture();
  it('IT-SES001-01: Tạo ca thi, phân công giám thị và cache đáp án', async () => {
    const f = fixture();
    const set = await f.set();
    const body = f.body(set.examSetId, 'CREATE', { teacherIds: [f.teacher, f.teacher, f.otherTeacher], isCameraRequired: true });
    const before = Date.now();
    const res = await (await f.http('post', api)).req.send(body);
    const data = ok(res);
    expect(res.body.message).toBe('Tạo ca thi thành công');
    const row = await f.db.examSession.findUniqueOrThrow({ where: { examSessionCode: body.examSessionCode } });
    expect(row).toMatchObject({ examSessionId: data.examSessionId, status: 'NOT_STARTED', isLocked: false, createdBy: f.admin });
    const teachers = await f.db.examSessionTeacher.findMany({ where: { examSessionId: row.examSessionId } });
    expect(teachers.map(t => t.teacherId).sort()).toEqual([f.teacher, f.otherTeacher].sort());
    for (const exam of set.exams) {
      const raw = await f.redis.get(answerKey(exam.examId));
      expect(JSON.parse(raw)).toEqual(expect.arrayContaining([expect.objectContaining({ questionId: exam.questionId, correctAnswer: ['A'], points: 2 })]));
      const ttl = await f.redis.ttl(answerKey(exam.examId));
      const expiry = Date.parse(body.date) + (body.duration + 120) * 60000;
      expect(ttl).toBeGreaterThanOrEqual(Math.floor((expiry - Date.now()) / 1000) - 2);
      expect(ttl).toBeLessThanOrEqual(Math.floor((expiry - before) / 1000) + 2);
    }
  });
  it('IT-SES001-02: Từ chối mã ca thi trùng', async () => {
    const f = fixture();
    const set = await f.set();
    const body = f.body(set.examSetId, 'DUP');
    ok(await (await f.http('post', api)).req.send(body));
    const row = await f.db.examSession.findUniqueOrThrow({ where: { examSessionCode: body.examSessionCode } });
    const res = await (await f.http('post', api)).req.send({ ...body, room: 'P.B202' });
    denied(res);
    expect(res.body.message).toMatch(/đã|trùng|tồn tại/i);
    expect(await f.db.examSession.findMany({ where: { examSessionCode: body.examSessionCode } })).toEqual([row]);
  });
  it('IT-SES001-03: Tạo hàng loạt không hợp lệ phải từ chối toàn bộ', async () => {
    const f = fixture();
    const valid = await f.set(1);
    const empty = await f.set(0);
    const cases = [
      [f.body(valid.examSetId, 'B1'), f.body(valid.examSetId, 'B2', { duration: 0, room: '' })],
      [f.body(valid.examSetId, 'B3'), f.body(empty.examSetId, 'B4')],
    ];
    const observations = [];
    for (const rows of cases) {
      const res = await (await f.http('post', api + '/bulk')).req.send(rows);
      observations.push({ rejected: res.status >= 400 && res.body.success === false, message: res.body.message, count: await f.db.examSession.count({ where: { examSessionCode: { in: rows.map(x => x.examSessionCode) } } }) });
    }
    expect(observations).toEqual([{ rejected: true, message: expect.any(String), count: 0 }, { rejected: true, message: expect.stringContaining(empty.examSetId), count: 0 }]);
  });
  it('IT-SES001-04: Rollback khi phân công giám thị lỗi khóa ngoại', async () => {
    const f = fixture();
    const set = await f.set(1);
    const ghost = randomUUID();
    const body = f.body(set.examSetId, 'FK', { teacherIds: [ghost] });
    const res = await (await f.http('post', api)).req.send(body);
    denied(res);
    expect(res.body.message).toContain('Dữ liệu liên quan không tồn tại');
    expect(await f.db.examSession.count({ where: { examSessionCode: body.examSessionCode } })).toBe(0);
    expect(await f.db.examSessionTeacher.count({ where: { teacherId: ghost } })).toBe(0);
  });
});
