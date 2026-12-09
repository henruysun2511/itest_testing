import { denied, ok } from '../ses/ses.helper';
import { withResultWriteFailure } from './res.fault';
import { APPROVER, automaticScore, scoreRoute, TEACHER, useResFixture } from './res.helper';

describe('RES003 - Integration: Công bố kết quả và bảng điểm', () => {
  const fixture = useResFixture();

  it('IT-RES003-01: Đề trắc nghiệm công bố điểm ngay khi nộp', async () => {
    const f = fixture();
    const exam = await f.exam(false);
    const session = await f.activeSession(exam);
    const student = await f.student();
    const { examAttemptId } = await f.attemptFor(session, exam, student, 'IN_PROGRESS');

    const score = ok(await f.submit(session, exam, student));
    expect(score).toEqual(automaticScore);
    const result = await f.db.result.findUniqueOrThrow({ where: { examAttemptId } });
    expect(result).toMatchObject({ status: 'PUBLISHED', scoreDetail: score });
    expect(await f.scores(session)).toEqual([expect.objectContaining({
      resultId: result.resultId, studentCode: student.studentCode, status: 'PUBLISHED', totalScore: score.totalScore,
    })]);
  });

  it('IT-RES003-02: Đề tự luận xuất hiện trên bảng điểm sau khi duyệt cuối', async () => {
    const f = fixture();
    const exam = await f.exam();
    const session = await f.activeSession(exam);
    const student = await f.student();
    const { examAttemptId } = await f.attemptFor(session, exam, student, 'IN_PROGRESS');
    ok(await f.submit(session, exam, student));
    const result = await f.db.result.findUniqueOrThrow({ where: { examAttemptId } });
    expect(result.status).toBe('NOT_GRADED');
    expect(await f.scores(session)).toEqual([]);

    const reviewer = await f.grading(result.resultId, f.teacher, 'REVIEWER', 'GRADING');
    const approver = await f.grading(result.resultId, f.otherTeacher, 'FINAL_APPROVER', 'GRADING');
    ok(await f.grade(exam, reviewer.resultGradingId, TEACHER));
    expect(await f.db.result.findUniqueOrThrow({ where: { examAttemptId } })).toEqual(result);
    expect(await f.scores(session)).toEqual([]);

    ok(await f.grade(exam, approver.resultGradingId, APPROVER));
    const published = await f.db.result.findUniqueOrThrow({ where: { examAttemptId } });
    expect(published).toMatchObject({ status: 'PUBLISHED', scoreDetail: { totalScore: 9.5 } });
    expect(await f.scores(session)).toEqual([expect.objectContaining({
      resultId: result.resultId, studentCode: student.studentCode, status: 'PUBLISHED',
      totalScore: 9.5, scoreDetail: published.scoreDetail,
    })]);
  });

  it('IT-RES003-03: Quyền xem bảng điểm thay đổi theo teacher_courses', async () => {
    const f = fixture();
    const assignedExam = await f.exam(false);
    const otherExam = await f.exam(false, [f.otherTeacher]);
    const assigned = await f.activeSession(assignedExam);
    const other = await f.activeSession(otherExam);
    const student = await f.student();
    const first = await f.resultFor(assigned, assignedExam, student, 'PUBLISHED');
    const second = await f.resultFor(other, otherExam, student, 'PUBLISHED');

    expect(await f.scores(assigned, TEACHER)).toEqual([expect.objectContaining({ resultId: first.resultId })]);
    const res = await (await f.http('get', scoreRoute(other), TEACHER)).req;
    denied(res);
    expect(res.body.message).toBe('Yêu cầu không hợp lệ hoặc không được phép truy cập');
    await f.db.teacherCourse.create({ data: { teacherId: f.teacher, courseId: otherExam.courseId } });
    expect(await f.scores(other, TEACHER)).toEqual([expect.objectContaining({ resultId: second.resultId })]);
  });

  it('IT-RES003-04: Lỗi lưu kết quả không để lại lượt thi hoặc đáp án dở dang', async () => {
    const f = fixture();
    const exam = await f.exam(false);
    const session = await f.activeSession(exam);
    const student = await f.student();
    const attempt = await f.attemptFor(session, exam, student, 'IN_PROGRESS');
    const where = { examAttemptId: attempt.examAttemptId };
    const before = await f.db.studentAnswer.count({ where });
    expect(await f.db.result.count({ where })).toBe(0);

    const res = await withResultWriteFailure(f, { operation: 'INSERT', ...where }, () => f.submit(session, exam, student));
    denied(res);
    expect(res.status).toBe(500);
    expect(res.body.message).toBe('Hệ thống lỗi khi nộp bài.');
    expect(await f.db.examAttempt.findUniqueOrThrow({ where })).toEqual(attempt);
    expect(await f.db.result.count({ where })).toBe(0);
    expect(await f.db.studentAnswer.count({ where })).toBe(before);
  });
});
