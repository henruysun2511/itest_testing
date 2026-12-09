import { readFileSync } from 'node:fs';
import { SEED_PASSWORD } from '@helpers/database/seed.constants';
import { observeFaceJob } from '@helpers/integration/face-lifecycle.helper';
import { ok, useFixture } from './sec.helper';
describe('NFR-SEC007 - Integration: Vòng đời ảnh khuôn mặt',()=>{
  const fixture=useFixture();
  const enabled=process.env.FACE_WORKER_INTEGRATION==='yes'?it:it.skip;
  // Run separately for each controlled AI state. Do not count a single outcome as full coverage.
  enabled('IT-SEC007-01: Worker xử lý job và không giữ imageBuffer sau kết thúc',async()=>{
    const f=fixture(),outcome=process.env.SEC_FACE_OUTCOME;
    if(outcome!=='completed'&&outcome!=='failed')throw new Error('Set SEC_FACE_OUTCOME=completed or failed with controlled AI state');
    if(!process.env.SEC_FACE_FILE||!process.env.SEC_FACE_EMBEDDING)throw new Error('Provide dedicated face file and embedding fixtures');
    const embedding=JSON.parse(readFileSync(process.env.SEC_FACE_EMBEDDING,'utf8'));
    expect(Array.isArray(embedding)).toBe(true);expect(embedding).toHaveLength(128);expect(embedding.every(Number.isFinite)).toBe(true);
    const {account,username,studentId,studentCode}=await f.createAccount({suffix:'face',roleName:'STUDENT'});
    await f.db.profile.update({where:{accountId:account.accountId},data:{faceEmbedding:embedding}});
    const {session,exam}=await f.createInProgressSessionWithExam(f.teacherId,studentCode!,true);
    const attempt=await f.db.examAttempt.create({data:{examSessionId:session.examSessionId,studentId:studentId!,examId:exam.examId,examCode:'101',ip:'127.0.0.1',status:'IN_PROGRESS'}});
    await f.token(username,SEED_PASSWORD);
    await observeFaceJob(attempt.examAttemptId,async()=>{
      const res=await (await f.http('post','/exam-attempts/exam-sessions/verify-face',username,SEED_PASSWORD)).req.field('examAttemptId',attempt.examAttemptId).field('occurredAt',new Date().toISOString()).attach('face',process.env.SEC_FACE_FILE!);
      ok(res);expect(res.body.message).toBe('Xác thực khuôn mặt thành công');
    },outcome);
  },90000);
});
