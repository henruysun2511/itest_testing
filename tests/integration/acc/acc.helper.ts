import request from 'supertest';
import { createHmac, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { environment } from '@config/environment';
import { loginViaApi } from '@helpers/auth/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { PrismaClient } from '../../../../itest_be/src/generated/prisma/client';

const requireBe = createRequire(path.resolve(process.cwd(), '../itest_be/package.json'));
const bcrypt = requireBe('bcrypt') as { hash(pw: string, rounds: number): Promise<string> };

export function ok(res: request.Response) {
  expect(res.status).toBeGreaterThanOrEqual(200);
  expect(res.status).toBeLessThan(300);
  expect(res.body.success).toBe(true);
  return res.body.data;
}

export function listItems(res: request.Response): any[] {
  const data = ok(res);
  return Array.isArray(data) ? data : (data?.data ?? []);
}

export function denied(res: request.Response) {
  expect(res.status).toBeGreaterThanOrEqual(400);
  expect(res.body.success).toBe(false);
}

export function decodeJwtPayload(token: string): Record<string, any> {
  const [, payload] = token.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

export function hashRefreshToken(rawToken: string): string {
  const secret = process.env.JWT_REFRESH_TOKEN_SECRET || 'test-refresh-secret';
  return createHmac('sha256', secret).update(rawToken).digest('hex');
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
    throw new Error('ACC integration requires dedicated local test DB (5433/itest_test) and backend (3000)');
  }
}

const fixtureDatabases = new Set<PrismaClient>();

export async function disconnectFixtureDatabases() {
  await Promise.all([...fixtureDatabases].map((db) => db.$disconnect()));
}

export async function reconnectFixtureDatabases() {
  await Promise.all([...fixtureDatabases].map((db) => db.$connect()));
}

export class AccFixture {
  db!: PrismaClient;
  prefix = 'ITACC-' + randomUUID().slice(0, 8);
  adminId!: string;
  teacherId!: string;
  departmentId!: string;
  tokens = new Map<string, string>();

  private accountIds: string[] = [];
  private roleIds: string[] = [];
  private courseIds: string[] = [];
  private setIds: string[] = [];
  private sessionIds: string[] = [];

  async init() {
    assertLocal();
    this.db = new PrismaClient();
    await this.db.$connect();
    fixtureDatabases.add(this.db);
    const admin = await this.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.ADMIN } });
    this.adminId = admin.accountId;
    const teacher = await this.db.teacher.findFirstOrThrow({
      where: { account: { username: SEED_ACCOUNTS.TEACHER_1 } },
    });
    this.teacherId = teacher.teacherId;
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

  trackRole(roleId: string) {
    this.roleIds.push(roleId);
  }

  async createAccount(opts: {
    suffix: string;
    roleName: 'ADMIN' | 'TEACHER' | 'STUDENT';
    password?: string;
    status?: 'ACTIVE' | 'INACTIVE';
    email?: string;
    googleId?: string | null;
    code?: string;
  }) {
    const role = await this.db.role.findUniqueOrThrow({ where: { roleName: opts.roleName } });
    const username = `${this.prefix}-${opts.suffix}`;
    const hashedPassword = opts.password === null ? null : await bcrypt.hash(opts.password ?? SEED_PASSWORD, 10);
    const account = await this.db.account.create({
      data: {
        username,
        password: hashedPassword,
        email: opts.email,
        googleId: opts.googleId ?? undefined,
        type: opts.password === null ? 'GOOGLE' : 'LOCAL',
        status: opts.status ?? 'ACTIVE',
        roleId: role.roleId,
      },
    });
    this.accountIds.push(account.accountId);
    await this.db.profile.create({ data: { accountId: account.accountId, fullName: `Test ${opts.suffix}` } });

    let studentId: string | undefined;
    let studentCode: string | undefined;
    let teacherId: string | undefined;

    if (opts.roleName === 'STUDENT') {
      studentCode = opts.code ?? `ST-${this.prefix}-${opts.suffix}`;
      const st = await this.db.student.create({
        data: { accountId: account.accountId, studentCode },
      });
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

  async createInProgressSession(teacherId: string, studentCode: string) {
    const course = await this.db.course.create({
      data: { name: `${this.prefix}-course-${randomUUID().slice(0, 6)}`, departmentId: this.departmentId },
    });
    this.courseIds.push(course.courseId);

    const set = await this.db.examSet.create({
      data: { name: `${this.prefix}-set-${randomUUID().slice(0, 6)}`, courseId: course.courseId, createdBy: this.adminId },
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

    const session = await this.db.examSession.create({
      data: {
        examSessionCode: `${this.prefix}-ES-${randomUUID().slice(0, 6)}`,
        examSetId: set.examSetId,
        date: new Date(Date.now() - 600000),
        room: 'P.A101',
        duration: 90,
        isCameraRequired: false,
        status: 'IN_PROGRESS',
        createdBy: this.adminId,
      },
    });
    this.sessionIds.push(session.examSessionId);

    await this.db.examSessionTeacher.create({
      data: { examSessionId: session.examSessionId, teacherId },
    });
    await this.db.examRegistration.create({
      data: {
        examSessionId: session.examSessionId,
        studentCode,
        fullName: 'Test Student',
        candidateNumber: '001',
        status: 'REGISTERED',
        isAccessGranted: true,
      },
    });

    return { session, exam };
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
      if (!this.db) return;
      if (this.sessionIds.length) {
        await this.db.examSession.deleteMany({ where: { examSessionId: { in: this.sessionIds } } });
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
      if (this.roleIds.length) {
        await this.db.role.deleteMany({ where: { roleId: { in: this.roleIds } } });
      }
    } finally {
      if (this.db) fixtureDatabases.delete(this.db);
      await this.db?.$disconnect();
    }
  }
}

export function useFixture() {
  let f: AccFixture;
  beforeEach(async () => {
    f = new AccFixture();
    await f.init();
  });
  afterEach(async () => {
    await f?.cleanup();
  });
  return () => f;
}
