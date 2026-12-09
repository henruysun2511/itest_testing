import { randomUUID } from 'node:crypto';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import type { ExamSession, GradingStatus, Prisma, ResultGradingRole, ResultStatus } from '../../../../itest_be/src/generated/prisma/client';
import { answerKey, ok, SesFixture } from '../ses/ses.helper';

export const results = '/results';
export const gradings = '/result-gradings';
export const scoreRoute = (session: ExamSession) => `${gradings}/exam-sessions/${session.examSessionCode}/scores`;
export const TEACHER = SEED_ACCOUNTS.TEACHER_1;
export const APPROVER = SEED_ACCOUNTS.TEACHER_2;
export const THIRD_TEACHER = SEED_ACCOUNTS.TEACHER_UNASSIGNED;
export const fileUrls = ['https://example.test/essay-1.pdf', 'https://example.test/essay-2.pdf'];
export const automaticScore = {
  totalScore: 6, totalCorrect: 6, totalQuestions: 8, maxScore: 8, percent: 75,
  parts: [{ partIndex: 1, score: 3, correct: 3, totalQuestions: 4 }, { partIndex: 2, score: 3, correct: 3, totalQuestions: 4 }],
};

type TestStudent = { studentId: string; studentCode: string; username: string; fullName: string };
type TestAnswer = { questionId: string; answer?: string | string[]; fileUrls?: string[] };
type ResExam = Awaited<ReturnType<ResFixture['exam']>>;

export class ResFixture extends SesFixture {
  override prefix = 'ITRES-' + randomUUID().slice(0, 8);
  private studentAccountIds: string[] = [];
  private studentRoleId?: string;
  private studentPassword?: string | null;
  private nextStudent = 0;

  async exam(hasEssay = true, teacherIds = [this.teacher]) {
    const courseId = await this.course(teacherIds);
    const { examSetId } = await this.set(0, courseId);
    const { examId } = await this.db.exam.create({
      data: { examSetId, title: `${this.prefix}-${randomUUID()}`, createdBy: this.admin, status: 'ACCEPTED', examCodes: ['101'], objectKey: this.prefix + '/test.pdf', hasEssay },
    });
    this.keys.add(answerKey(examId));

    const questions = [];
    // Insert part 2 first so the essay retrieval case checks sorting across parts.
    for (const partIndex of [2, 1]) {
      const { groupId } = await this.db.questionGroup.create({
        data: {
          groupIndex: 1, instruction: 'RES integration', mediaUrls: [],
          part: { create: { examId, partIndex, content: 'RES integration', mediaUrls: [] } },
        },
      });
      const first = (partIndex - 1) * 4 + 1;
      for (let number = first; number < first + 4; number++) {
        const multiple = number === 3;
        questions.push(await this.createQuestion(examId, groupId, number, multiple ? 'MULTIPLE_CHOICE' : 'SINGLE_CHOICE', multiple ? ['B', 'D'] : ['A'], 1));
      }
      if (hasEssay) {
        // Part 1 deliberately has the larger question number.
        questions.push(await this.createQuestion(examId, groupId, partIndex === 1 ? 10 : 9, 'ESSAY', [], 2));
      }
    }
    const objective = questions.filter((question) => question.questionType !== 'ESSAY').sort((a, b) => a.questionNumber - b.questionNumber);
    const essays = questions.filter((question) => question.questionType === 'ESSAY').reverse();
    const answers: TestAnswer[] = [
      ...objective.map(({ questionId, questionNumber }) => ({
        questionId, answer: questionNumber === 3 ? ['B', 'D'] : [4, 8].includes(questionNumber) ? 'B' : 'A',
      })),
      ...essays.map(({ questionId }, index) => index === 0 ? { questionId, answer: 'Bài làm tự luận' } : { questionId, fileUrls }),
    ];
    return { examId, examSetId, courseId, essays, answers };
  }

  private async createQuestion(examId: string, groupId: string, questionNumber: number, questionType: Prisma.QuestionCreateInput['questionType'], correctAnswer: string[], points: number) {
    const question = await this.db.question.create({
      data: {
        groupId, questionNumber, questionType, content: `Câu ${questionNumber}`,
        options: correctAnswer.length ? ['A', 'B', 'C', 'D'] : [],
        answers: { create: { examId, correctAnswer, points } },
      },
    });
    this.questionIds.push(question.questionId);
    return question;
  }

  async student(): Promise<TestStudent> {
    if (!this.studentRoleId) {
      const source = await this.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.STUDENT_1 } });
      this.studentRoleId = source.roleId;
      this.studentPassword = source.password;
    }
    const suffix = String(++this.nextStudent).padStart(2, '0');
    const username = `${this.prefix}-sv${suffix}`.toLowerCase();
    const fullName = `Thí sinh RES ${suffix}`;
    const studentCode = `${this.prefix}-${suffix}`;
    const account = await this.db.account.create({
      data: {
        username, roleId: this.studentRoleId, type: 'LOCAL', password: this.studentPassword,
        profile: { create: { fullName } },
        student: { create: { studentCode } },
      },
      include: { student: true },
    });
    this.studentAccountIds.push(account.accountId);
    return { studentId: account.student!.studentId, studentCode, username, fullName };
  }

  async activeSession(exam: ResExam, extra: Prisma.ExamSessionUncheckedUpdateInput = {}) {
    return this.session(exam.examSetId, undefined, { status: 'IN_PROGRESS', ...extra });
  }

  async attemptFor(session: ExamSession, exam: ResExam, student: TestStudent, status: 'IN_PROGRESS' | 'COMPLETED', startTime = new Date()) {
    await this.db.examRegistration.create({
      data: {
        examSessionId: session.examSessionId, studentCode: student.studentCode,
        fullName: `${student.fullName} (đăng ký)`, candidateNumber: student.studentCode, isAccessGranted: true,
      },
    });
    return this.db.examAttempt.create({
      data: { examSessionId: session.examSessionId, examId: exam.examId, studentId: student.studentId, examCode: '101', ip: '127.0.0.1', status, startTime },
    });
  }

  async resultFor(session: ExamSession, exam: ResExam, student: TestStudent, status: ResultStatus = 'NOT_GRADED', scoreDetail: Prisma.InputJsonValue = automaticScore, startTime?: Date) {
    const attempt = await this.attemptFor(session, exam, student, 'COMPLETED', startTime);
    return this.db.result.create({ data: { examAttemptId: attempt.examAttemptId, status, scoreDetail } });
  }

  async gradableResult() {
    const exam = await this.exam();
    const session = await this.activeSession(exam);
    const student = await this.student();
    const result = await this.resultFor(session, exam, student);
    return { exam, session, student, result };
  }

  async grading(resultId: string, teacherId = this.teacher, role: ResultGradingRole = 'REVIEWER', status: GradingStatus = 'ASSIGNED', gradedAt = new Date(0)) {
    return this.db.resultGrading.create({ data: { resultId, teacherId, role, status, gradedAt } });
  }

  gradingBody(resultGradingId: string, exam: ResExam) {
    const scoreDetail = exam.essays.map(({ questionId }, index) => ({ questionId, score: index === 0 ? 1.5 : 2 }));
    return { resultGradingId, scoreDetail, totalScore: 3.5, comment: 'Khá' };
  }

  async grade(exam: ResExam, resultGradingId: string, user: string) {
    return (await this.http('patch', gradings + '/essay/grade', user)).req.send(this.gradingBody(resultGradingId, exam));
  }

  async submit(session: ExamSession, exam: ResExam, student: TestStudent) {
    return (await this.http('post', `/exam-attempts/${session.examSessionId}/submit`, student.username)).req.send({ answers: exam.answers });
  }

  async scores(session: ExamSession, user?: string) {
    return ok(await (await this.http('get', scoreRoute(session), user)).req);
  }

  async seedResults(count: number) {
    const exam = await this.exam(false);
    const session = await this.activeSession(exam);
    const seeded = [];
    for (let i = 0; i < count; i++) {
      seeded.push(await this.resultFor(session, exam, await this.student()));
    }
    return { session, resultIds: seeded.map(({ resultId }) => resultId) };
  }

  override async cleanup() {
    try {
      if (this.studentAccountIds.length) {
        await this.db.account.deleteMany({ where: { accountId: { in: this.studentAccountIds } } });
      }
    } finally {
      await super.cleanup();
    }
  }
}

export function useResFixture() {
  let fixture: ResFixture;
  beforeEach(async () => {
    fixture = new ResFixture();
    await fixture.init();
  });
  afterEach(async () => {
    await fixture?.cleanup();
  });
  return () => fixture;
}
