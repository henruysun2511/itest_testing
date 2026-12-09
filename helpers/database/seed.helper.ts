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
  SEED_GROUP_IDS,
  SEED_PASSWORD,
  SEED_SESSIONS,
} from './seed.constants';

dotenv.config({ path: path.resolve(__dirname, '../../.env.test') });

const { hash } = require('../../../itest_backend/node_modules/bcrypt') as {
  hash: (data: string | Buffer, saltOrRounds: string | number) => Promise<string>;
};

export interface SeedManifest {
  roles: Record<string, string>;
  departments: Record<string, string>;
  courseId: string;
  accounts: Record<string, string>;
  students: Record<string, string>;
  teachers: Record<string, string>;
  examSetId: string;
  exams: Record<string, string>;
  questions: Record<string, string>;
  sessions: Record<string, string>;
  attempts: Record<string, string>;
  results: Record<string, string>;
}

export function assertTestDatabaseUrl(url = process.env.DATABASE_URL): string {
  if (!url) throw new Error('DATABASE_URL is required');
  const dbName = new URL(url).pathname.replace(/^\//, '').toLowerCase();
  if (!/(test|itest)/.test(dbName)) {
    throw new Error(`Refusing to operate on non-test database: ${dbName}`);
  }
  return url;
}

export async function seedTestData(): Promise<SeedManifest> {
  assertTestDatabaseUrl();
  const prisma = new PrismaClient();
  const password = await hash(SEED_PASSWORD, 10);

  try {
    return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Roles
      const roles: Record<string, string> = {};
      for (const roleName of ['ADMIN', 'TEACHER', 'STUDENT']) {
        const role = await tx.role.upsert({
          where: { roleName },
          create: { roleName },
          update: { deletedAt: null },
        });
        roles[roleName] = role.roleId;
      }

      // 2. Departments & Course
      const deptCntt = await tx.department.upsert({
        where: { name: SEED_DEPARTMENTS.CNTT },
        create: { name: SEED_DEPARTMENTS.CNTT },
        update: {},
      });
      const deptOther = await tx.department.upsert({
        where: { name: SEED_DEPARTMENTS.OTHER },
        create: { name: SEED_DEPARTMENTS.OTHER },
        update: {},
      });
      const departments = {
        [SEED_DEPARTMENTS.CNTT]: deptCntt.departmentId,
        [SEED_DEPARTMENTS.OTHER]: deptOther.departmentId,
      };

      const course = await tx.course.upsert({
        where: { name: SEED_COURSES.MAIN },
        create: { name: SEED_COURSES.MAIN, departmentId: deptCntt.departmentId },
        update: { departmentId: deptCntt.departmentId },
      });

      // 3. Accounts, Profiles, Teachers, Students
      const people = [
        { username: SEED_ACCOUNTS.ADMIN, role: 'ADMIN', fullName: 'Test Administrator', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.TEACHER_1, role: 'TEACHER', fullName: 'Test Teacher One', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.TEACHER_2, role: 'TEACHER', fullName: 'Test Teacher Two', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.TEACHER_UNASSIGNED, role: 'TEACHER', fullName: 'Test Teacher Unassigned', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.STUDENT_1, role: 'STUDENT', fullName: 'Test Student One', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.STUDENT_2, role: 'STUDENT', fullName: 'Test Student Two', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.STUDENT_3, role: 'STUDENT', fullName: 'Test Student Three', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.STUDENT_4, role: 'STUDENT', fullName: 'Test Student Four', status: 'ACTIVE' as const, withProfile: true, deptId: deptCntt.departmentId },
        { username: SEED_ACCOUNTS.STUDENT_OTHER_DEPT, role: 'STUDENT', fullName: 'Test Student Other Dept', status: 'ACTIVE' as const, withProfile: true, deptId: deptOther.departmentId },
        { username: SEED_ACCOUNTS.STUDENT_INACTIVE, role: 'STUDENT', fullName: 'Test Student Inactive', status: 'INACTIVE' as const, withProfile: false, deptId: deptCntt.departmentId },
      ];

      const accounts: Record<string, string> = {};
      const students: Record<string, string> = {};
      const teachers: Record<string, string> = {};

      for (const p of people) {
        const account = await tx.account.upsert({
          where: { username: p.username },
          create: {
            username: p.username,
            password,
            type: 'LOCAL',
            email: `${p.username}@itest.local`,
            status: p.status,
            roleId: roles[p.role],
          },
          update: {
            password,
            status: p.status,
            roleId: roles[p.role],
            deletedAt: null,
          },
        });
        accounts[p.username] = account.accountId;

        if (p.withProfile) {
          await tx.profile.upsert({
            where: { accountId: account.accountId },
            create: { accountId: account.accountId, fullName: p.fullName },
            update: { fullName: p.fullName },
          });
        }

        if (p.role === 'STUDENT') {
          const st = await tx.student.upsert({
            where: { studentCode: p.username.toUpperCase() },
            create: {
              accountId: account.accountId,
              studentCode: p.username.toUpperCase(),
              departmentId: p.deptId,
              enrollmentYear: 2025,
            },
            update: { accountId: account.accountId, departmentId: p.deptId },
          });
          students[p.username] = st.studentId;
        }

        if (p.role === 'TEACHER') {
          const tc = await tx.teacher.upsert({
            where: { teacherCode: p.username.toUpperCase() },
            create: {
              accountId: account.accountId,
              teacherCode: p.username.toUpperCase(),
              departmentId: p.deptId,
            },
            update: { accountId: account.accountId, departmentId: p.deptId },
          });
          teachers[p.username] = tc.teacherId;
        }
      }

      // 4. TeacherCourse
      for (const teacherId of Object.values(teachers)) {
        await tx.teacherCourse.upsert({
          where: { teacherId_courseId: { teacherId, courseId: course.courseId } },
          create: { teacherId, courseId: course.courseId },
          update: {},
        });
      }

      // 5. ExamSet & Exams
      const examSet = await tx.examSet.upsert({
        where: { name_courseId: { name: SEED_EXAM_SET_NAME, courseId: course.courseId } },
        create: { name: SEED_EXAM_SET_NAME, courseId: course.courseId, createdBy: accounts[SEED_ACCOUNTS.ADMIN] },
        update: { createdBy: accounts[SEED_ACCOUNTS.ADMIN], deletedAt: null },
      });

      const examAccepted = await tx.exam.upsert({
        where: { title: SEED_EXAMS.ACCEPTED },
        create: {
          title: SEED_EXAMS.ACCEPTED,
          examCodes: ['A01', 'B01'],
          objectKey: 'itest-seed/exam-accepted.pdf',
          examSetId: examSet.examSetId,
          createdBy: accounts[SEED_ACCOUNTS.ADMIN],
          status: 'ACCEPTED',
          hasEssay: true,
        },
        update: {
          examCodes: ['A01', 'B01'],
          examSetId: examSet.examSetId,
          createdBy: accounts[SEED_ACCOUNTS.ADMIN],
          status: 'ACCEPTED',
          hasEssay: true,
          deletedAt: null,
        },
      });

      const examPending = await tx.exam.upsert({
        where: { title: SEED_EXAMS.PENDING },
        create: {
          title: SEED_EXAMS.PENDING,
          examCodes: ['P01'],
          objectKey: 'itest-seed/exam-pending.pdf',
          examSetId: examSet.examSetId,
          createdBy: accounts[SEED_ACCOUNTS.TEACHER_1],
          status: 'PENDING',
        },
        update: { status: 'PENDING', deletedAt: null },
      });

      const examRejected = await tx.exam.upsert({
        where: { title: SEED_EXAMS.REJECTED },
        create: {
          title: SEED_EXAMS.REJECTED,
          examCodes: ['R01'],
          objectKey: 'itest-seed/exam-rejected.pdf',
          examSetId: examSet.examSetId,
          createdBy: accounts[SEED_ACCOUNTS.TEACHER_1],
          status: 'REJECTED',
        },
        update: { status: 'REJECTED', deletedAt: null },
      });

      const examSoftDeleted = await tx.exam.upsert({
        where: { title: SEED_EXAMS.SOFT_DELETED },
        create: {
          title: SEED_EXAMS.SOFT_DELETED,
          examCodes: ['D01'],
          objectKey: 'itest-seed/exam-deleted.pdf',
          examSetId: examSet.examSetId,
          createdBy: accounts[SEED_ACCOUNTS.ADMIN],
          status: 'PENDING',
          deletedAt: new Date('2025-01-01T00:00:00Z'),
        },
        update: { deletedAt: new Date('2025-01-01T00:00:00Z') },
      });

      // 6. Parts, QuestionGroups, Questions (all 5 types), QuestionAnswers
      const part1 = await tx.part.upsert({
        where: { examId_partIndex: { examId: examAccepted.examId, partIndex: 1 } },
        create: { examId: examAccepted.examId, partIndex: 1, content: 'Part 1: Objective Questions', mediaUrls: [] },
        update: { content: 'Part 1: Objective Questions' },
      });
      const part2 = await tx.part.upsert({
        where: { examId_partIndex: { examId: examAccepted.examId, partIndex: 2 } },
        create: { examId: examAccepted.examId, partIndex: 2, content: 'Part 2: Essay Questions', mediaUrls: [] },
        update: { content: 'Part 2: Essay Questions' },
      });

      const group1 = await tx.questionGroup.upsert({
        where: { groupId: SEED_GROUP_IDS.PART_1 },
        create: { groupId: SEED_GROUP_IDS.PART_1, partId: part1.partId, groupIndex: 1, instruction: 'Objective group', mediaUrls: [] },
        update: { partId: part1.partId, instruction: 'Objective group' },
      });
      const group2 = await tx.questionGroup.upsert({
        where: { groupId: SEED_GROUP_IDS.PART_2 },
        create: { groupId: SEED_GROUP_IDS.PART_2, partId: part2.partId, groupIndex: 1, instruction: 'Essay group', mediaUrls: [] },
        update: { partId: part2.partId, instruction: 'Essay group' },
      });

      const questionSpecs = [
        { key: 'q1', groupId: group1.groupId, num: 1, type: 'SINGLE_CHOICE' as const, content: '1 + 1 = ?', options: ['1', '2', '3', '4'], correct: ['2'], points: 1 },
        { key: 'q2', groupId: group1.groupId, num: 2, type: 'MULTIPLE_CHOICE' as const, content: 'Select even numbers', options: ['1', '2', '3', '4'], correct: ['2', '4'], points: 2 },
        { key: 'q3', groupId: group1.groupId, num: 3, type: 'TRUE_FALSE' as const, content: '2 is a prime number', options: ['TRUE', 'FALSE'], correct: ['TRUE'], points: 1 },
        { key: 'q4', groupId: group1.groupId, num: 4, type: 'FILL_IN_THE_BLANK' as const, content: 'Capital of Vietnam is ___', options: [], correct: ['Ha Noi'], points: 1 },
        { key: 'q5', groupId: group2.groupId, num: 5, type: 'ESSAY' as const, content: 'Explain ACID properties in databases.', options: [], correct: [], points: 5 },
      ];

      const questions: Record<string, string> = {};
      for (const qs of questionSpecs) {
        const q = await tx.question.upsert({
          where: { groupId_questionNumber: { groupId: qs.groupId, questionNumber: qs.num } },
          create: { groupId: qs.groupId, questionNumber: qs.num, questionType: qs.type, content: qs.content, options: qs.options },
          update: { questionType: qs.type, content: qs.content, options: qs.options },
        });
        questions[qs.key] = q.questionId;

        await tx.questionAnswer.upsert({
          where: { questionId: q.questionId },
          create: { examId: examAccepted.examId, questionId: q.questionId, correctAnswer: qs.correct, points: qs.points },
          update: { examId: examAccepted.examId, correctAnswer: qs.correct, points: qs.points },
        });
      }

      // 7. ExamSessions & ExamSessionTeachers
      const sessionDefs = [
        { code: SEED_SESSIONS.NOT_STARTED, status: 'NOT_STARTED' as const, date: '2030-01-01T09:00:00Z', locked: false, camera: false },
        { code: SEED_SESSIONS.IN_PROGRESS, status: 'IN_PROGRESS' as const, date: '2020-01-01T09:00:00Z', locked: false, camera: false },
        { code: SEED_SESSIONS.PAUSE, status: 'PAUSE' as const, date: '2020-01-02T09:00:00Z', locked: false, camera: false },
        { code: SEED_SESSIONS.FINISHED, status: 'FINISHED' as const, date: '2020-01-03T09:00:00Z', locked: false, camera: false },
        { code: SEED_SESSIONS.LOCKED, status: 'NOT_STARTED' as const, date: '2030-01-02T09:00:00Z', locked: true, camera: false },
        { code: SEED_SESSIONS.CAMERA_REQUIRED, status: 'IN_PROGRESS' as const, date: '2020-01-04T09:00:00Z', locked: false, camera: true },
      ];

      const sessions: Record<string, string> = {};
      for (const sd of sessionDefs) {
        const s = await tx.examSession.upsert({
          where: { examSessionCode: sd.code },
          create: {
            examSessionCode: sd.code,
            examSetId: examSet.examSetId,
            date: new Date(sd.date),
            room: 'SEED-ROOM',
            duration: 60,
            status: sd.status,
            isCameraRequired: sd.camera,
            isLocked: sd.locked,
            createdBy: accounts[SEED_ACCOUNTS.ADMIN],
          },
          update: {
            examSetId: examSet.examSetId,
            date: new Date(sd.date),
            status: sd.status,
            isCameraRequired: sd.camera,
            isLocked: sd.locked,
          },
        });
        sessions[sd.code] = s.examSessionId;
      }

      for (const tUser of [SEED_ACCOUNTS.TEACHER_1, SEED_ACCOUNTS.TEACHER_2]) {
        for (const sCode of [SEED_SESSIONS.IN_PROGRESS, SEED_SESSIONS.CAMERA_REQUIRED]) {
          await tx.examSessionTeacher.upsert({
            where: { examSessionId_teacherId: { examSessionId: sessions[sCode], teacherId: teachers[tUser] } },
            create: { examSessionId: sessions[sCode], teacherId: teachers[tUser] },
            update: {},
          });
        }
      }

      // 8. ExamRegistrations
      const notStartedRegs = [
        { u: SEED_ACCOUNTS.STUDENT_1, name: 'Test Student One', status: 'REGISTERED' as const, face: 'PASSED' as const, granted: true },
        { u: SEED_ACCOUNTS.STUDENT_2, name: 'Test Student Two', status: 'BLOCKED' as const, face: null, granted: false },
        { u: SEED_ACCOUNTS.STUDENT_3, name: 'Test Student Three', status: 'BANNED' as const, face: null, granted: false },
        { u: SEED_ACCOUNTS.STUDENT_4, name: 'Test Student Four', status: 'CANCELLED' as const, face: null, granted: false },
      ];
      for (const [i, r] of notStartedRegs.entries()) {
        await tx.examRegistration.upsert({
          where: { studentCode_examSessionId: { studentCode: r.u.toUpperCase(), examSessionId: sessions[SEED_SESSIONS.NOT_STARTED] } },
          create: {
            studentCode: r.u.toUpperCase(),
            fullName: r.name,
            examSessionId: sessions[SEED_SESSIONS.NOT_STARTED],
            status: r.status,
            candidateNumber: `CAND-NS-${i + 1}`,
            faceVerificationResult: r.face,
            isAccessGranted: r.granted,
          },
          update: { status: r.status, faceVerificationResult: r.face, isAccessGranted: r.granted },
        });
      }

      const inProgressRegs = [
        { u: SEED_ACCOUNTS.STUDENT_1, name: 'Test Student One', status: 'REGISTERED' as const, face: 'PASSED' as const, granted: true },
        { u: SEED_ACCOUNTS.STUDENT_2, name: 'Test Student Two', status: 'REGISTERED' as const, face: null, granted: false },
        { u: SEED_ACCOUNTS.STUDENT_3, name: 'Test Student Three', status: 'REGISTERED' as const, face: 'FAILED' as const, granted: false },
        { u: SEED_ACCOUNTS.STUDENT_4, name: 'Test Student Four', status: 'REGISTERED' as const, face: 'PASSED' as const, granted: true },
      ];
      for (const [i, r] of inProgressRegs.entries()) {
        await tx.examRegistration.upsert({
          where: { studentCode_examSessionId: { studentCode: r.u.toUpperCase(), examSessionId: sessions[SEED_SESSIONS.IN_PROGRESS] } },
          create: {
            studentCode: r.u.toUpperCase(),
            fullName: r.name,
            examSessionId: sessions[SEED_SESSIONS.IN_PROGRESS],
            status: r.status,
            candidateNumber: `CAND-IP-${i + 1}`,
            faceVerificationResult: r.face,
            isAccessGranted: r.granted,
          },
          update: { status: r.status, faceVerificationResult: r.face, isAccessGranted: r.granted },
        });
      }

      // 9. ExamAttempts, StudentAnswers, FraudDetails, ExamSessionHandlings, Results, ResultGradings
      const attemptSpecs = [
        { key: 'sv1_in_progress', student: SEED_ACCOUNTS.STUDENT_1, session: SEED_SESSIONS.IN_PROGRESS, status: 'IN_PROGRESS' as const, warnings: 1 },
        { key: 'sv2_pause', student: SEED_ACCOUNTS.STUDENT_2, session: SEED_SESSIONS.IN_PROGRESS, status: 'PAUSE' as const, warnings: 0 },
        { key: 'sv3_disconnected', student: SEED_ACCOUNTS.STUDENT_3, session: SEED_SESSIONS.IN_PROGRESS, status: 'DISCONNECTED' as const, warnings: 1 },
        { key: 'sv4_completed', student: SEED_ACCOUNTS.STUDENT_4, session: SEED_SESSIONS.IN_PROGRESS, status: 'COMPLETED' as const, warnings: 2 },
        { key: 'sv1_finished', student: SEED_ACCOUNTS.STUDENT_1, session: SEED_SESSIONS.FINISHED, status: 'COMPLETED' as const, warnings: 0 },
      ];

      const attempts: Record<string, string> = {};
      for (const as of attemptSpecs) {
        const att = await tx.examAttempt.upsert({
          where: { studentId_examSessionId: { studentId: students[as.student], examSessionId: sessions[as.session] } },
          create: {
            studentId: students[as.student],
            examSessionId: sessions[as.session],
            examId: examAccepted.examId,
            examCode: 'A01',
            status: as.status,
            warningCount: as.warnings,
            ip: '127.0.0.1',
            endTime: as.status === 'COMPLETED' ? new Date('2020-01-01T10:00:00Z') : null,
          },
          update: { status: as.status, warningCount: as.warnings },
        });
        attempts[as.key] = att.examAttemptId;
      }

      // StudentAnswers
      await tx.studentAnswer.upsert({
        where: { examAttemptId_questionId: { examAttemptId: attempts.sv1_in_progress, questionId: questions.q1 } },
        create: { examAttemptId: attempts.sv1_in_progress, questionId: questions.q1, answerText: '2', fileUrls: [] },
        update: { answerText: '2' },
      });
      await tx.studentAnswer.upsert({
        where: { examAttemptId_questionId: { examAttemptId: attempts.sv4_completed, questionId: questions.q1 } },
        create: { examAttemptId: attempts.sv4_completed, questionId: questions.q1, answerText: '2', fileUrls: [] },
        update: { answerText: '2' },
      });
      await tx.studentAnswer.upsert({
        where: { examAttemptId_questionId: { examAttemptId: attempts.sv4_completed, questionId: questions.q3 } },
        create: { examAttemptId: attempts.sv4_completed, questionId: questions.q3, answerText: 'FALSE', fileUrls: [] },
        update: { answerText: 'FALSE' },
      });

      // FraudDetails
      const frauds = [
        { id: SEED_FIXED_IDS.FRAUD_TAB, attemptId: attempts.sv1_in_progress, type: 'TAB_SWITCHING' as const },
        { id: SEED_FIXED_IDS.FRAUD_NO_FACE, attemptId: attempts.sv1_in_progress, type: 'NO_FACE_DETECTED' as const },
        { id: SEED_FIXED_IDS.FRAUD_FACE_MISMATCH, attemptId: attempts.sv3_disconnected, type: 'FACE_MISMATCH' as const },
      ];
      for (const f of frauds) {
        await tx.fraudDetail.upsert({
          where: { fraudDetailId: f.id },
          create: { fraudDetailId: f.id, examAttemptId: f.attemptId, fraudType: f.type },
          update: { examAttemptId: f.attemptId, fraudType: f.type },
        });
      }

      // ExamSessionHandlings
      const handlings = [
        { id: SEED_FIXED_IDS.HANDLING_WARNING, studentId: students[SEED_ACCOUNTS.STUDENT_1], type: 'WARNING' as const, reason: 'Seed warning' },
        { id: SEED_FIXED_IDS.HANDLING_SUSPENSION, studentId: students[SEED_ACCOUNTS.STUDENT_4], type: 'SUSPENSION' as const, reason: 'Seed suspension' },
      ];
      for (const h of handlings) {
        await tx.examSessionHandling.upsert({
          where: { examSessionHandlingId: h.id },
          create: {
            examSessionHandlingId: h.id,
            studentId: h.studentId,
            examSessionId: sessions[SEED_SESSIONS.IN_PROGRESS],
            createdBy: accounts[SEED_ACCOUNTS.TEACHER_1],
            type: h.type,
            reason: h.reason,
          },
          update: { type: h.type, reason: h.reason },
        });
      }

      // Results & ResultGradings
      const resPublished = await tx.result.upsert({
        where: { examAttemptId: attempts.sv4_completed },
        create: { examAttemptId: attempts.sv4_completed, status: 'PUBLISHED', scoreDetail: { objectiveScore: 1, essayScore: 4, total: 5 } },
        update: { status: 'PUBLISHED', scoreDetail: { objectiveScore: 1, essayScore: 4, total: 5 } },
      });
      const resNotGraded = await tx.result.upsert({
        where: { examAttemptId: attempts.sv1_finished },
        create: { examAttemptId: attempts.sv1_finished, status: 'NOT_GRADED', scoreDetail: { objectiveScore: 1 } },
        update: { status: 'NOT_GRADED', scoreDetail: { objectiveScore: 1 } },
      });

      await tx.resultGrading.upsert({
        where: { resultId_teacherId_role: { resultId: resPublished.resultId, teacherId: teachers[SEED_ACCOUNTS.TEACHER_1], role: 'REVIEWER' } },
        create: { resultId: resPublished.resultId, teacherId: teachers[SEED_ACCOUNTS.TEACHER_1], role: 'REVIEWER', status: 'COMPLETED', totalScore: 4, comment: 'Good' },
        update: { status: 'COMPLETED', totalScore: 4 },
      });
      await tx.resultGrading.upsert({
        where: { resultId_teacherId_role: { resultId: resPublished.resultId, teacherId: teachers[SEED_ACCOUNTS.TEACHER_2], role: 'FINAL_APPROVER' } },
        create: { resultId: resPublished.resultId, teacherId: teachers[SEED_ACCOUNTS.TEACHER_2], role: 'FINAL_APPROVER', status: 'COMPLETED', totalScore: 5, comment: 'Approved' },
        update: { status: 'COMPLETED', totalScore: 5 },
      });
      await tx.resultGrading.upsert({
        where: { resultId_teacherId_role: { resultId: resNotGraded.resultId, teacherId: teachers[SEED_ACCOUNTS.TEACHER_1], role: 'REVIEWER' } },
        create: { resultId: resNotGraded.resultId, teacherId: teachers[SEED_ACCOUNTS.TEACHER_1], role: 'REVIEWER', status: 'ASSIGNED' },
        update: { status: 'ASSIGNED' },
      });

      // 10. Setting singleton & AuditLogs
      await tx.setting.upsert({
        where: { singleton: true },
        create: { singleton: true, logo: 'https://mock.itest.local/logo.png' },
        update: {},
      });

      const retentionDate = new Date('2030-01-01T00:00:00Z');
      await tx.auditLog.upsert({
        where: { logId: SEED_FIXED_IDS.AUDIT_SUCCESS },
        create: { logId: SEED_FIXED_IDS.AUDIT_SUCCESS, accountId: accounts[SEED_ACCOUNTS.ADMIN], action: 'SEED_CREATE', entityName: 'ExamSession', status: 'SUCCESS', retentionDate },
        update: { status: 'SUCCESS' },
      });
      await tx.auditLog.upsert({
        where: { logId: SEED_FIXED_IDS.AUDIT_FAILED },
        create: { logId: SEED_FIXED_IDS.AUDIT_FAILED, accountId: accounts[SEED_ACCOUNTS.ADMIN], action: 'SEED_UPDATE', entityName: 'Exam', status: 'FAILED', retentionDate },
        update: { status: 'FAILED' },
      });

      return {
        roles,
        departments,
        courseId: course.courseId,
        accounts,
        students,
        teachers,
        examSetId: examSet.examSetId,
        exams: {
          accepted: examAccepted.examId,
          pending: examPending.examId,
          rejected: examRejected.examId,
          softDeleted: examSoftDeleted.examId,
        },
        questions,
        sessions,
        attempts,
        results: {
          published: resPublished.resultId,
          notGraded: resNotGraded.resultId,
        },
      };
    });
  } finally {
    await prisma.$disconnect();
  }
}
