import { SecurityEvidence } from "@helpers/security/evidence.helper";
import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import type { ExmFixture } from "../../integration/exm/exm.helper";
import { randomUUID } from "node:crypto";
export {
  useFixture as useSecurityExm,
  api,
  examApi,
} from "../../integration/exm/exm.helper";
export const evidence = (id: string) => new SecurityEvidence(id, "exm");

export async function createOtherStudentAttempt(f: ExmFixture, examId: string) {
  const student = await f.db.student.findFirstOrThrow({
    where: { account: { username: SEED_ACCOUNTS.STUDENT_2 } },
  });
  const exam = await f.db.exam.findUniqueOrThrow({
    where: { examId },
    select: { examSetId: true },
  });
  const session = await f.db.examSession.create({
    data: {
      examSessionCode: `${f.namespace}-SEC-${randomUUID().slice(0, 8)}`,
      examSetId: exam.examSetId,
      createdBy: f.adminId,
      date: new Date(Date.now() - 60_000),
      room: "SECURITY-TEST",
      duration: 60,
      isCameraRequired: false,
      status: "IN_PROGRESS",
    },
  });
  f.sessionIds.push(session.examSessionId);
  await f.db.examRegistration.create({
    data: {
      examSessionId: session.examSessionId,
      studentCode: student.studentCode,
      fullName: "Security test student",
      candidateNumber: `${f.namespace}-SEC`,
      isAccessGranted: true,
    },
  });
  return f.db.examAttempt.create({
    data: {
      examSessionId: session.examSessionId,
      studentId: student.studentId,
      examId,
      examCode: "101",
      ip: "127.0.0.1",
    },
  });
}
