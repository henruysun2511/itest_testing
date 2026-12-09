import { denied, ok } from '../exm/exm.helper';
import { createExamBody, examApi, useQstFixture } from './qst.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

describe('QST002 - Integration: Tạo và duyệt đề', () => {
  const fixture = useQstFixture();

  it('IT-QST002-01: Tạo đề ghi nhất quán exam, parts, groups, questions, answers và trạng thái', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-created`, 2);
    const result = ok(await f.http('post', examApi).send(body));
    f.examIds.push(result.examId);
    const exam = await f.db.exam.findUniqueOrThrow({ where: { examId: result.examId } });
    const parts = await f.db.part.findMany({ where: { examId: result.examId }, include: { questionGroup: { include: { questions: true } } } });
    const answers = await f.db.questionAnswer.findMany({ where: { examId: result.examId } });
    expect(exam).toMatchObject({ title: body.title, examSetId: set.examSetId, status: 'ACCEPTED', createdBy: f.adminId });
    expect(parts).toHaveLength(1); expect(parts[0].questionGroup).toHaveLength(1);
    expect(parts[0].questionGroup[0].questions).toHaveLength(2); expect(answers).toHaveLength(2);
    f.questionIds.push(...parts[0].questionGroup[0].questions.map(q => q.questionId));
  });

  it('IT-QST002-02: Lỗi cấu trúc phát sinh sau khi bắt đầu tạo được rollback toàn giao dịch', async () => {
    const f = fixture(); const set = await f.set();
    const body = createExamBody(set.examSetId, `${f.namespace}-rollback`, 1);
    body.answers = [{ questionNumber: 99, correctAnswer: ['A'], points: 1, partIndex: 1 }];
    const before = await f.db.exam.count();
    denied(await f.http('post', examApi).send(body));
    expect(await f.db.exam.count()).toBe(before);
    expect(await f.db.exam.findFirst({ where: { title: body.title } })).toBeNull();
  });

  it('IT-QST002-03: Tiêu đề đề trùng bị unique constraint chặn', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-duplicate`, 1);
    const first = ok(await f.http('post', examApi).send(body)); f.examIds.push(first.examId);
    const before = await f.db.exam.count({ where: { title: body.title } });
    denied(await f.http('post', examApi).send(body));
    expect(await f.db.exam.count({ where: { title: body.title } })).toBe(before);
  });

  it('IT-QST002-04: Đề giảng viên tạo ở trạng thái chờ và admin duyệt cập nhật PostgreSQL', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-teacher`, 1);
    const result = ok(await f.http('post', examApi, SEED_ACCOUNTS.TEACHER_1).send(body)); f.examIds.push(result.examId);
    expect(await f.db.exam.findUniqueOrThrow({ where: { examId: result.examId } })).toMatchObject({ status: 'PENDING' });
    ok(await f.http('patch', `${examApi}/${result.examId}`).send({ status: 'ACCEPTED' }));
    expect(await f.db.exam.findUniqueOrThrow({ where: { examId: result.examId } })).toMatchObject({ status: 'ACCEPTED' });
  });

  const fault = process.env.SES_DB_FAULT === 'yes' ? it : it.skip;
  fault('IT-QST002-05: PostgreSQL lỗi giữa giao dịch không để lại exam dở dang', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-db-fault`, 1);
    const req = f.http('post', examApi);
    const counts = async () => Promise.all([f.db.exam.count(), f.db.part.count(), f.db.questionGroup.count(), f.db.question.count(), f.db.questionAnswer.count()]);
    const before = await counts();
    await f.rejectExamWrite(set.examSetId, 'parts', async () => denied(await req.send(body)));
    expect(await counts()).toEqual(before);
    expect(await f.db.exam.findFirst({ where: { title: body.title } })).toBeNull();
  }, 90000);

  it('IT-QST002-06: Đáp án theo partIndex và questionNumber gắn đúng câu hỏi', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-answer-map`, 2);
    body.answers = [
      { questionNumber: 1, correctAnswer: ['B'], points: 3, partIndex: 1 },
      { questionNumber: 2, correctAnswer: ['A'], points: 4, partIndex: 1 }
    ];
    const result = ok(await f.http('post', examApi).send(body)); f.examIds.push(result.examId);
    const rows = await f.db.questionAnswer.findMany({ where: { examId: result.examId }, include: { question: true } });
    expect(rows).toHaveLength(2);
    expect(rows.map(row => ({ n: row.question.questionNumber, answer: row.correctAnswer, points: row.points }))).toEqual([
      { n: 1, answer: ['B'], points: 3 }, { n: 2, answer: ['A'], points: 4 }
    ]);
    f.questionIds.push(...rows.map(row => row.questionId));
  });
});
