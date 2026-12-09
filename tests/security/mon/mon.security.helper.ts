import { useAttFixture, AttFixture } from '../../integration/att/att.helper';
import { SecurityEvidence } from '@helpers/security/evidence.helper';
export { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
export const useSecurityMon = () => useAttFixture('SECMON');
export const evidence = (id: string) => new SecurityEvidence(id, 'mon');
export async function setup(f: AttFixture, camera = false) {
  const set = await f.set([{codes:['101'],layout:[[1]]}]);
  const s = await f.session(set.examSetId,{isCameraRequired:camera});
  const [a,b] = f.students;
  await f.register(s.examSessionId,a); await f.register(s.examSessionId,b);
  const own = await f.attempt(s.examSessionId,a,set.exams[0].examId,{status:'IN_PROGRESS',warningCount:0});
  const victim = await f.attempt(s.examSessionId,b,set.exams[0].examId,{status:'IN_PROGRESS',warningCount:0});
  return {s,a,b,own,victim};
}
export async function snapshot(f: AttFixture,id:string) {
  return {attempt:await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:id}}),
    frauds:await f.db.fraudDetail.findMany({where:{examAttemptId:id},orderBy:{fraudDetailId:'asc'}})};
}
