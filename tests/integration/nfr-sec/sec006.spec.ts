import { SEED_PASSWORD } from '@helpers/database/seed.constants';
import { ok, useFixture } from './sec.helper';

describe('NFR-SEC006 - Integration: Bảo mật dữ liệu đề thi khi vào thi & khôi phục bài', () => {
  const fixture = useFixture();

  it('IT-SEC006-01: API vào thi và khôi phục bài không tiết lộ đáp án đúng và chỉ trả bản nháp của chính sinh viên', async () => {
    const f = fixture();
    const { username: u1, studentId: s1, studentCode: c1 } = await f.createAccount({ suffix: 'join1', roleName: 'STUDENT' });
    const { studentId: s2 } = await f.createAccount({ suffix: 'join2', roleName: 'STUDENT' });
    const { session, question } = await f.createInProgressSessionWithExam(f.teacherId, c1!);

    const join1 = ok(await (await f.http('post', `/exam-sessions/${session.examSessionId}/join`, u1, SEED_PASSWORD)).req);
    const json1 = JSON.stringify(join1);
    expect(json1).not.toContain('correctAnswer');
    expect(json1).not.toContain('isCorrect');
    expect(json1).not.toContain('"points"');
    expect(join1.examDetail).toBeDefined();

    // Lưu nháp cho sinh viên 1 và sinh viên 2 trong Redis, chuyển lượt sang DISCONNECTED và gọi lại join
    const draftKey1 = `exam:draft:${session.examSessionId}:${s1}`;
    const draftKey2 = `exam:draft:${session.examSessionId}:${s2}`;
    f.trackRedisKey(draftKey1);
    f.trackRedisKey(draftKey2);
    await f.redis.hset(draftKey1, `qid:${question.questionId}`, JSON.stringify({ questionId: question.questionId, answer: '4' }));
    await f.redis.hset(draftKey2, `qid:${question.questionId}`, JSON.stringify({ questionId: question.questionId, answer: 'OTHER_STUDENT' }));

    await f.db.examAttempt.update({
      where: { examAttemptId: join1.examAttemptId },
      data: { status: 'DISCONNECTED' },
    });

    const join2 = ok(await (await f.http('post', `/exam-sessions/${session.examSessionId}/join`, u1, SEED_PASSWORD)).req);
    const json2 = JSON.stringify(join2);
    expect(json2).not.toContain('correctAnswer');
    expect(json2).not.toContain('OTHER_STUDENT');
  });
});
