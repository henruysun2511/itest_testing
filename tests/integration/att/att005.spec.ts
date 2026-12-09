import { randomUUID } from 'node:crypto';
import { answerKey, draftKey, ok, sleep, useAttFixture } from './att.helper';

const submitUrl = (sid: string) => `/exam-attempts/${sid}/submit`;

describe('ATT005 - Integration: Nộp bài thi', () => {
  const fixture = useAttFixture();

  async function base(spec: Record<string, any> = {}, sessionExtra: Record<string, any> = {}) {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'], layout: [[3]], ...spec }]);
    const s = await f.session(set.examSetId, sessionExtra);
    return { f, s, exam: set.exams[0], set };
  }

  it('IT-ATT005-01: Nộp bài cập nhật exam_attempts/results/student_answers, báo giám thị, xóa nháp', async () => {
    const { f, s, exam } = await base({ layout: [[2]] });
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId);
    const key = await f.draft(s.examSessionId, sv, [{ questionId: exam.questionIds[0], answer: 'B' }]);
    const [q1, q2] = exam.questionIds;
    const sse = await f.sse(s.examSessionId);
    try {
      const res = await f.send('post', submitUrl(s.examSessionId), sv.username, { answers: [{ questionId: q1, answer: 'B' }, { questionId: q2, answer: ['A', 'C'] }] });
      const data = ok(res);
      const event = await sse.wait('STUDENT_SUBMITTED');
      await sleep(500);

      expect(res.body.message).toBe('Nộp bài thành công');
      for (const k of ['totalScore', 'totalCorrect', 'totalQuestions', 'maxScore', 'percent', 'parts']) expect(data).toHaveProperty(k);
      const row = await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } });
      expect(row.status).toBe('COMPLETED');
      expect(row.endTime).not.toBeNull();
      expect(await f.db.result.count({ where: { examAttemptId: att.examAttemptId } })).toBe(1);
      expect(await f.db.studentAnswer.count({ where: { examAttemptId: att.examAttemptId } })).toBe(2);
      expect(event.data.studentId).toBe(sv.studentId);
      expect(await f.redis.exists(key)).toBe(0);
    } finally {
      await sse.close();
    }
  });

  it('IT-ATT005-02: Nộp bài đồng thời / lặp lại chỉ ghi nhận 1 lần, không lỗi 500', async () => {
    const { f, s, exam } = await base();
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId);
    await f.token(sv.username);
    const answers = exam.questionIds.map((questionId) => ({ questionId, answer: 'A' }));

    const concurrent = await Promise.all([1, 2].map(() => f.send('post', submitUrl(s.examSessionId), sv.username, { answers })));
    const third = await f.send('post', submitUrl(s.examSessionId), sv.username, { answers });
    const statuses = [...concurrent, third].map((r) => r.status);

    expect(statuses.filter((x) => x >= 500)).toEqual([]);
    expect(concurrent.map((r) => r.status).filter((x) => x < 300)).toHaveLength(1);
    expect(third.status).toBeGreaterThanOrEqual(400);
    expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status).toBe('COMPLETED');
    const results = await f.db.result.findMany({ where: { examAttemptId: att.examAttemptId } });
    expect(results).toHaveLength(1);
    expect((results[0].scoreDetail as any).totalScore).toBe(3);
    expect(await f.db.studentAnswer.count({ where: { examAttemptId: att.examAttemptId } })).toBe(3);
  });

  it('IT-ATT005-03: Lỗi DB khi tạo kết quả phải hoàn tác toàn bộ (BR-ATT-005-03), nộp lại thành công', async () => {
    const { f, s, exam } = await base();
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId);
    const answers = exam.questionIds.map((questionId) => ({ questionId, answer: 'A' }));
    const removeTrigger = await f.failOn('results', 'INSERT', 'exam_attempt_id', att.examAttemptId);

    const first = await f.send('post', submitUrl(s.examSessionId), sv.username, { answers });
    const afterFail = {
      status: first.status,
      message: first.body.message,
      attempt: (await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status,
      results: await f.db.result.count({ where: { examAttemptId: att.examAttemptId } }),
      studentAnswers: await f.db.studentAnswer.count({ where: { examAttemptId: att.examAttemptId } }),
    };
    await removeTrigger();
    const second = await f.send('post', submitUrl(s.examSessionId), sv.username, { answers });

    expect(afterFail).toEqual({ status: 500, message: 'Hệ thống lỗi khi nộp bài.', attempt: 'IN_PROGRESS', results: 0, studentAnswers: 0 });
    ok(second);
    expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status).toBe('COMPLETED');
    expect(await f.db.result.count({ where: { examAttemptId: att.examAttemptId } })).toBe(1);
  });

  it('IT-ATT005-04: Điểm nhất quán giữa đáp án từ Redis và từ DB, giữa hai mã đề', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'], layout: [[3], [2]] }]);
    const exam = set.exams[0];
    // Tạo ca qua API để backend tự ghi cache đáp án exam:{examId}:answers đúng định dạng thật.
    const code = f.prefix + '-' + randomUUID().slice(0, 8);
    ok(await f.send('post', '/exam-sessions', 'admin', { examSessionCode: code, examSetId: set.examSetId, date: new Date(Date.now() + 86400000).toISOString(), room: 'P.A101', duration: 90, isCameraRequired: false }));
    const s = await f.db.examSession.update({ where: { examSessionCode: code }, data: { status: 'IN_PROGRESS', date: new Date(Date.now() - 600000) } });
    expect(await f.redis.exists(answerKey(exam.examId))).toBe(1);
    const [a, b] = f.students;
    for (const [st, examCode] of [[a, '101'], [b, '102']] as const) {
      await f.register(s.examSessionId, st);
      await f.attempt(s.examSessionId, st, exam.examId, { examCode });
    }
    const answers = exam.questionIds.slice(0, 3).map((questionId) => ({ questionId, answer: 'A' }));

    const scoreA = ok(await f.send('post', submitUrl(s.examSessionId), a.username, { answers }));
    await f.redis.del(answerKey(exam.examId));
    const scoreB = ok(await f.send('post', submitUrl(s.examSessionId), b.username, { answers: [...answers].reverse() }));

    expect(scoreB).toEqual(scoreA);
    expect(scoreA).toMatchObject({ totalScore: 3, totalCorrect: 3, totalQuestions: 5 });
  });

  it('IT-ATT005-05: Câu tự luận có tệp đính kèm lưu file_urls; kết quả NOT_GRADED (phần API)', async () => {
    const { f, s, exam } = await base({ hasEssay: true, types: { 3: 'ESSAY' } });
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, exam.examId);
    const pdf = 'https://res.cloudinary.com/demo/raw/upload/itatt/bai.pdf';
    const [q1, q2, q5] = exam.questionIds;

    ok(await f.send('post', submitUrl(s.examSessionId), sv.username, {
      answers: [{ questionId: q1, answer: 'A' }, { questionId: q2, answer: 'B' }, { questionId: q5, answer: 'Nội dung', fileUrls: [pdf] }],
    }));

    const essay = await f.db.studentAnswer.findUniqueOrThrow({ where: { examAttemptId_questionId: { examAttemptId: att.examAttemptId, questionId: q5 } } });
    expect(essay.fileUrls).toContain(pdf);
    expect((await f.db.result.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status).toBe('NOT_GRADED');
  });

  it('IT-ATT005-06: Bài nộp sau khi hết giờ phải bị từ chối hoặc đánh dấu nộp muộn (chính sách cần chốt)', async () => {
    const { f, s, exam } = await base({ layout: [[2]] }, { duration: 1, date: new Date(Date.now() - 4 * 60000) });
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const started = new Date(Date.now() - 3 * 60000 - 5000);
    const att = await f.attempt(s.examSessionId, sv, exam.examId, { startTime: started, lastResumedAt: started, consumedTime: 0 });
    const [q1, q2] = exam.questionIds;

    const res = await f.send('post', submitUrl(s.examSessionId), sv.username, { answers: [{ questionId: q1, answer: 'A' }, { questionId: q2, answer: 'B' }] });

    // Không có trường đánh dấu nộp muộn trong schema → chỉ chấp nhận cách "từ chối".
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status).toBe('IN_PROGRESS');
    expect(await f.db.result.count({ where: { examAttemptId: att.examAttemptId } })).toBe(0);
  });

  it('IT-ATT005-07: Sinh viên không được thu bài (403); giám thị thu bài 2 thí sinh từ bản nháp', async () => {
    const { f, s, exam } = await base();
    const [a, b, c] = f.students;
    const atts: any[] = [];
    for (const [st, status] of [[a, 'IN_PROGRESS'], [b, 'DISCONNECTED']] as const) {
      await f.register(s.examSessionId, st);
      atts.push(await f.attempt(s.examSessionId, st, exam.examId, { status }));
      await f.draft(s.examSessionId, st, exam.questionIds.map((questionId) => ({ questionId, answer: 'A' })));
    }
    const body = { studentCodes: [a.studentCode, b.studentCode], studentIds: [a.studentId, b.studentId] };
    const sse = await f.sse(s.examSessionId);
    try {
      const byStudent = await f.send('post', `/exam-attempts/${s.examSessionId}/force-submit/selected`, c.username, body);
      expect(byStudent.status).toBe(403);
      for (const att of atts) {
        expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status).toBe(att.status);
      }

      const byTeacher = await f.send('post', `/exam-attempts/${s.examSessionId}/force-submit/selected`, 'gv01', body);
      const data = ok(byTeacher);
      expect(byTeacher.body.message).toBe('Thu bài thành công');
      expect(data.map((x: any) => x.studentId).sort()).toEqual([a.studentId, b.studentId].sort());
      for (const x of data) expect(x.score).toHaveProperty('totalScore');
      await sleep(500);
      for (const att of atts) {
        expect((await f.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: att.examAttemptId } })).status).toBe('COMPLETED');
        expect(await f.db.result.count({ where: { examAttemptId: att.examAttemptId } })).toBe(1);
        expect(await f.db.studentAnswer.count({ where: { examAttemptId: att.examAttemptId } })).toBe(3);
      }
      expect(sse.events.filter((e) => e.type === 'TEACHER_COLLECTED')).toHaveLength(2);
      for (const st of [a, b]) expect(await f.redis.exists(draftKey(s.examSessionId, st.studentId))).toBe(0);
    } finally {
      await sse.close();
    }
  });
});
