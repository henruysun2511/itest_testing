import { makeRequest } from '@helpers/integration/http.helper';
import { assertLocal } from '@helpers/integration/environment.helper';
import { ok, denied } from '@helpers/integration/assertion.helper';
export { ok, denied } from '@helpers/integration/assertion.helper';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { environment } from '@config/environment';
import { loginViaApi } from '@helpers/integration/auth.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { PrismaClient } from '../../../../itest_be/src/generated/prisma/client';

/** Shared EXM fixtures. All rows created here use an isolated namespace and are removed after each test. */
export const api = '/exam-sets';
export const examApi = '/exams';
export const prefix = () => `ITEXM-${randomUUID().slice(0, 8)}`;





const assertLocalTestEnvironment = assertLocal;

export function useFixture(namespace: 'ITEXM' | 'ITQST' = 'ITEXM') {
  let f: ExmFixture;
  beforeEach(async () => { f = new ExmFixture(); if (namespace !== 'ITEXM') f.namespace = `${namespace}-${f.namespace.slice(6)}`; await f.init(); });
  afterEach(async () => { await f?.cleanup(); });
  return () => f;
}

type HttpMethod = 'get'|'post'|'put'|'patch'|'delete';
type RequestOperation = (req: request.Test) => request.Test;

class ExmHttpRequest implements PromiseLike<request.Response> {
  private operations: RequestOperation[] = [];

  constructor(
    private readonly fixture: ExmFixture,
    private readonly method: HttpMethod,
    private readonly route: string,
    private readonly user?: string
  ) {}

  send(body: unknown): Promise<request.Response> {
    this.operations.push((req) => req.send(body as object));
    return this.execute();
  }

  query(values: Record<string, unknown>): Promise<request.Response> {
    this.operations.push((req) => req.query(values));
    return this.execute();
  }

  attach(field: string, file: Buffer | string, options?: { filename?: string; contentType?: string }): this {
    this.operations.push((req) => req.attach(field, file as any, options));
    return this;
  }

  field(name: string, value: string): this {
    this.operations.push((req) => req.field(name, value));
    return this;
  }

  private async execute(): Promise<request.Response> {
    const isGeminiParse = this.route.includes('/gemini/parse-exam');
    let req = makeRequest(
      this.method,
      this.route,
      await this.fixture.token(this.user),
      isGeminiParse ? 180000 : 10000,
      isGeminiParse ? 190000 : 15000,
    );
    for (const operation of this.operations) req = operation(req);
    return req;
  }

  then<TResult1 = request.Response, TResult2 = never>(
    onfulfilled?: ((value: request.Response) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export class ExmFixture {
  db!: PrismaClient;
  private connected = false;
  namespace = prefix();
  adminId!: string;
  teacherId!: string;
  courseId!: string;
  tokenCache = new Map<string, string>();
  setIds: string[] = [];
  examIds: string[] = [];
  questionIds: string[] = [];
  sessionIds: string[] = [];

  async init() {
    assertLocalTestEnvironment();
    this.db = new PrismaClient();
    await this.db.$connect();
    this.connected = true;
    this.adminId = (await this.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.ADMIN } })).accountId;
    this.teacherId = (await this.db.teacher.findFirstOrThrow({ where: { account: { username: SEED_ACCOUNTS.TEACHER_1 } } })).teacherId;
    const teacher = await this.db.teacher.findUniqueOrThrow({ where: { teacherId: this.teacherId } });
    const course = await this.db.course.create({ data: { name: `${this.namespace}-course`, departmentId: teacher.departmentId! } });
    this.courseId = course.courseId;
    await this.db.teacherCourse.create({ data: { teacherId: this.teacherId, courseId: this.courseId } });
  }

  async token(user = SEED_ACCOUNTS.ADMIN as string) {
    if (!this.tokenCache.has(user)) this.tokenCache.set(user, await loginViaApi(user, SEED_PASSWORD));
    return this.tokenCache.get(user)!;
  }

  http(method: HttpMethod, route: string, user?: string) {
    return new ExmHttpRequest(this, method, route, user);
  }

  async databaseFault<T>(run: () => Promise<T>): Promise<T> {
    // Authenticate before disconnecting PostgreSQL: the lazy HTTP wrapper must use cached JWT.
    await this.token();
    const { withDatabasePaused } = await import('../ses/ses.fault');
    return withDatabasePaused(run, {
      disconnect: () => this.db.$disconnect(),
      reconnect: async () => {
        await this.db.$connect();
        await this.db.$queryRaw`SELECT 1`;
      }
    });
  }

  /** Scoped failure after exam insertion; sequence proves trigger fired even after rollback. */
  async rejectExamWrite(examSetId: string, stage: 'parts' | 'question_groups', run: () => Promise<void>) {
    assertLocalTestEnvironment();
    if (process.env.SES_DB_FAULT !== 'yes') throw new Error('Explicit DB fault opt-in required');
    if (!this.setIds.includes(examSetId) || !/^[0-9a-f-]{36}$/i.test(examSetId)) throw new Error('Unverified exam fixture');
    await this.token();
    const name = 'itqst_' + randomUUID().replace(/-/g, '');
    const seq = name + '_seen';
    const parent = stage === 'parts'
      ? `SELECT 1 FROM exams e WHERE e.exam_id = NEW.exam_id AND e.exam_set_id = '${examSetId}'`
      : `SELECT 1 FROM parts p JOIN exams e ON p.exam_id = e.exam_id WHERE p.part_id = NEW.part_id AND e.exam_set_id = '${examSetId}'`;
    await this.db.$executeRawUnsafe(`CREATE SEQUENCE "${seq}"`);
    try {
      await this.db.$executeRawUnsafe(`CREATE FUNCTION "${name}"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF EXISTS (${parent}) THEN PERFORM nextval('${seq}'); RAISE EXCEPTION 'ITQST injected write failure'; END IF; RETURN NEW; END; $$`);
      try {
        await this.db.$executeRawUnsafe(`CREATE TRIGGER "${name}" BEFORE INSERT ON ${stage} FOR EACH ROW EXECUTE FUNCTION "${name}"()`);
        try {
          await run();
          const hit = await this.db.$queryRawUnsafe<Array<{is_called: boolean}>>(`SELECT is_called FROM "${seq}"`);
          expect(hit[0]?.is_called).toBe(true);
        } finally {
          await this.db.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${name}" ON ${stage}`);
        }
      } finally {
        await this.db.$executeRawUnsafe(`DROP FUNCTION IF EXISTS "${name}"()`);
      }
    } finally {
      await this.db.$executeRawUnsafe(`DROP SEQUENCE IF EXISTS "${seq}"`);
    }
  }

  async set(name = `${this.namespace}-set`) {
    const row = await this.db.examSet.create({ data: { name, courseId: this.courseId, createdBy: this.adminId, status: 'APPROVED' } });
    this.setIds.push(row.examSetId);
    return row;
  }

  async exam(examSetId: string, title = `${this.namespace}-exam`, options: { status?: 'ACCEPTED'|'PENDING'|'REJECTED'; questionType?: 'SINGLE_CHOICE'|'MULTIPLE_CHOICE'|'ESSAY'|'FILL_IN_THE_BLANK'; hasEssay?: boolean; code?: string } = {}) {
    const exam = await this.db.exam.create({ data: { examSetId, title, createdBy: this.adminId, status: options.status ?? 'ACCEPTED', examCodes: [options.code ?? '101'], objectKey: `${this.namespace}/fixture.pdf`, hasEssay: options.hasEssay ?? false } });
    this.examIds.push(exam.examId);
    const part = await this.db.part.create({ data: { examId: exam.examId, partIndex: 1, content: `${this.namespace}-part`, mediaUrls: [] } });
    const group = await this.db.questionGroup.create({ data: { partId: part.partId, groupIndex: 1, instruction: `${this.namespace}-group`, mediaUrls: [] } });
    const question = await this.db.question.create({ data: { groupId: group.groupId, questionNumber: 1, content: `${this.namespace}-question`, questionType: options.questionType ?? 'SINGLE_CHOICE', options: [{ label: 'A', content: 'Answer A' }, { label: 'B', content: 'Answer B' }] } });
    this.questionIds.push(question.questionId);
    await this.db.questionAnswer.create({ data: { examId: exam.examId, questionId: question.questionId, correctAnswer: ['A'], points: 2 } });
    return { exam, part, group, question };
  }

  async cleanup() {
    if (!this.db) return;
    if (!this.connected) {
      await this.db.$disconnect().catch(() => undefined);
      return;
    }
    try {
      if (this.sessionIds.length) await this.db.examSession.deleteMany({ where: { examSessionId: { in: this.sessionIds } } });
      await this.db.questionAnswer.deleteMany({ where: { examId: { in: this.examIds } } });
      await this.db.question.deleteMany({ where: { questionId: { in: this.questionIds } } });
      if (this.examIds.length) await this.db.exam.deleteMany({ where: { examId: { in: this.examIds } } });
      await this.db.examSet.deleteMany({ where: { examSetId: { in: this.setIds } } });
      if (this.courseId) {
        await this.db.teacherCourse.deleteMany({ where: { courseId: this.courseId } });
        await this.db.course.deleteMany({ where: { courseId: this.courseId } });
      }
    } finally {
      this.connected = false;
      await this.db.$disconnect();
    }
  }
}
