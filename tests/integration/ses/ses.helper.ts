import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { environment } from '@config/environment';
import { loginViaApi } from '@helpers/auth/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { PrismaClient } from '../../../../itest_be/src/generated/prisma/client';
import { createRequire } from 'node:module';
import path from 'node:path';

export const api = '/exam-sessions';
export const studentUsers = [SEED_ACCOUNTS.STUDENT_1, SEED_ACCOUNTS.STUDENT_2, SEED_ACCOUNTS.STUDENT_3, SEED_ACCOUNTS.STUDENT_4];
export const future = () => new Date(Date.now() + 86400000);
export const draftKey = (s: string, st: string) => `exam:draft:${s}:${st}`;
export const answerKey = (e: string) => `exam:${e}:answers`;
export function ok(res: request.Response) {
  expect(res.status).toBeGreaterThanOrEqual(200);
  expect(res.status).toBeLessThan(300);
  expect(res.body.success).toBe(true);
  return res.body.data;
}
export function denied(res: request.Response) {
  expect(res.status).toBeGreaterThanOrEqual(400);
  expect(res.body.success).toBe(false);
}
export function assertLocal() {
  const db = new URL(process.env.DATABASE_URL || '');
  const be = new URL(environment.backendUrl);
  const redis = new URL(environment.redisUrl || 'redis://localhost:6380');
  const local = (u: URL) => ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (!local(db) || db.port !== '5433' || db.pathname !== '/itest_test' || !local(be) || be.port !== '3000' || !local(redis) || redis.port !== '6380' || (redis.pathname && redis.pathname !== '/' && redis.pathname !== '/0')) {
    throw new Error('SES integration requires dedicated local test DB, backend and Redis');
  }
  if (process.env.DIRECT_URL && new URL(process.env.DIRECT_URL).href !== db.href) throw new Error('DIRECT_URL must match DATABASE_URL');
}
export class SesFixture {
  db!: PrismaClient;
  redis!: any;
  prefix = 'ITSES-' + randomUUID().slice(0, 8);
  admin!: string;
  teacher!: string;
  otherTeacher!: string;
  students: Array<{ studentId: string; studentCode: string; accountId: string }> = [];
  tokens = new Map<string, string>();
  protected keys = new Set<string>();
  protected questionIds: string[] = [];
  private setIds: string[] = [];
  private courseIds: string[] = [];
  private sessionIds: string[] = [];
  private departmentId!: string;

  async init() {
    assertLocal();
    this.db = new PrismaClient();
    const requireBe = createRequire(path.resolve(process.cwd(), '../itest_be/package.json'));
    const Redis = requireBe('ioredis');
    const url = new URL(environment.redisUrl || 'redis://localhost:6380');
    this.redis = new Redis({ host: url.hostname, port: Number(url.port), password: url.password ? decodeURIComponent(url.password) : process.env.REDIS_PASSWORD, lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 3000 });
    await this.db.$connect();
    await this.redis.connect();
    const account = await this.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.ADMIN } });
    this.admin = account.accountId;
    const t = await this.db.teacher.findFirstOrThrow({ where: { account: { username: SEED_ACCOUNTS.TEACHER_1 } } });
    const t2 = await this.db.teacher.findFirstOrThrow({ where: { account: { username: SEED_ACCOUNTS.TEACHER_2 } } });
    this.teacher = t.teacherId;
    this.otherTeacher = t2.teacherId;
    this.departmentId = t.departmentId!;
    for (const username of studentUsers) this.students.push(await this.db.student.findFirstOrThrow({ where: { account: { username } }, select: { studentId: true, studentCode: true, accountId: true } }));
  }
  async token(user = SEED_ACCOUNTS.ADMIN as string) {
    if (!this.tokens.has(user)) this.tokens.set(user, await loginViaApi(user, SEED_PASSWORD));
    return this.tokens.get(user)!;
  }
  async http(method: 'get'|'post'|'patch', url: string, user?: string) {
    return { req: request(environment.backendUrl)[method](url).set('Authorization', 'Bearer ' + await this.token(user)).timeout({ response: 10000, deadline: 15000 }) };
  }
  async course(teacherIds: string[] = [this.teacher]) {
    const c = await this.db.course.create({ data: { name: this.prefix + '-' + randomUUID(), departmentId: this.departmentId } });
    this.courseIds.push(c.courseId);
    await this.db.teacherCourse.createMany({ data: teacherIds.map(teacherId => ({ teacherId, courseId: c.courseId })) });
    return c.courseId;
  }
  async set(count = 2, courseId?: string) {
    const s = await this.db.examSet.create({ data: { name: this.prefix + '-' + randomUUID(), courseId: courseId || await this.course(), createdBy: this.admin } });
    this.setIds.push(s.examSetId);
    const exams: Array<{ examId: string; questionId: string }> = [];
    for (let i = 0; i < count; i++) {
      const e = await this.db.exam.create({ data: { title: this.prefix + '-' + randomUUID(), examSetId: s.examSetId, createdBy: this.admin, status: 'ACCEPTED', examCodes: ['101'], objectKey: this.prefix + '/test.pdf', hasEssay: false } });
      this.keys.add(answerKey(e.examId));
      const p = await this.db.part.create({ data: { examId: e.examId, partIndex: 1, content: 'Test', mediaUrls: [] } });
      const g = await this.db.questionGroup.create({ data: { partId: p.partId, groupIndex: 1, instruction: 'Test', mediaUrls: [] } });
      const q = await this.db.question.create({ data: { groupId: g.groupId, questionNumber: 1, content: '1+1?', questionType: 'SINGLE_CHOICE', options: ['A','B'] } });
      this.questionIds.push(q.questionId);
      await this.db.questionAnswer.create({ data: { examId: e.examId, questionId: q.questionId, correctAnswer: ['A'], points: 2 } });
      exams.push({ examId: e.examId, questionId: q.questionId });
    }
    return { examSetId: s.examSetId, exams };
  }
  body(examSetId: string, suffix = randomUUID().slice(0,8), extra: Record<string, unknown> = {}) {
    return { examSessionCode: this.prefix + '-' + suffix, examSetId, date: future().toISOString(), room: 'P.A101', duration: 90, isCameraRequired: false, ...extra };
  }
  async session(examSetId: string, suffix?: string, extra: Record<string, any> = {}) {
    const s = await this.db.examSession.create({ data: { ...this.body(examSetId, suffix), date: new Date(Date.now()-600000), createdBy: this.admin, ...extra } });
    this.sessionIds.push(s.examSessionId);
    await this.db.examSessionTeacher.create({ data: { examSessionId: s.examSessionId, teacherId: this.teacher } });
    return s;
  }
  async register(sessionId: string, index: number, status: 'REGISTERED'|'CANCELLED' = 'REGISTERED') {
    return this.db.examRegistration.create({ data: { examSessionId: sessionId, studentCode: this.students[index].studentCode, fullName: 'Test student', candidateNumber: 'C'+index, status, isAccessGranted: true } });
  }
  async attempt(sessionId: string, index: number, examId: string, extra: Record<string, any> = {}) {
    const studentId = this.students[index].studentId;
    this.keys.add(draftKey(sessionId, studentId));
    const a = await this.db.examAttempt.create({ data: { examSessionId: sessionId, studentId, examId, examCode: '101', ip: '127.0.0.1', ...extra } });
    this.keys.add('exam:presence:'+a.examAttemptId);
    return a;
  }
  async draft(sessionId: string, index: number, questionId: string) {
    const key = draftKey(sessionId, this.students[index].studentId);
    this.keys.add(key);
    await this.redis.hset(key, 'qid:'+questionId, JSON.stringify({ questionId, answer: 'A' }));
    await this.redis.expire(key, 3600);
    return key;
  }
  async cleanup() {
    try {
      try {
        // HTTP join may create attempts that were not registered in the fixture.
        // Discover only attempts belonging to this fixture's unique namespace.
        if (this.db && this.redis) {
          const attempts = await this.db.examAttempt.findMany({
            where: { examSession: { examSessionCode: { startsWith: this.prefix + '-' } } },
            select: { examAttemptId: true, examSessionId: true, studentId: true },
          });
          for (const attempt of attempts) {
            this.keys.add('exam:presence:' + attempt.examAttemptId);
            this.keys.add(draftKey(attempt.examSessionId, attempt.studentId));
          }
        }
        if (this.redis && this.keys.size) await this.redis.del(...this.keys);
      } finally {
        // A Redis cleanup failure must not prevent PostgreSQL cleanup.
        if (this.db) {
          await this.db.examSession.deleteMany({ where: { examSessionCode: { startsWith: this.prefix + '-' } } });
          await this.db.question.deleteMany({ where: { questionId: { in: this.questionIds } } });
          await this.db.examSet.deleteMany({ where: { examSetId: { in: this.setIds } } });
          await this.db.course.deleteMany({ where: { courseId: { in: this.courseIds } } });
        }
      }
    } finally {
      this.redis?.disconnect();
      await this.db?.$disconnect();
    }
  }
}
export function listData<T = any>(res: request.Response): { items: T[]; meta: any } {
  const data = ok(res);
  const items = Array.isArray(data) ? data : data?.data;
  const meta = res.body.meta ?? data?.meta;
  expect(Array.isArray(items)).toBe(true);
  return { items, meta };
}
export function useFixture(namespace: 'ITSES' | 'ITREG' | 'ITROM' = 'ITSES') {
  let f: SesFixture;
  beforeEach(async () => {
    f = new SesFixture();
    f.prefix = namespace + '-' + f.prefix.slice(6);
    await f.init();
  });
  afterEach(async () => { await f?.cleanup(); });
  return () => f;
}
