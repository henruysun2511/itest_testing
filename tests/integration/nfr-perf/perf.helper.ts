import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import request from 'supertest';
import { environment } from '@config/environment';
import type { ExamSession } from '../../../../itest_be/src/generated/prisma/client';
import { api, draftKey, ok, SesFixture } from '../ses/ses.helper';

export type Answer = {
  questionId: string;
  answer: string | string[] | null;
  fileUrls?: string[];
};

export const STUDENT = 'STUDENT';
export const closeRoute = (id: string) => `${api}/${id}/close`;
export const eventRoute = (id: string) => `${api}/${id}/events`;
const backendRequire = createRequire(resolve(__dirname, '../../../../itest_be/package.json'));

export function answerMap(answers: Answer[]) {
  return Object.fromEntries(answers.map(({ questionId, answer }) => [questionId, answer]));
}

export function persistedAnswers(answers: Answer[]) {
  return answers.map(({ questionId, answer, fileUrls }) => ({
    questionId,
    answerText: typeof answer === 'string' ? answer : answer === null ? null : JSON.stringify(answer),
    fileUrls: fileUrls ?? [],
  })).sort((a, b) => a.questionId.localeCompare(b.questionId));
}

export class PerfFixture extends SesFixture {
  override prefix = 'ITPERF-' + randomUUID().slice(0, 8);
  private accountUsernames = new Set<string>();

  trackAccounts(usernames: string[]) {
    for (const username of usernames) {
      if (!username.startsWith(this.prefix + '-')) throw new Error('Expected a scoped PERF username');
      this.accountUsernames.add(username);
    }
  }

  async seedAccounts(count: number) {
    const role = await this.db.role.findFirstOrThrow({ where: { roleName: STUDENT } });
    const usernames = Array.from({ length: count }, (_, index) => `${this.prefix}-SEED-${index}`);
    this.trackAccounts(usernames);
    const accounts = await this.db.account.createManyAndReturn({
      data: usernames.map((username) => ({ username, type: 'LOCAL', roleId: role.roleId })),
    });
    return accounts;
  }

  async activeExam(questionCount: number) {
    const set = await this.set(1);
    const exam = set.exams[0];
    const firstQuestion = await this.db.question.findUniqueOrThrow({ where: { questionId: exam.questionId } });
    const questions = [firstQuestion];
    for (let number = 2; number <= questionCount; number++) {
      const question = await this.db.question.create({
        data: {
          groupId: firstQuestion.groupId, questionNumber: number, content: `Câu ${number}`, options: ['A', 'B', 'C', 'D'],
          answers: { create: { examId: exam.examId, correctAnswer: ['A'], points: 1 } },
        },
      });
      this.questionIds.push(question.questionId);
      questions.push(question);
    }
    await this.db.question.update({ where: { questionId: exam.questionId }, data: { options: ['A', 'B', 'C', 'D'] } });
    const session = await this.session(set.examSetId, undefined, { status: 'IN_PROGRESS' });
    return { exam, questions, session };
  }

  async seedAttempts(session: ExamSession, examId: string, count: number) {
    const accounts = await this.seedAccounts(count);
    const students = await this.db.student.createManyAndReturn({
      data: accounts.map(({ accountId, username }) => ({ accountId, studentCode: username })),
    });
    await this.db.examRegistration.createMany({
      data: students.map(({ studentCode }, index) => ({
        examSessionId: session.examSessionId, studentCode, fullName: `Thí sinh PERF ${index + 1}`,
        candidateNumber: String(index + 1), isAccessGranted: true,
      })),
    });
    return this.db.examAttempt.createManyAndReturn({
      data: students.map(({ studentId }) => ({
        studentId, examId, examSessionId: session.examSessionId, examCode: '101', ip: '127.0.0.1',
      })),
    });
  }

  trackDraft(sessionId: string, studentId: string) {
    const key = draftKey(sessionId, studentId);
    this.keys.add(key);
    return key;
  }

  async readDraft(key: string): Promise<Answer[]> {
    const hash: Record<string, string> = await this.redis.hgetall(key);
    return Object.entries(hash).map(([field, raw]) => {
      const item = JSON.parse(raw) as Answer;
      expect(field).toBe('qid:' + item.questionId);
      return item;
    });
  }

  async longPost(route: string, timeoutMs: number) {
    const token = await this.token();
    return { req: request(environment.backendUrl).post(route).set('Authorization', 'Bearer ' + token).timeout({ deadline: timeoutMs }) };
  }

  async closeSession(id: string) {
    const { req } = await this.longPost(closeRoute(id), 300_000);
    const start = performance.now();
    const res = await req;
    const elapsed = performance.now() - start;
    console.info(`PERF close: ${elapsed.toFixed(1)} ms`);
    ok(res);
    expect(res.body.message).toBe('Đóng ca thi thành công');
    expect(await this.db.examSession.findUniqueOrThrow({ where: { examSessionId: id } })).toMatchObject({ status: 'FINISHED' });
  }

  async reconcileSubmissions(id: string, expected: Map<string, Answer[]>) {
    const attempts = await this.db.examAttempt.findMany({
      where: { examSessionId: id },
      include: { result: true, studentAnswers: { select: { questionId: true, answerText: true, fileUrls: true } } },
    });
    const completed = attempts.filter(({ status }) => status === 'COMPLETED');
    expect(completed.map(({ examAttemptId }) => examAttemptId).sort()).toEqual([...expected.keys()].sort());
    expect(attempts.filter(({ result }) => result !== null)).toHaveLength(expected.size);
    for (const attempt of completed) {
      expect(attempt.result).toMatchObject({ examAttemptId: attempt.examAttemptId });
      expect(attempt.studentAnswers.sort((a, b) => a.questionId.localeCompare(b.questionId))).toEqual(
        persistedAnswers(expected.get(attempt.examAttemptId)!),
      );
    }
  }

  async assertPasswordHash(password: string, hashed: string | null) {
    const bcrypt: typeof import('bcrypt') = backendRequire('bcrypt');
    expect(hashed).toMatch(/^\$2[aby]\$/);
    expect(hashed).not.toBe(password);
    expect(await bcrypt.compare(password, hashed!)).toBe(true);
  }

  async removeAccounts(usernames = [...this.accountUsernames]) {
    if (usernames.length) await this.db.account.deleteMany({ where: { username: { in: usernames } } });
  }

  override async cleanup() {
    try {
      await this.removeAccounts();
    } finally {
      await super.cleanup();
    }
  }
}

export function usePerfFixture() {
  let fixture: PerfFixture;
  beforeEach(async () => {
    fixture = new PerfFixture();
    await fixture.init();
  });
  afterEach(async () => {
    await fixture?.cleanup();
  });
  return () => fixture;
}
