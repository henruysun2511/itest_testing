import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { environment } from '@config/environment';
import { loginViaApi } from '@helpers/auth/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { PrismaClient } from '../../../../itest_be/src/generated/prisma/client';

const requireBe = createRequire(path.resolve(process.cwd(), '../itest_be/package.json'));
const bcrypt = requireBe('bcrypt') as { hash(pw: string, rounds: number): Promise<string> };
const Redis = requireBe('ioredis');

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

export function decodeJwtPayload(token: string): Record<string, any> {
  const [, payload] = token.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

export function extractCookie(res: request.Response, name: string): { raw: string; value: string } | null {
  const setCookie = res.headers['set-cookie'];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const found = list.find((c) => c.startsWith(`${name}=`));
  if (!found) return null;
  const value = found.slice(name.length + 1).split(';')[0];
  return { raw: found, value };
}

export function assertLocal() {
  const db = new URL(process.env.DATABASE_URL || '');
  const be = new URL(environment.backendUrl);
  const local = (u: URL) => ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (!local(db) || db.port !== '5433' || db.pathname !== '/itest_test' || !local(be) || be.port !== '3000') {
    throw new Error('NFR-SEC integration requires dedicated local test DB (5433/itest_test) and backend (3000)');
  }
}

export class SecFixture {
  db!: PrismaClient;
  redis!: any;
  prefix = 'ITSEC-' + randomUUID().slice(0, 8);
  adminId!: string;
  teacherId!: string;
  teacherAccountId!: string;
  departmentId!: string;
  tokens = new Map<string, string>();

  private accountIds: string[] = [];
  private courseIds: string[] = [];
  private setIds: string[] = [];
  private sessionIds: string[] = [];
  private questionIds: string[] = [];
  private redisKeys = new Set<string>();

  async init() {
    assertLocal();
    this.db = new PrismaClient();
    await this.db.$connect();

    const url = new URL(environment.redisUrl || 'redis://localhost:6380');
    this.redis = new Redis({
      host: url.hostname,
      port: Number(url.port),
      password: url.password ? decodeURIComponent(url.password) : process.env.REDIS_PASSWORD,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
    });
    await this.redis.connect();

    const admin = await this.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.ADMIN } });
    this.adminId = admin.accountId;
    const teacher = await this.db.teacher.findFirstOrThrow({
      where: { account: { username: SEED_ACCOUNTS.TEACHER_1 } },
    });
    this.teacherId = teacher.teacherId;
    this.teacherAccountId = teacher.accountId;
    this.departmentId = teacher.departmentId!;
  }

  async token(user: string = SEED_ACCOUNTS.ADMIN, password: string = SEED_PASSWORD): Promise<string> {
    const key = `${user}:${password}`;
    if (!this.tokens.has(key)) {
      this.tokens.set(key, await loginViaApi(user, password));
    }
    return this.tokens.get(key)!;
  }

  async http(method: 'get' | 'post' | 'put' | 'patch' | 'delete', urlPath: string, user?: string, password?: string) {
    const req = request(environment.backendUrl)[method](urlPath).timeout({ response: 10000, deadline: 15000 });
    if (user !== undefined) {
      req.set('Authorization', 'Bearer ' + (await this.token(user, password)));
    }
    return { req };
  }

  trackAccount(accountId: string) {
    this.accountIds.push(accountId);
  }

  async createAccount(opts: {
    suffix: string;
    roleName: 'ADMIN' | 'TEACHER' | 'STUDENT';
    password?: string | null;
    code?: string;
    email?: string;
  }) {
    const role = await this.db.role.findUniqueOrThrow({ where: { roleName: opts.roleName } });
    const username = `${this.prefix}-${opts.suffix}`;
    const hashedPassword = opts.password === null ? null : await bcrypt.hash(opts.password ?? SEED_PASSWORD, 10);
    const account = await this.db.account.create({
      data: {
        username,
        password: hashedPassword,
        email: opts.email,
        type: opts.password === null ? 'GOOGLE' : 'LOCAL',
        status: 'ACTIVE',
        roleId: role.roleId,
      },
    });
    this.accountIds.push(account.accountId);
    await this.db.profile.create({ data: { accountId: account.accountId, fullName: `Sec ${opts.suffix}` } });

    let studentId: string | undefined;
    let studentCode: string | undefined;
    let teacherId: string | undefined;

    if (opts.roleName === 'STUDENT') {
      studentCode = opts.code ?? `ST-${this.prefix}-${opts.suffix}`;
      const st = await this.db.student.create({ data: { accountId: account.accountId, studentCode } });
      studentId = st.studentId;
    } else if (opts.roleName === 'TEACHER') {
      const tc = await this.db.teacher.create({
        data: {
          accountId: account.accountId,
          teacherCode: opts.code ?? `TC-${this.prefix}-${opts.suffix}`,
          departmentId: this.departmentId,
        },
      });
      teacherId = tc.teacherId;
    }

    return { account, username, studentId, studentCode, teacherId };
  }

  async createInProgressSessionWithExam(teacherId: string, studentCode: string, isCameraRequired = false) {
    const course = await this.db.course.create({
      data: { name: `${this.prefix}-c-${randomUUID().slice(0, 6)}`, departmentId: this.departmentId },
    });
    this.courseIds.push(course.courseId);

    const set = await this.db.examSet.create({
      data: { name: `${this.prefix}-s-${randomUUID().slice(0, 6)}`, courseId: course.courseId, createdBy: this.adminId },
    });
    this.setIds.push(set.examSetId);

    const exam = await this.db.exam.create({
      data: {
        title: `${this.prefix}-exam`,
        examSetId: set.examSetId,
        createdBy: this.adminId,
        status: 'ACCEPTED',
        examCodes: ['101'],
        objectKey: `${this.prefix}/exam.pdf`,
        hasEssay: false,
      },
    });
    const part = await this.db.part.create({ data: { examId: exam.examId, partIndex: 1, content: 'P1', mediaUrls: [] } });
    const group = await this.db.questionGroup.create({
      data: { partId: part.partId, groupIndex: 1, instruction: 'G1', mediaUrls: [] },
    });
    const question = await this.db.question.create({
      data: {
        groupId: group.groupId,
        questionNumber: 1,
        content: '2+2=?',
        questionType: 'SINGLE_CHOICE',
        options: ['3', '4', '5', '6'],
      },
    });
    this.questionIds.push(question.questionId);
    await this.db.questionAnswer.create({
      data: { examId: exam.examId, questionId: question.questionId, correctAnswer: ['4'], points: 2 },
    });

    const session = await this.db.examSession.create({
      data: {
        examSessionCode: `${this.prefix}-ES-${randomUUID().slice(0, 6)}`,
        examSetId: set.examSetId,
        date: new Date(Date.now() - 600000),
        room: 'P.A101',
        duration: 90,
        isCameraRequired,
        status: 'IN_PROGRESS',
        createdBy: this.adminId,
      },
    });
    this.sessionIds.push(session.examSessionId);
    await this.db.examSessionTeacher.create({ data: { examSessionId: session.examSessionId, teacherId } });
    await this.db.examRegistration.create({
      data: {
        examSessionId: session.examSessionId,
        studentCode,
        fullName: 'Sec Student',
        candidateNumber: '001',
        status: 'REGISTERED',
        isAccessGranted: true,
      },
    });

    return { session, exam, question };
  }

  trackRedisKey(key: string) {
    this.redisKeys.add(key);
  }

  async waitForAuditLog(
    where: { entityName: string; entityId?: string | null; action?: string; accountId?: string },
    timeoutMs = 4000
  ) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const log = await this.db.auditLog.findFirst({ where, orderBy: { createdAt: 'desc' } });
      if (log) return log;
      await new Promise((r) => setTimeout(r, 150));
    }
    return null;
  }

  async cleanup() {
    try {
      if (this.redis && this.redisKeys.size) {
        await this.redis.del(...this.redisKeys);
      }
      if (!this.db) return;
      if (this.sessionIds.length) {
        await this.db.examSession.deleteMany({ where: { examSessionId: { in: this.sessionIds } } });
      }
      if (this.questionIds.length) {
        await this.db.question.deleteMany({ where: { questionId: { in: this.questionIds } } });
      }
      if (this.setIds.length) {
        await this.db.examSet.deleteMany({ where: { examSetId: { in: this.setIds } } });
      }
      if (this.courseIds.length) {
        await this.db.course.deleteMany({ where: { courseId: { in: this.courseIds } } });
      }
      if (this.accountIds.length) {
        await this.db.auditLog.deleteMany({ where: { accountId: { in: this.accountIds } } });
        await this.db.token.deleteMany({ where: { accountId: { in: this.accountIds } } });
        await this.db.account.deleteMany({ where: { accountId: { in: this.accountIds } } });
      }
    } finally {
      this.redis?.disconnect();
      await this.db?.$disconnect();
    }
  }
}

export function useFixture() {
  let f: SecFixture;
  beforeEach(async () => {
    f = new SecFixture();
    await f.init();
  });
  afterEach(async () => {
    await f?.cleanup();
  });
  return () => f;
}
