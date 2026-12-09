import { randomUUID } from 'node:crypto';
import { denied, ok } from '../exm/exm.helper';
import { examApi, useQstFixture } from './qst.helper';

describe('QST001 - Integration: Đọc ngân hàng câu hỏi', () => {
  const fixture = useQstFixture();

  it('IT-QST001-01: Chi tiết đề trả cấu trúc phần, nhóm, câu hỏi theo thứ tự DB', async () => {
    const f = fixture(); const set = await f.set();
    const exam = await f.db.exam.create({ data: { examSetId: set.examSetId, title: `${f.namespace}-ordered`, createdBy: f.adminId, status: 'ACCEPTED', examCodes: ['101'], objectKey: 'fixture.pdf', hasEssay: false } });
    f.examIds.push(exam.examId);
    const p2 = await f.db.part.create({ data: { examId: exam.examId, partIndex: 2, content: 'Part two', mediaUrls: [] } });
    const g21 = await f.db.questionGroup.create({ data: { partId: p2.partId, groupIndex: 2, instruction: 'Second group', mediaUrls: [] } });
    const g20 = await f.db.questionGroup.create({ data: { partId: p2.partId, groupIndex: 1, instruction: 'First group', mediaUrls: [] } });
    const p1 = await f.db.part.create({ data: { examId: exam.examId, partIndex: 1, content: 'Part one', mediaUrls: [] } });
    const g1 = await f.db.questionGroup.create({ data: { partId: p1.partId, groupIndex: 1, instruction: 'Default group', mediaUrls: [] } });
    const q3 = await f.db.question.create({ data: { groupId: g21.groupId, questionNumber: 3, content: 'Question three', questionType: 'SINGLE_CHOICE', options: ['A', 'B'] } });
    const q1 = await f.db.question.create({ data: { groupId: g20.groupId, questionNumber: 1, content: 'Question one', questionType: 'SINGLE_CHOICE', options: ['A', 'B'] } });
    const q2 = await f.db.question.create({ data: { groupId: g1.groupId, questionNumber: 2, content: 'Question two', questionType: 'ESSAY', options: [] } });
    f.questionIds.push(q1.questionId, q2.questionId, q3.questionId);
    const data = ok(await (await f.http('get', `${examApi}/${exam.examId}/detail`)));
    expect(data.parts.map((part: any) => part.partIndex)).toEqual([1, 2]);
    expect(data.parts[0].questionGroup.map((group: any) => group.groupIndex)).toEqual([1]);
    expect(data.parts[0].questionGroup[0].questions.map((q: any) => q.questionNumber)).toEqual([2]);
    expect(data.parts[1].questionGroup.map((group: any) => group.groupIndex)).toEqual([1, 2]);
    expect(data.parts[1].questionGroup[0].questions[0].questionId).toBe(q1.questionId);
    expect(data.parts[1].questionGroup[1].questions[0].questionId).toBe(q3.questionId);
  });

  it('IT-QST001-02: Mã đề không tồn tại trả lỗi chuẩn', async () => {
    const f = fixture();
    denied(await (await f.http('get', `${examApi}/${randomUUID()}/detail`)));
  });

  it('IT-QST001-03: Đề xóa mềm không được trả qua API detail', async () => {
    const f = fixture(); const set = await f.set(); const seeded = await f.exam(set.examSetId);
    await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { deletedAt: new Date() } });
    denied(await (await f.http('get', `${examApi}/${seeded.exam.examId}/detail`)));
  });

  it('IT-QST001-04: Media ở cấp phần và nhóm giữ đúng vị trí trong detail', async () => {
    const f = fixture(); const set = await f.set(); const seeded = await f.exam(set.examSetId);
    const partUrls = [`https://media.invalid/${f.namespace}-part.png`];
    const groupUrls = [`https://media.invalid/${f.namespace}-group.mp3`];
    await f.db.part.update({ where: { partId: seeded.part.partId }, data: { mediaUrls: partUrls } });
    await f.db.questionGroup.update({ where: { groupId: seeded.group.groupId }, data: { mediaUrls: groupUrls } });
    const data = ok(await (await f.http('get', `${examApi}/${seeded.exam.examId}/detail`)));
    expect(data.parts[0]).toMatchObject({ mediaUrls: partUrls });
    expect(data.parts[0].questionGroup[0]).toMatchObject({ mediaUrls: groupUrls });
  });

  const fault = process.env.SES_DB_FAULT === 'yes' ? it : it.skip;
  fault('IT-QST001-05: PostgreSQL lỗi khi đọc chi tiết trả lỗi API', async () => {
    const f = fixture(); const set = await f.set(); const seeded = await f.exam(set.examSetId);
    const pending = f.http('get', `${examApi}/${seeded.exam.examId}/detail`);
    const { withDatabasePaused } = await import('../ses/ses.fault');
    await withDatabasePaused(async () => denied(await pending));
  }, 90000);
});
