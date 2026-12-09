import * as path from 'path';
import * as dotenv from 'dotenv';
import { Prisma, PrismaClient } from '../../../itest_backend/src/generated/prisma/client';
import {
  SEED_ACCOUNTS,
  SEED_COURSES,
  SEED_DEPARTMENTS,
  SEED_EXAMS,
  SEED_EXAM_SET_NAME,
  SEED_FIXED_IDS,
  SEED_SESSIONS,
} from './seed.constants';
import { assertTestDatabaseUrl } from './seed.helper';

dotenv.config({ path: path.resolve(__dirname, '../../.env.test') });

export async function cleanupTestData(): Promise<void> {
  assertTestDatabaseUrl();
  const prisma = new PrismaClient();

  try {
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. AuditLogs
      await tx.auditLog.deleteMany({
        where: { logId: { in: [SEED_FIXED_IDS.AUDIT_SUCCESS, SEED_FIXED_IDS.AUDIT_FAILED] } },
      });

      // 2. ExamSessions (cascade removes registrations, teachers, handlings, attempts, answers, frauds, results, gradings)
      await tx.examSession.deleteMany({
        where: { examSessionCode: { in: Object.values(SEED_SESSIONS) } },
      });

      // 3. Exams & ExamSet (cascade removes parts, groups, questions, answers)
      await tx.exam.deleteMany({
        where: { title: { in: Object.values(SEED_EXAMS) } },
      });
      await tx.examSet.deleteMany({
        where: { name: SEED_EXAM_SET_NAME },
      });

      // 4. Course, Accounts, Students, Teachers, Departments
      await tx.course.deleteMany({
        where: { name: SEED_COURSES.MAIN },
      });
      await tx.account.deleteMany({
        where: { username: { in: Object.values(SEED_ACCOUNTS) } },
      });
      await tx.department.deleteMany({
        where: { name: { in: Object.values(SEED_DEPARTMENTS) } },
      });
    });
  } finally {
    await prisma.$disconnect();
  }
}
