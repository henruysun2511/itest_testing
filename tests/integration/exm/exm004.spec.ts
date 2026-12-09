import { readFileSync } from 'node:fs';
import { denied, examApi, ok, useFixture } from './exm.helper';

const hasAi = process.env.EXM_AI_INTEGRATION === 'yes';
const ai = hasAi ? it : it.skip;

describe('EXM004 - Integration: Storage, Gemini và duyệt đề', () => {
  const fixture = useFixture();

  ai('IT-EXM004-01: Upload PDF rồi parse qua Gemini trả cấu trúc đề', async () => {
    const f = fixture();
    if (!process.env.EXM_SMALL_PDF) throw new Error('Set EXM_SMALL_PDF to a local integration PDF fixture');
    const file = readFileSync(process.env.EXM_SMALL_PDF);
    const upload = await (await f.http('post', '/storage/exam-pdf-exams')).attach('file', file, { filename: 'integration.pdf', contentType: 'application/pdf' });
    const uploaded = ok(upload);
    const parsed = ok(await (await f.http('post', '/gemini/parse-exam')).send({ signedUrl: uploaded.signedUrl ?? uploaded.url }));
    expect(parsed.parts?.length).toBeGreaterThan(0);
    expect(parsed.parts[0]).toEqual(expect.objectContaining({ partIndex: expect.any(Number), questions: expect.any(Array) }));
  }, 120000);

  ai('IT-EXM004-02: PDF dài được chia đoạn và gộp theo thứ tự', async () => {
    const f = fixture();
    if (!process.env.EXM_LONG_PDF_URL) throw new Error('Set EXM_LONG_PDF_URL to a signed URL for a 20 page fixture');
    const parsed = ok(await (await f.http('post', '/gemini/parse-exam')).send({ signedUrl: process.env.EXM_LONG_PDF_URL }));
    expect(parsed.parts?.length).toBeGreaterThan(0);
    for (const [index, part] of parsed.parts.entries()) expect(part.partIndex).toBe(index + 1);
  }, 180000);

  ai('IT-EXM004-03: Signed URL hết hạn hoặc không tồn tại trả lỗi', async () => {
    const f = fixture();
    if (!process.env.EXM_EXPIRED_PDF_URL) throw new Error('Set EXM_EXPIRED_PDF_URL to an expired signed URL fixture');
    denied(await (await f.http('post', '/gemini/parse-exam')).send({ signedUrl: process.env.EXM_EXPIRED_PDF_URL }));
  }, 60000);

  const aiFault = process.env.EXM_AI_FAULT === 'yes' ? it : it.skip;
  aiFault('IT-EXM004-04: Dịch vụ AI lỗi không phát sinh đề thi', async () => {
    const f = fixture(); const set = await f.set();
    if (!process.env.EXM_AI_FAULT_URL) throw new Error('Set EXM_AI_FAULT_URL to a controlled failing PDF URL');
    const before = await f.db.exam.count();
    denied(await (await f.http('post', '/gemini/parse-exam')).send({ signedUrl: process.env.EXM_AI_FAULT_URL }));
    expect(await f.db.exam.count()).toBe(before);
    expect(set.examSetId).toEqual(expect.any(String));
  }, 120000);

  ai('IT-EXM004-05: Dữ liệu parse được lưu và giữ loại câu hỏi, đáp án', async () => {
    const f = fixture(); const set = await f.set();
    if (!process.env.EXM_PARSED_JSON) throw new Error('Set EXM_PARSED_JSON to a JSON fixture produced by the parser');
    const parsed = JSON.parse(readFileSync(process.env.EXM_PARSED_JSON, 'utf8'));
    const body = {
      title: `${f.namespace}-parsed`, objectKey: `${f.namespace}/parsed.pdf`, examSetId: set.examSetId,
      examCodes: ['101'], hasEssay: parsed.parts.some((p: any) => p.questions?.some((q: any) => q.questionType === 'ESSAY')),
      parsedJson: parsed,
      answers: [{ questionNumber: 1, correctAnswer: ['A'], points: 1, partIndex: 1 }]
    };
    const created = ok(await (await f.http('post', examApi)).send(body)); f.examIds.push(created.examId);
    const detail = ok(await (await f.http('get', `${examApi}/${created.examId}/detail`)));
    expect(detail.parts).toHaveLength(parsed.parts.length);
    expect(detail.parts[0].questionGroup[0].questions[0].questionType).toBe(parsed.parts[0].questions[0].questionType);
    f.questionIds.push(...detail.parts.flatMap((p: any) => p.questionGroup.flatMap((g: any) => g.questions.map((q: any) => q.questionId))));
  });

  it('IT-EXM004-06: Sau khi duyệt đề, có thể tạo ca thi tham chiếu bộ đề', async () => {
    const f = fixture(); const set = await f.set(); const pending = await f.exam(set.examSetId, `${f.namespace}-reviewed`, { status: 'PENDING' });
    ok(await (await f.http('patch', `${examApi}/${pending.exam.examId}`)).send({ status: 'ACCEPTED' }));
    expect(await f.db.exam.findUniqueOrThrow({ where: { examId: pending.exam.examId } })).toMatchObject({ status: 'ACCEPTED' });
    const body = {
      examSessionCode: `${f.namespace}-session`, examSetId: set.examSetId,
      date: new Date(Date.now() + 86400000).toISOString(), room: 'ITEST-EXM', duration: 60,
      isCameraRequired: false, teacherIds: [f.teacherId]
    };
    const created = ok(await (await f.http('post', '/exam-sessions')).send(body));
    f.sessionIds.push(created.examSessionId);
    expect(await f.db.examSession.findUniqueOrThrow({ where: { examSessionId: created.examSessionId } })).toMatchObject({ examSetId: set.examSetId });
  });
});
