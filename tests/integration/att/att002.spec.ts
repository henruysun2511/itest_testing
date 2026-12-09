import request from 'supertest';
import { openSse } from '../ses/ses.sse';
import { MSG, draftKey, findKeys, ok, orderOf, sleep, useAttFixture } from './att.helper';

const MEDIA = {
  jpg: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  mp3: 'https://res.cloudinary.com/demo/video/upload/dog.mp3',
  mp4: 'https://res.cloudinary.com/demo/video/upload/dog.mp4',
};

describe('ATT002 - Integration: Hiển thị nội dung đề', () => {
  const fixture = useAttFixture();

  it('IT-ATT002-01: Cấu trúc đề trả về khớp phần/nhóm/câu trong DB (3 phần, 6 nhóm, 30 câu)', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[5, 5], [5, 5], [5, 5]], types: { 5: 'ESSAY', 10: 'FILL_IN_THE_BLANK' } }]);
    const exam = set.exams[0];
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);

    const data = ok(await f.join(s.examSessionId, sv.username));
    const parts = data.examDetail.parts;
    const groups = parts.flatMap((p: any) => p.questionGroup);
    const questions = groups.flatMap((g: any) => g.questions);

    expect(data.examDetail.examCode).toBe('101');
    expect(parts.map((p: any) => p.partIndex)).toEqual([1, 2, 3]);
    expect(groups).toHaveLength(6);
    expect(questions).toHaveLength(30);
    const dbCount = await f.db.question.count({ where: { group: { part: { examId: exam.examId } } } });
    expect(dbCount).toBe(30);
    expect(new Set(questions.map((q: any) => q.questionId))).toEqual(new Set(exam.questionIds));
    for (const q of questions) {
      for (const key of ['questionId', 'questionNumber', 'questionType', 'content', 'options']) expect(q).toHaveProperty(key);
      if (q.questionType === 'ESSAY' || q.questionType === 'FILL_IN_THE_BLANK') expect(q.options).toBeNull();
    }
  });

  it('IT-ATT002-02: Phản hồi API và SSE cho thí sinh không lộ correctAnswer / points', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[3]] }]);
    const exam = set.exams[0];
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    // Rút gọn thời gian ghi SSE (sheet: 2 phút) xuống trong suốt thời gian thao tác của sinh viên.
    const studentSse = await openSse(`/exam-sessions/${s.examSessionId}/student-events/${sv.studentId}`, await f.token(sv.username));
    try {
      const bodies = [
        (await f.join(s.examSessionId, sv.username)).body,
        (await f.http('get', `/exams/${exam.examId}/detail`, sv.username)).body,
        (await f.http('get', `/exam-attempts/exam-sessions/${s.examSessionId}/me`, sv.username)).body,
      ];
      await sleep(1000);
      const leaks = [...bodies, ...studentSse.events].flatMap((b, i) => findKeys(b, ['correctAnswer', 'points', 'answers']).map((p) => `#${i} ${p}`));
      expect(leaks).toEqual([]);
    } finally {
      await studentSse.close();
    }
  });

  it('IT-ATT002-03: Nháp lưu qua API được khôi phục khi vào lại', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[5]] }]);
    const [q1, , , , q5] = set.exams[0].questionIds;
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    const att = await f.attempt(s.examSessionId, sv, set.exams[0].examId);

    ok(await f.send('post', '/exam-attempts/draft', sv.username, { examSessionId: s.examSessionId, changes: [{ questionId: q1, answer: 'B' }, { questionId: q5, answer: ['A', 'C'] }] }));
    const hash = await f.redis.hgetall(draftKey(s.examSessionId, sv.studentId));
    expect(Object.keys(hash).sort()).toEqual([`qid:${q1}`, `qid:${q5}`].sort());
    expect(JSON.parse(hash[`qid:${q1}`]).answer).toBe('B');
    expect(JSON.parse(hash[`qid:${q5}`]).answer).toEqual(['A', 'C']);

    await f.db.examAttempt.update({ where: { examAttemptId: att.examAttemptId }, data: { status: 'DISCONNECTED' } });
    const data = ok(await f.join(s.examSessionId, sv.username));
    expect(data.cachedSubmission.answers).toEqual(expect.arrayContaining([
      expect.objectContaining({ questionId: q1, answer: 'B' }),
      expect.objectContaining({ questionId: q5, answer: ['A', 'C'] }),
    ]));
  });

  it('IT-ATT002-04: API chi tiết đề (tải lại trang) trả cùng thứ tự với lúc vào thi (AC-ATT-002-05)', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101', '102'], layout: [[4, 4], [4, 4]] }]);
    const exam = set.exams[0];
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    // Lượt đã nhận mã '102' (đề đã đảo); vào lại để lấy đúng thứ tự của lượt.
    await f.attempt(s.examSessionId, sv, exam.examId, { status: 'DISCONNECTED', examCode: '102' });

    const joined = ok(await f.join(s.examSessionId, sv.username));
    expect(joined.examDetail.examCode).toBe('102');
    const detail = ok(await f.http('get', `/exams/${exam.examId}/detail`, sv.username));

    expect(orderOf(detail.parts)).toEqual(orderOf(joined.examDetail.parts));
  });

  it('IT-ATT002-05: Media của phần và nhóm được trả về đầy đủ và truy cập được', async () => {
    const f = fixture();
    const set = await f.set([{ codes: ['101'], layout: [[1, 1]], partMedia: [[MEDIA.jpg]], groupMedia: [[[MEDIA.mp3], [MEDIA.mp4]]] }]);
    const s = await f.session(set.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);

    const data = ok(await f.join(s.examSessionId, sv.username));
    const part = data.examDetail.parts[0];
    const groupMedia = Object.fromEntries(part.questionGroup.map((g: any) => [g.groupIndex, g.mediaUrls]));

    expect(part.mediaUrls).toEqual([MEDIA.jpg]);
    expect(groupMedia).toEqual({ 1: [MEDIA.mp3], 2: [MEDIA.mp4] });
    for (const [url, type] of [[MEDIA.jpg, 'image/jpeg'], [MEDIA.mp3, 'audio/mpeg'], [MEDIA.mp4, 'video/mp4']]) {
      const head = await request(url).head('').timeout({ response: 10000, deadline: 15000 });
      expect(head.status).toBe(200);
      expect(String(head.headers['content-type'])).toMatch(new RegExp('^' + type));
    }
  });

  it('IT-ATT002-06: Sinh viên không lấy được đề ngoài lượt làm bài của mình; mã không tồn tại trả 404', async () => {
    const f = fixture();
    const own = await f.set([{ codes: ['101'] }]);
    const other = await f.set([{ codes: ['201'] }]);
    const s = await f.session(own.examSetId);
    await f.session(other.examSetId);
    const sv = f.students[0];
    await f.register(s.examSessionId, sv);
    ok(await f.join(s.examSessionId, sv.username));

    const foreign = await f.http('get', `/exams/${other.exams[0].examId}/detail`, sv.username);
    expect([403, 404]).toContain(foreign.status);
    expect(foreign.body.data?.parts).toBeUndefined();

    const missingExam = await f.http('get', '/exams/00000000-0000-0000-0000-000000000000/detail', sv.username);
    expect(missingExam.status).toBe(404);
    expect(missingExam.body.message).toBe(MSG.SAFE);

    const missingSession = await f.join('11111111-1111-1111-1111-111111111111', sv.username);
    expect(missingSession.status).toBe(404);
    expect(missingSession.body.message).toBe(MSG.SAFE);
    expect(missingSession.body.data?.examDetail).toBeUndefined();
  });
});
