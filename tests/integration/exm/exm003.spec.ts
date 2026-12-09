import { randomUUID } from 'node:crypto';
import { denied, examApi, ok, useFixture } from './exm.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

describe('EXM003 - Integration: Nội dung và trạng thái đề thi', () => {
  const fixture = useFixture();

  it('IT-EXM003-01: Nội dung đề của cùng attempt ổn định và đầy đủ', async () => {
    const f = fixture(); const set = await f.set(); const seeded = await f.exam(set.examSetId);
    const attemptId = randomUUID();
    const route = `${examApi}/exam-content`;
    const first = ok(await (await f.http('get', route)).send({ examAttemptId: attemptId, examId: seeded.exam.examId }));
    const second = ok(await (await f.http('get', route)).send({ examAttemptId: attemptId, examId: seeded.exam.examId }));
    expect(first).toEqual(second);
    expect(first.parts).toHaveLength(1);
    expect(first.parts[0].questionGroup[0].questions[0]).toMatchObject({ questionId: seeded.question.questionId, content: seeded.question.content });
  });

  it('IT-EXM003-02: ExamCodes được giữ trên bản ghi và không làm thay đổi ngân hàng câu hỏi', async () => {
    const f = fixture(); const set = await f.set(); const seeded = await f.exam(set.examSetId, `${f.namespace}-multi-code`, { code: '101' });
    await f.db.exam.update({ where: { examId: seeded.exam.examId }, data: { examCodes: ['101', '102'] } });
    const row = await f.db.exam.findUniqueOrThrow({ where: { examId: seeded.exam.examId } });
    expect(row.examCodes).toEqual(['101', '102']);
    const detail = ok(await (await f.http('get', `${examApi}/${seeded.exam.examId}/detail`)));
    expect(detail.parts[0].questionGroup[0].questions[0].questionId).toBe(seeded.question.questionId);
  });

  it('IT-EXM003-03: hasEssay trong bản ghi đề khớp loại câu tự luận', async () => {
    const f = fixture(); const set = await f.set();
    const essay = await f.exam(set.examSetId, `${f.namespace}-essay`, { questionType: 'ESSAY', hasEssay: true });
    const choice = await f.exam(set.examSetId, `${f.namespace}-choice`, { hasEssay: false });
    const student = await f.db.student.findFirstOrThrow({ where: { account: { username: SEED_ACCOUNTS.STUDENT_1 } } });
    const submit = async (examId: string, questionId: string, code: string) => {
      const session = await f.db.examSession.create({ data: {
        examSessionCode: `${f.namespace}-${code}`, examSetId: set.examSetId, createdBy: f.adminId,
        date: new Date(Date.now() - 60000), room: 'ITEST-EXM', duration: 60,
        isCameraRequired: false, status: 'IN_PROGRESS'
      } });
      f.sessionIds.push(session.examSessionId);
      await f.db.examRegistration.create({ data: {
        examSessionId: session.examSessionId, studentCode: student.studentCode,
        fullName: 'Integration student', candidateNumber: code, isAccessGranted: true
      } });
      const attempt = await f.db.examAttempt.create({ data: {
        examSessionId: session.examSessionId, studentId: student.studentId, examId,
        examCode: '101', ip: '127.0.0.1'
      } });
      const response = await (await f.http('post', `/exam-attempts/${session.examSessionId}/submit`, SEED_ACCOUNTS.STUDENT_1))
        .send({ answers: [{ questionId, answer: 'A' }] });
      ok(response);
      return f.db.result.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } });
    };
    const essayResult = await submit(essay.exam.examId, essay.question.questionId, 'ESSAY');
    const choiceResult = await submit(choice.exam.examId, choice.question.questionId, 'CHOICE');
    expect(essayResult.status).toBe('NOT_GRADED');
    expect(choiceResult.status).toBe('PUBLISHED');
  });

  it('IT-EXM003-04: examId không hợp lệ không tạo dữ liệu khi tạo đề bị từ chối', async () => {
    const f = fixture(); const set = await f.set();
    const before = await f.db.exam.count();
    const invalid = {
      title: `${f.namespace}-invalid`, objectKey: `${f.namespace}/file.pdf`, examSetId: set.examSetId,
      examCodes: [''], hasEssay: false,
      parsedJson: { hasParts: true, parts: [{ partIndex: 1, partTitle: 'Part 1', questionType: 'SINGLE_CHOICE', mediaPlaceholders: [], questionGroups: [{ groupInstruction: 'Group', questionIndices: [1] }], questions: [{ questionIndex: 1, questionNumber: 1, questionText: 'Q1', questionType: 'SINGLE_CHOICE', options: [] }] }] },
      answers: []
    };
    denied(await (await f.http('post', examApi)).send({ ...invalid, examCodes: ['101'], parsedJson: { hasParts: true, parts: [{ ...invalid.parsedJson.parts[0], questionGroups: [{ groupInstruction: 'bad', questionIndices: [9] }] }] } }));
    expect(await f.db.exam.count()).toBe(before);
  });

  it('IT-EXM003-05: Đổi trạng thái đề được lưu đúng trong PostgreSQL', async () => {
    const f = fixture(); const set = await f.set(); const seeded = await f.exam(set.examSetId, `${f.namespace}-pending`, { status: 'PENDING' });
    const result = ok(await (await f.http('patch', `${examApi}/${seeded.exam.examId}`)).send({ status: 'ACCEPTED' }));
    expect(result.status).toBe('ACCEPTED');
    expect(await f.db.exam.findUniqueOrThrow({ where: { examId: seeded.exam.examId } })).toMatchObject({ status: 'ACCEPTED' });
    ok(await (await f.http('patch', `${examApi}/${seeded.exam.examId}`)).send({ status: 'REJECTED' }));
    expect(await f.db.exam.findUniqueOrThrow({ where: { examId: seeded.exam.examId } })).toMatchObject({ status: 'REJECTED' });
  });
});
