import { makeRequest } from '@helpers/integration/http.helper';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { environment } from '@config/environment';
import { loginViaApi } from '@helpers/integration/auth.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { Prisma, PrismaClient } from '../../../../itest_be/src/generated/prisma/client';
import { assertLocal, draftKey, answerKey } from '../ses/ses.helper';
import { openSse } from '../ses/ses.sse';

export { ok, denied, draftKey, answerKey } from '../ses/ses.helper';
export const presenceKey = (attemptId: string) => `exam:presence:${attemptId}`;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const SEED_STUDENTS = [SEED_ACCOUNTS.STUDENT_1, SEED_ACCOUNTS.STUDENT_2, SEED_ACCOUNTS.STUDENT_3, SEED_ACCOUNTS.STUDENT_4];
export const MSG = {
  JOINED: 'Vào phòng thi thành công',
  SAFE: 'Yêu cầu không hợp lệ hoặc không được phép truy cập',
  CANNOT_JOIN: 'Bạn không thể vào ca thi này',
};

const requireBe = createRequire(path.resolve(process.cwd(), '../itest_be/package.json'));

export type Student = { username: string; studentId: string; studentCode: string; accountId: string };
export type ExamSpec = {
  codes?: string[];
  /** Mỗi phần tử là 1 phần, giá trị là mảng số câu của từng nhóm. Mặc định 1 phần × 1 nhóm × 3 câu. */
  layout?: number[][];
  deleted?: boolean;
  hasEssay?: boolean;
  partMedia?: string[][];
  groupMedia?: string[][][];
  /** Lựa chọn dạng {label, text} như giao diện FE hiển thị (mặc định: chuỗi 'A'..'D'). */
  richOptions?: boolean;
  /** Đáp án đúng theo số thứ tự câu (mặc định ['A']). */
  answers?: Record<number, string[]>;
  /** loại câu theo số thứ tự câu (1-based) */
  types?: Record<number, 'ESSAY' | 'FILL_IN_THE_BLANK' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE'>;
};
export type BuiltExam = { examId: string; codes: string[]; questionIds: string[] };

/** Fixture tích hợp ATT: dữ liệu riêng tiền tố ITATT-, dọn theo ID sau mỗi test. */
export class AttFixture {
  db!: PrismaClient;
  redis!: any;
  readonly prefix: string;
  private readonly redisConfig = new Map<string, string>();

  constructor(private readonly namespace: 'ITATT' | 'ITMON' | 'ITEXM' | 'STATT' | 'STMON' | 'SECATT' | 'SECMON' | 'SECSEC' = 'ITATT') {
    this.prefix = namespace + '-' + randomUUID().slice(0, 8);
  }
  admin!: string;
  teacher!: string;
  students: Student[] = [];
  private tokens = new Map<string, string>();
  private keys = new Set<string>();
  private setIds: string[] = [];
  private courseIds: string[] = [];
  private accountIds: string[] = [];
  private departmentId!: string;
  private studentRoleId!: string;
  private sqlCleanups: string[] = [];
  private questionIds: string[] = [];

  async init() {
    assertLocal();
    this.db = new PrismaClient();
    const Redis = requireBe('ioredis');
    const url = new URL(environment.redisUrl || 'redis://localhost:6380');
    this.redis = new Redis({ host: url.hostname, port: Number(url.port), password: url.password ? decodeURIComponent(url.password) : process.env.REDIS_PASSWORD, lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 3000 });
    await this.db.$connect();
    await this.redis.connect();
    this.admin = (await this.db.account.findUniqueOrThrow({ where: { username: SEED_ACCOUNTS.ADMIN } })).accountId;
    const t = await this.db.teacher.findFirstOrThrow({ where: { account: { username: SEED_ACCOUNTS.TEACHER_1 } } });
    this.teacher = t.teacherId;
    this.departmentId = t.departmentId!;
    this.studentRoleId = (await this.db.role.findFirstOrThrow({ where: { roleName: 'STUDENT' } })).roleId;
    for (const username of SEED_STUDENTS) {
      const s = await this.db.student.findFirstOrThrow({ where: { account: { username } }, select: { studentId: true, studentCode: true, accountId: true } });
      this.students.push({ username, ...s });
    }
  }

  /** Tạo thêm n sinh viên tạm (dùng cho kịch bản nhiều thí sinh). */
  async extraStudents(n: number): Promise<Student[]> {
    const { hash } = requireBe('bcrypt') as { hash: (d: string, r: number) => Promise<string> };
    const password = await hash(SEED_PASSWORD, 10);
    const created: Student[] = [];
    for (let i = 0; i < n; i++) {
      const username = `${this.prefix}-sv${i + 1}`.toLowerCase();
      const account = await this.db.account.create({ data: { username, password, type: 'LOCAL', email: `${username}@itest.local`, status: 'ACTIVE', roleId: this.studentRoleId } });
      this.accountIds.push(account.accountId);
      await this.db.profile.create({ data: { accountId: account.accountId, fullName: `${this.namespace} Student ${i + 1}` } });
      const st = await this.db.student.create({ data: { accountId: account.accountId, studentCode: username.toUpperCase(), departmentId: this.departmentId, enrollmentYear: 2025 } });
      created.push({ username, studentId: st.studentId, studentCode: st.studentCode, accountId: account.accountId });
    }
    return created;
  }

  async token(user: string = SEED_ACCOUNTS.ADMIN) {
    if (!this.tokens.has(user)) this.tokens.set(user, await loginViaApi(user, SEED_PASSWORD));
    return this.tokens.get(user)!;
  }

  async http(method: 'get' | 'post' | 'patch' | 'head', url: string, user?: string, ip?: string) {
    let req = makeRequest(method, url, await this.token(user), 15000, 20000);
    if (ip) req = req.set('X-Forwarded-For', ip);
    return req;
  }

  /** Gửi request có body (POST/PATCH). */
  async send(method: 'post' | 'patch', url: string, user: string, body: unknown, ip?: string) {
    let req = makeRequest(method, url, await this.token(user), 15000, 20000);
    if (ip) req = req.set('X-Forwarded-For', ip);
    return req.send(body as object);
  }

  join(sessionId: string, user: string, ip?: string) {
    return this.http('post', `/exam-sessions/${sessionId}/join`, user, ip);
  }

  async sse(sessionId: string, user: string = SEED_ACCOUNTS.TEACHER_1) {
    return openSse(`/exam-sessions/${sessionId}/events`, await this.token(user));
  }

  async set(exams: ExamSpec[] = [{}]) {
    const course = await this.db.course.create({ data: { name: this.prefix + '-' + randomUUID(), departmentId: this.departmentId } });
    this.courseIds.push(course.courseId);
    await this.db.teacherCourse.create({ data: { teacherId: this.teacher, courseId: course.courseId } });
    const s = await this.db.examSet.create({ data: { name: this.prefix + '-' + randomUUID(), courseId: course.courseId, createdBy: this.admin } });
    this.setIds.push(s.examSetId);
    const built: BuiltExam[] = [];
    for (const spec of exams) built.push(await this.exam(s.examSetId, spec));
    return { examSetId: s.examSetId, exams: built };
  }

  private async exam(examSetId: string, spec: ExamSpec): Promise<BuiltExam> {
    const codes = spec.codes ?? ['101'];
    const layout = spec.layout ?? [[3]];
    const e = await this.db.exam.create({
      data: {
        title: this.prefix + '-' + randomUUID(), examSetId, createdBy: this.admin, status: 'ACCEPTED', examCodes: codes,
        objectKey: this.prefix + '/test.pdf', hasEssay: spec.hasEssay ?? false, deletedAt: spec.deleted ? new Date() : null,
      },
    });
    this.keys.add(answerKey(e.examId));
    const questionIds: string[] = [];
    let qn = 0;
    for (const [pi, groups] of layout.entries()) {
      const p = await this.db.part.create({ data: { examId: e.examId, partIndex: pi + 1, content: `Phần ${pi + 1}`, mediaUrls: spec.partMedia?.[pi] ?? [] } });
      for (const [gi, size] of groups.entries()) {
        const g = await this.db.questionGroup.create({ data: { partId: p.partId, groupIndex: gi + 1, instruction: `Nhóm ${gi + 1}`, mediaUrls: spec.groupMedia?.[pi]?.[gi] ?? [] } });
        for (let k = 0; k < size; k++) {
          qn += 1;
          const type = spec.types?.[qn] ?? 'SINGLE_CHOICE';
          const open = type === 'ESSAY' || type === 'FILL_IN_THE_BLANK';
          const q = await this.db.question.create({
            data: {
              groupId: g.groupId, questionNumber: qn, content: `Câu ${qn}`, questionType: type,
              options: open ? Prisma.JsonNull : spec.richOptions ? ['A', 'B', 'C', 'D'].map((label) => ({ label, text: `Lựa chọn ${label} câu ${qn}` })) : ['A', 'B', 'C', 'D'],
            },
          });
          questionIds.push(q.questionId);
          this.questionIds.push(q.questionId);
          await this.db.questionAnswer.create({ data: { examId: e.examId, questionId: q.questionId, correctAnswer: type === 'ESSAY' ? [] : spec.answers?.[qn] ?? ['A'], points: 1 } });
        }
      }
    }
    return { examId: e.examId, codes, questionIds };
  }

  /** Ca thi tạo thẳng trong DB, mặc định IN_PROGRESS, bắt đầu 10 phút trước, giám thị gv01. */
  async session(examSetId: string, extra: Record<string, any> = {}) {
    const s = await this.db.examSession.create({
      data: {
        examSessionCode: this.prefix + '-' + randomUUID().slice(0, 8), examSetId, date: new Date(Date.now() - 600000), room: 'P.A101',
        duration: 90, isCameraRequired: false, status: 'IN_PROGRESS', createdBy: this.admin, ...extra,
      },
    });
    await this.db.examSessionTeacher.create({ data: { examSessionId: s.examSessionId, teacherId: this.teacher } });
    return s;
  }

  async register(sessionId: string, st: Student, extra: Record<string, any> = {}) {
    return this.db.examRegistration.create({
      data: { examSessionId: sessionId, studentCode: st.studentCode, fullName: this.namespace, candidateNumber: 'C-' + randomUUID().slice(0, 6), status: 'REGISTERED', isAccessGranted: true, ...extra },
    });
  }

  async attempt(sessionId: string, st: Student, examId: string, extra: Record<string, any> = {}) {
    this.keys.add(draftKey(sessionId, st.studentId));
    const a = await this.db.examAttempt.create({ data: { examSessionId: sessionId, studentId: st.studentId, examId, examCode: '101', ip: '127.0.0.1', ...extra } });
    this.keys.add(presenceKey(a.examAttemptId));
    return a;
  }

  async draft(sessionId: string, st: Student, answers: Array<{ questionId: string; answer: unknown }>) {
    const key = draftKey(sessionId, st.studentId);
    this.keys.add(key);
    for (const a of answers) await this.redis.hset(key, 'qid:' + a.questionId, JSON.stringify(a));
    await this.redis.expire(key, 3600);
    return key;
  }

  track(key: string) {
    this.keys.add(key);
  }

  /** Trigger lỗi DB chỉ áp dụng cho đúng bản ghi test; tự gỡ khi cleanup. */
  async failOn(table: 'results' | 'exam_sessions' | 'exam_attempts', op: 'INSERT' | 'UPDATE', column: string, value: string) {
    const name = ('itatt_fail_' + randomUUID().replace(/-/g, '')).slice(0, 40);
    await this.db.$executeRawUnsafe(`CREATE FUNCTION ${name}() RETURNS trigger AS $$ BEGIN IF NEW.${column}::text = '${value}' THEN RAISE EXCEPTION 'ITATT injected failure'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`);
    const drop = `DROP TRIGGER IF EXISTS ${name} ON ${table}; DROP FUNCTION IF EXISTS ${name}();`;
    this.sqlCleanups.push(drop);
    await this.db.$executeRawUnsafe(`CREATE TRIGGER ${name} BEFORE ${op} ON ${table} FOR EACH ROW EXECUTE FUNCTION ${name}()`);
    return async () => {
      for (const stmt of drop.split(';').map((s) => s.trim()).filter(Boolean)) await this.db.$executeRawUnsafe(stmt);
      this.sqlCleanups = this.sqlCleanups.filter((s) => s !== drop);
    };
  }

  /** Save the original runtime value once, even if a test changes it repeatedly. */
  async setRedisConfig(key: 'notify-keyspace-events' | 'appendonly' | 'save', value: string) {
    if (!this.redisConfig.has(key)) {
      const current: string[] = await this.redis.config('GET', key);
      if (current.length !== 2 || current[0] !== key) throw new Error('Cannot read Redis config: ' + key);
      this.redisConfig.set(key, current[1]);
    }
    await this.redis.config('SET', key, value);
  }

  async cleanup() {
    const failures: string[] = [];
    const run = async (label: string, action: () => Promise<unknown>) => {
      try { await action(); } catch (error) { failures.push(label + ': ' + String(error)); }
    };
    try {
      if (this.db) {
        for (const drop of this.sqlCleanups) {
          for (const stmt of drop.split(';').map((s) => s.trim()).filter(Boolean)) {
            await run('Remove SQL fault', () => this.db.$executeRawUnsafe(stmt));
          }
        }
        // API join can create attempts outside the explicit fixture methods.
        await run('Discover Redis keys', async () => {
          const attempts = await this.db.examAttempt.findMany({
            where: { examSession: { examSessionCode: { startsWith: this.prefix + '-' } } },
            select: { examAttemptId: true, examSessionId: true, studentId: true },
          });
          for (const attempt of attempts) {
            this.keys.add(presenceKey(attempt.examAttemptId));
            this.keys.add(draftKey(attempt.examSessionId, attempt.studentId));
          }
        });
      }
      if (this.redis) {
        if (this.keys.size) {
          await run('Delete fixture Redis keys', async () => {
            if (this.redis.status !== 'ready') throw new Error('Redis is not ready');
            await this.redis.del(...this.keys);
          });
        }
        for (const [key, value] of this.redisConfig) {
          await run('Restore Redis config ' + key, async () => {
            if (this.redis.status !== 'ready') throw new Error('Redis is not ready');
            await this.redis.config('SET', key, value);
          });
        }
      }
      // Attempt PostgreSQL cleanup independently of Redis and SQL fault cleanup.
      if (this.db) {
        await run('Delete sessions', () => this.db.examSession.deleteMany({ where: { examSessionCode: { startsWith: this.prefix + '-' } } }));
        // Include API-created exams/questions under fixture-owned sets (e.g. stored XSS case).
        await run('Discover fixture questions and answer keys', async () => {
          const exams = await this.db.exam.findMany({ where: { examSetId: { in: this.setIds } }, select: { examId: true } });
          const questions = await this.db.question.findMany({ where: { group: { part: { examId: { in: exams.map(e => e.examId) } } } }, select: { questionId: true } });
          this.questionIds.push(...questions.map(q => q.questionId));
          if (this.redis && exams.length) await this.redis.del(...exams.map(e => answerKey(e.examId)));
        });
        await run('Delete exam sets', () => this.db.examSet.deleteMany({ where: { examSetId: { in: this.setIds } } }));
        await run('Delete questions', () => this.db.question.deleteMany({ where: { questionId: { in: this.questionIds } } }));
        await run('Delete courses', () => this.db.course.deleteMany({ where: { courseId: { in: this.courseIds } } }));
        await run('Delete temporary accounts', () => this.db.account.deleteMany({ where: { accountId: { in: this.accountIds } } }));
      }
    } finally {
      await run('Disconnect Redis', async () => { this.redis?.disconnect(); });
      await run('Disconnect PostgreSQL', async () => { await this.db?.$disconnect(); });
    }
    if (failures.length) throw new Error('Fixture cleanup failed:\n' + failures.join('\n'));
  }
}

export function useAttFixture(namespace: 'ITATT' | 'ITMON' | 'ITEXM' | 'SECATT' | 'SECMON' | 'SECSEC' = 'ITATT') {
  let f: AttFixture;
  beforeEach(async () => {
    f = new AttFixture(namespace);
    await f.init();
  });
  afterEach(async () => {
    await f?.cleanup();
  });
  return () => f;
}

/** Tìm đệ quy khóa trong JSON (dùng kiểm tra lộ đáp án). */
export function findKeys(value: unknown, keys: string[], pathAcc = '$'): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => findKeys(v, keys, `${pathAcc}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => [...(keys.includes(k) ? [`${pathAcc}.${k}`] : []), ...findKeys(v, keys, `${pathAcc}.${k}`)]);
  }
  return [];
}

/** Thứ tự phần/nhóm/câu/lựa chọn để so sánh hai phản hồi đề. */
export const orderOf = (parts: any[]) =>
  parts.flatMap((p: any) =>
    (p.questionGroup ?? []).flatMap((g: any) =>
      (g.questions ?? []).map((q: any) => `${p.partId}/${g.groupId}/${q.questionId}:${JSON.stringify(q.options)}`),
    ),
  );

const REDIS_CONTAINER = 'itest_test_redis';
/** Dừng / chạy lại Redis test thật (docker). Chỉ chạy khi ATT_INFRA_FAULT=yes trên container local đã xác minh. */
export function redisContainer(action: 'stop' | 'start') {
  assertLocal();
  if (process.env.ATT_INFRA_FAULT !== 'yes') throw new Error('Explicit ATT_INFRA_FAULT=yes required');
  const inspect = JSON.parse(execFileSync('docker', ['inspect', REDIS_CONTAINER], { encoding: 'utf8' }))[0];
  // PortBindings là cấu hình tĩnh, vẫn đọc được khi container đã dừng (NetworkSettings.Ports thì rỗng).
  if (inspect.Name !== '/' + REDIS_CONTAINER || !inspect.HostConfig?.PortBindings?.['6379/tcp']?.some((p: any) => p.HostPort === '6380')) {
    throw new Error('Refusing to touch an unverified Redis container');
  }
  execFileSync('docker', [action, ...(action === 'stop' ? ['-t', '2'] : []), REDIS_CONTAINER], { stdio: 'ignore', timeout: 20000 });
}
export async function waitRedisReady(redis: any) {
  for (let i = 0; i < 40; i++) {
    try {
      if (redis.status !== 'ready') await redis.connect().catch(() => undefined);
      if ((await redis.ping()) === 'PONG') return;
    } catch {
      /* đợi Redis */
    }
    await sleep(500);
  }
  throw new Error('Redis did not recover');
}
/** Gọi request nhưng biến lỗi timeout thành kết quả 'TIMEOUT' để ghi nhận hành vi treo. */
export async function settle(run: () => Promise<any>): Promise<{ status: number | 'TIMEOUT'; body: any; ms: number }> {
  const t = Date.now();
  try {
    const res = await run();
    return { status: res.status, body: res.body, ms: Date.now() - t };
  } catch (e: any) {
    if (e?.timeout || /timeout/i.test(String(e?.message))) return { status: 'TIMEOUT', body: null, ms: Date.now() - t };
    throw e;
  }
}
// Đánh giá lười: Playwright cũng import helper này nhưng không có biến toàn cục `it` của Jest.
export const infraFault = ((...args: any[]) => ((process.env.ATT_INFRA_FAULT === 'yes' ? it : it.skip) as any)(...args)) as jest.It;

/** Chờ điều kiện trong DB (polling). */
export async function until<T>(read: () => Promise<T>, check: (v: T) => boolean, timeoutMs = 20000, stepMs = 500): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let last = await read();
  while (!check(last)) {
    if (Date.now() > deadline) return last;
    await sleep(stepMs);
    last = await read();
  }
  return last;
}
