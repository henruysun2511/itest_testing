import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { denied, ok } from '../ses/ses.helper';
import { results, TEACHER, useResFixture } from './res.helper';

describe('RES005 - Integration: Kết quả cá nhân và đối chiếu bảng điểm', () => {
  const fixture = useResFixture();

  it('IT-RES005-01: Kết quả của tôi theo JWT và thời gian bắt đầu lượt thi', async () => {
    const f = fixture();
    const exam = await f.exam(false);
    const student = await f.student();
    const noResults = await f.student();
    const other = await f.student();

    const cases = [
      { status: 'PUBLISHED', totalScore: 7, start: new Date('2026-11-20T08:05:00Z') },
      { status: 'NOT_GRADED', totalScore: 6, start: new Date('2026-11-20T08:30:00Z') },
      { status: 'PUBLISHED', totalScore: 9, start: new Date('2026-11-20T08:15:00Z') },
    ] as const;
    for (const { status, totalScore, start } of cases) {
      const session = await f.activeSession(exam);
      await f.resultFor(session, exam, student, status, { totalScore, maxScore: 10 }, start);
    }
    await f.resultFor(await f.activeSession(exam), exam, other, 'PUBLISHED');

    const rows = await f.db.result.findMany({
      where: { examAttempt: { studentId: student.studentId } },
      include: { examAttempt: { include: { examSession: true } } },
      orderBy: { examAttempt: { startTime: 'desc' } },
    });
    expect(rows).toHaveLength(3);
    const data = ok(await (await f.http('get', results + '/me', student.username)).req);
    expect(data).toMatchObject(rows.map(({ resultId, scoreDetail, status, examAttempt }) => ({
      resultId, scoreDetail, status, studentId: student.studentId, studentCode: student.studentCode,
      examSessionCode: examAttempt.examSession.examSessionCode,
      date: examAttempt.examSession.date.toISOString(),
    })));
    const empty = await (await f.http('get', results + '/me', noResults.username)).req;
    expect(ok(empty)).toEqual([]);
    expect(empty.body.message).toBe('Lấy kết quả theo thí sinh thành công');
  });

  it('IT-RES005-02: Admin và giảng viên bị từ chối truy xuất kết quả cá nhân', async () => {
    const f = fixture();
    await f.seedResults(12);
    for (const user of [SEED_ACCOUNTS.ADMIN, TEACHER]) {
      const res = await (await f.http('get', results + '/me', user)).req;
      denied(res);
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Yêu cầu không hợp lệ hoặc không được phép truy cập');
      expect(res.body.data).toBeNull();
    }
  });

  it('IT-RES005-04: Bảng điểm chỉ chứa kết quả công bố theo thứ tự mã sinh viên', async () => {
    const f = fixture();
    const exam = await f.exam(false);
    const session = await f.activeSession(exam);
    const students = [];
    for (let i = 0; i < 12; i++) students.push(await f.student());
    for (const [index, student] of students.reverse().entries()) {
      await f.resultFor(session, exam, student, [1, 8].includes(index) ? 'NOT_GRADED' : 'PUBLISHED', { totalScore: index / 2 });
    }
    const { examSessionId, examSessionCode } = session;
    const published = await f.db.result.findMany({
      where: { status: 'PUBLISHED', examAttempt: { examSessionId } },
      include: { examAttempt: { include: { student: { include: { account: { include: { profile: true } } } } } } },
      orderBy: { examAttempt: { student: { studentCode: 'asc' } } },
    });
    expect(published).toHaveLength(10);
    expect(await f.db.result.count({ where: { status: 'NOT_GRADED', examAttempt: { examSessionId } } })).toBe(2);
    expect(await f.scores(session)).toMatchObject(published.map(({ resultId, status, scoreDetail, examAttempt }) => ({
      resultId, status, examSessionCode, courseId: exam.courseId, studentCode: examAttempt.student.studentCode,
      fullName: examAttempt.student.account.profile?.fullName, totalScore: (scoreDetail as { totalScore: number }).totalScore,
    })));
  });
});
