import { denied, ok } from '../exm/exm.helper';
import { createExamBody, examApi, useQstFixture } from './qst.helper';

describe('QST003 - Integration: Lưu và đọc cấu trúc đề', () => {
  const fixture = useQstFixture();

  it('IT-QST003-01: Lưu xong đọc lại đúng cấu trúc ba cấp qua API detail', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-roundtrip`, 2);
    const created = ok(await f.http('post', examApi).send(body)); f.examIds.push(created.examId);
    const detail = ok(await (await f.http('get', `${examApi}/${created.examId}/detail`)));
    expect(detail.parts).toHaveLength(1);
    expect(detail.parts[0]).toMatchObject({ partIndex: 1, content: 'Part 1' });
    expect(detail.parts[0].questionGroup[0]).toMatchObject({ groupIndex: 1, instruction: 'Select the correct answer' });
    expect(detail.parts[0].questionGroup[0].questions.map((q: any) => q.content)).toEqual(['Question 1', 'Question 2']);
    const ids = detail.parts[0].questionGroup[0].questions.map((q: any) => q.questionId);
    f.questionIds.push(...ids);
    expect(await f.db.questionAnswer.count({ where: { examId: created.examId, questionId: { in: ids } } })).toBe(2);
  });

  it('IT-QST003-02: Câu trùng vị trí bị từ chối và giao dịch rollback', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-duplicate-number`, 2);
    body.parsedJson.parts[0].questionGroups[0].questionIndices = [1, 1];
    const before = await f.db.exam.count();
    denied(await f.http('post', examApi).send(body));
    expect(await f.db.exam.count()).toBe(before);
    expect(await f.db.exam.findFirst({ where: { title: body.title } })).toBeNull();
  });

  it('IT-QST003-03: Nhóm tham chiếu câu không tồn tại trả lỗi và không lưu dữ liệu dở dang', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-bad-group`, 1);
    body.parsedJson.parts[0].questionGroups[0].questionIndices = [7];
    const before = await f.db.exam.count();
    denied(await f.http('post', examApi).send(body));
    expect(await f.db.exam.count()).toBe(before);
    expect(await f.db.exam.findFirst({ where: { title: body.title } })).toBeNull();
  });

  it('IT-QST003-04: Loại câu, lựa chọn và đáp án từ payload được lưu rồi trả lại nhất quán', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-editor-data`, 1);
    body.parsedJson.parts[0].questions[0].questionType = 'MULTIPLE_CHOICE';
    body.parsedJson.parts[0].questions[0].options = [{ label: 'A', text: 'Alpha' }, { label: 'B', text: 'Beta' }];
    body.answers = [{ questionNumber: 1, correctAnswer: ['A', 'B'], points: 2.5, partIndex: 1 }];
    const created = ok(await f.http('post', examApi).send(body)); f.examIds.push(created.examId);
    const detail = ok(await (await f.http('get', `${examApi}/${created.examId}/detail`)));
    const question = detail.parts[0].questionGroup[0].questions[0];
    expect(question).toMatchObject({ questionType: 'MULTIPLE_CHOICE', options: body.parsedJson.parts[0].questions[0].options });
    const answer = await f.db.questionAnswer.findUniqueOrThrow({ where: { questionId: question.questionId } });
    expect(answer).toMatchObject({ correctAnswer: ['A', 'B'], points: 2.5 });
    f.questionIds.push(question.questionId);
  });

  const fault = process.env.SES_DB_FAULT === 'yes' ? it : it.skip;
  fault('IT-QST003-05: Lỗi PostgreSQL khi lưu nhóm rollback toàn bộ đề', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-group-fault`, 1);
    const req = f.http('post', examApi);
    const counts = async () => Promise.all([f.db.exam.count(), f.db.part.count(), f.db.questionGroup.count(), f.db.question.count(), f.db.questionAnswer.count()]);
    const before = await counts();
    await f.rejectExamWrite(set.examSetId, 'question_groups', async () => denied(await req.send(body)));
    expect(await counts()).toEqual(before);
    expect(await f.db.exam.findFirst({ where: { title: body.title } })).toBeNull();
  }, 90000);
});
