# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon003.spec.ts >> ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING
- Location: tests\system\mon\mon003.spec.ts:14:1

# Error details

```
Error: Fixture cleanup failed:
Discover Redis keys: PrismaClientInitializationError: 
Invalid `this.db.examAttempt.findMany()` invocation in
F:\Project\ITEST\itest_testing\tests\integration\att\att.helper.ts:248:54

  245 }
  246 // API join can create attempts outside the explicit fixture methods.
  247 await run('Discover Redis keys', async () => {
→ 248   const attempts = await this.db.examAttempt.findMany(
Can't reach database server at `localhost:5433`

Please make sure your database server is running at `localhost:5433`.
```

# Test source

```ts
  148 |     this.keys.add(answerKey(e.examId));
  149 |     const questionIds: string[] = [];
  150 |     let qn = 0;
  151 |     for (const [pi, groups] of layout.entries()) {
  152 |       const p = await this.db.part.create({ data: { examId: e.examId, partIndex: pi + 1, content: `Phần ${pi + 1}`, mediaUrls: spec.partMedia?.[pi] ?? [] } });
  153 |       for (const [gi, size] of groups.entries()) {
  154 |         const g = await this.db.questionGroup.create({ data: { partId: p.partId, groupIndex: gi + 1, instruction: `Nhóm ${gi + 1}`, mediaUrls: spec.groupMedia?.[pi]?.[gi] ?? [] } });
  155 |         for (let k = 0; k < size; k++) {
  156 |           qn += 1;
  157 |           const type = spec.types?.[qn] ?? 'SINGLE_CHOICE';
  158 |           const open = type === 'ESSAY' || type === 'FILL_IN_THE_BLANK';
  159 |           const q = await this.db.question.create({
  160 |             data: {
  161 |               groupId: g.groupId, questionNumber: qn, content: `Câu ${qn}`, questionType: type,
  162 |               options: open ? Prisma.JsonNull : spec.richOptions ? ['A', 'B', 'C', 'D'].map((label) => ({ label, text: `Lựa chọn ${label} câu ${qn}` })) : ['A', 'B', 'C', 'D'],
  163 |             },
  164 |           });
  165 |           questionIds.push(q.questionId);
  166 |           this.questionIds.push(q.questionId);
  167 |           await this.db.questionAnswer.create({ data: { examId: e.examId, questionId: q.questionId, correctAnswer: type === 'ESSAY' ? [] : spec.answers?.[qn] ?? ['A'], points: 1 } });
  168 |         }
  169 |       }
  170 |     }
  171 |     return { examId: e.examId, codes, questionIds };
  172 |   }
  173 | 
  174 |   /** Ca thi tạo thẳng trong DB, mặc định IN_PROGRESS, bắt đầu 10 phút trước, giám thị gv01. */
  175 |   async session(examSetId: string, extra: Record<string, any> = {}) {
  176 |     const s = await this.db.examSession.create({
  177 |       data: {
  178 |         examSessionCode: this.prefix + '-' + randomUUID().slice(0, 8), examSetId, date: new Date(Date.now() - 600000), room: 'P.A101',
  179 |         duration: 90, isCameraRequired: false, status: 'IN_PROGRESS', createdBy: this.admin, ...extra,
  180 |       },
  181 |     });
  182 |     await this.db.examSessionTeacher.create({ data: { examSessionId: s.examSessionId, teacherId: this.teacher } });
  183 |     return s;
  184 |   }
  185 | 
  186 |   async register(sessionId: string, st: Student, extra: Record<string, any> = {}) {
  187 |     return this.db.examRegistration.create({
  188 |       data: { examSessionId: sessionId, studentCode: st.studentCode, fullName: this.namespace, candidateNumber: 'C-' + randomUUID().slice(0, 6), status: 'REGISTERED', isAccessGranted: true, ...extra },
  189 |     });
  190 |   }
  191 | 
  192 |   async attempt(sessionId: string, st: Student, examId: string, extra: Record<string, any> = {}) {
  193 |     this.keys.add(draftKey(sessionId, st.studentId));
  194 |     const a = await this.db.examAttempt.create({ data: { examSessionId: sessionId, studentId: st.studentId, examId, examCode: '101', ip: '127.0.0.1', ...extra } });
  195 |     this.keys.add(presenceKey(a.examAttemptId));
  196 |     return a;
  197 |   }
  198 | 
  199 |   async draft(sessionId: string, st: Student, answers: Array<{ questionId: string; answer: unknown }>) {
  200 |     const key = draftKey(sessionId, st.studentId);
  201 |     this.keys.add(key);
  202 |     for (const a of answers) await this.redis.hset(key, 'qid:' + a.questionId, JSON.stringify(a));
  203 |     await this.redis.expire(key, 3600);
  204 |     return key;
  205 |   }
  206 | 
  207 |   track(key: string) {
  208 |     this.keys.add(key);
  209 |   }
  210 | 
  211 |   /** Trigger lỗi DB chỉ áp dụng cho đúng bản ghi test; tự gỡ khi cleanup. */
  212 |   async failOn(table: 'results' | 'exam_sessions' | 'exam_attempts', op: 'INSERT' | 'UPDATE', column: string, value: string) {
  213 |     const name = ('itatt_fail_' + randomUUID().replace(/-/g, '')).slice(0, 40);
  214 |     await this.db.$executeRawUnsafe(`CREATE FUNCTION ${name}() RETURNS trigger AS $$ BEGIN IF NEW.${column}::text = '${value}' THEN RAISE EXCEPTION 'ITATT injected failure'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`);
  215 |     const drop = `DROP TRIGGER IF EXISTS ${name} ON ${table}; DROP FUNCTION IF EXISTS ${name}();`;
  216 |     this.sqlCleanups.push(drop);
  217 |     await this.db.$executeRawUnsafe(`CREATE TRIGGER ${name} BEFORE ${op} ON ${table} FOR EACH ROW EXECUTE FUNCTION ${name}()`);
  218 |     return async () => {
  219 |       for (const stmt of drop.split(';').map((s) => s.trim()).filter(Boolean)) await this.db.$executeRawUnsafe(stmt);
  220 |       this.sqlCleanups = this.sqlCleanups.filter((s) => s !== drop);
  221 |     };
  222 |   }
  223 | 
  224 |   /** Save the original runtime value once, even if a test changes it repeatedly. */
  225 |   async setRedisConfig(key: 'notify-keyspace-events' | 'appendonly' | 'save', value: string) {
  226 |     if (!this.redisConfig.has(key)) {
  227 |       const current: string[] = await this.redis.config('GET', key);
  228 |       if (current.length !== 2 || current[0] !== key) throw new Error('Cannot read Redis config: ' + key);
  229 |       this.redisConfig.set(key, current[1]);
  230 |     }
  231 |     await this.redis.config('SET', key, value);
  232 |   }
  233 | 
  234 |   async cleanup() {
  235 |     const failures: string[] = [];
  236 |     const run = async (label: string, action: () => Promise<unknown>) => {
  237 |       try { await action(); } catch (error) { failures.push(label + ': ' + String(error)); }
  238 |     };
  239 |     try {
  240 |       if (this.db) {
  241 |         for (const drop of this.sqlCleanups) {
  242 |           for (const stmt of drop.split(';').map((s) => s.trim()).filter(Boolean)) {
  243 |             await run('Remove SQL fault', () => this.db.$executeRawUnsafe(stmt));
  244 |           }
  245 |         }
  246 |         // API join can create attempts outside the explicit fixture methods.
  247 |         await run('Discover Redis keys', async () => {
> 248 |           const attempts = await this.db.examAttempt.findMany({
      |                                                      ^ Error: Fixture cleanup failed:
  249 |             where: { examSession: { examSessionCode: { startsWith: this.prefix + '-' } } },
  250 |             select: { examAttemptId: true, examSessionId: true, studentId: true },
  251 |           });
  252 |           for (const attempt of attempts) {
  253 |             this.keys.add(presenceKey(attempt.examAttemptId));
  254 |             this.keys.add(draftKey(attempt.examSessionId, attempt.studentId));
  255 |           }
  256 |         });
  257 |       }
  258 |       if (this.redis) {
  259 |         if (this.keys.size) {
  260 |           await run('Delete fixture Redis keys', async () => {
  261 |             if (this.redis.status !== 'ready') throw new Error('Redis is not ready');
  262 |             await this.redis.del(...this.keys);
  263 |           });
  264 |         }
  265 |         for (const [key, value] of this.redisConfig) {
  266 |           await run('Restore Redis config ' + key, async () => {
  267 |             if (this.redis.status !== 'ready') throw new Error('Redis is not ready');
  268 |             await this.redis.config('SET', key, value);
  269 |           });
  270 |         }
  271 |       }
  272 |       // Attempt PostgreSQL cleanup independently of Redis and SQL fault cleanup.
  273 |       if (this.db) {
  274 |         await run('Delete sessions', () => this.db.examSession.deleteMany({ where: { examSessionCode: { startsWith: this.prefix + '-' } } }));
  275 |         // Include API-created exams/questions under fixture-owned sets (e.g. stored XSS case).
  276 |         await run('Discover fixture questions and answer keys', async () => {
  277 |           const exams = await this.db.exam.findMany({ where: { examSetId: { in: this.setIds } }, select: { examId: true } });
  278 |           const questions = await this.db.question.findMany({ where: { group: { part: { examId: { in: exams.map(e => e.examId) } } } }, select: { questionId: true } });
  279 |           this.questionIds.push(...questions.map(q => q.questionId));
  280 |           if (this.redis && exams.length) await this.redis.del(...exams.map(e => answerKey(e.examId)));
  281 |         });
  282 |         await run('Delete exam sets', () => this.db.examSet.deleteMany({ where: { examSetId: { in: this.setIds } } }));
  283 |         await run('Delete questions', () => this.db.question.deleteMany({ where: { questionId: { in: this.questionIds } } }));
  284 |         await run('Delete courses', () => this.db.course.deleteMany({ where: { courseId: { in: this.courseIds } } }));
  285 |         await run('Delete temporary accounts', () => this.db.account.deleteMany({ where: { accountId: { in: this.accountIds } } }));
  286 |       }
  287 |     } finally {
  288 |       await run('Disconnect Redis', async () => { this.redis?.disconnect(); });
  289 |       await run('Disconnect PostgreSQL', async () => { await this.db?.$disconnect(); });
  290 |     }
  291 |     if (failures.length) throw new Error('Fixture cleanup failed:\n' + failures.join('\n'));
  292 |   }
  293 | }
  294 | 
  295 | export function useAttFixture(namespace: 'ITATT' | 'ITMON' | 'ITEXM' | 'SECATT' | 'SECMON' | 'SECSEC' = 'ITATT') {
  296 |   let f: AttFixture;
  297 |   beforeEach(async () => {
  298 |     f = new AttFixture(namespace);
  299 |     await f.init();
  300 |   });
  301 |   afterEach(async () => {
  302 |     await f?.cleanup();
  303 |   });
  304 |   return () => f;
  305 | }
  306 | 
  307 | /** Tìm đệ quy khóa trong JSON (dùng kiểm tra lộ đáp án). */
  308 | export function findKeys(value: unknown, keys: string[], pathAcc = '$'): string[] {
  309 |   if (Array.isArray(value)) return value.flatMap((v, i) => findKeys(v, keys, `${pathAcc}[${i}]`));
  310 |   if (value && typeof value === 'object') {
  311 |     return Object.entries(value).flatMap(([k, v]) => [...(keys.includes(k) ? [`${pathAcc}.${k}`] : []), ...findKeys(v, keys, `${pathAcc}.${k}`)]);
  312 |   }
  313 |   return [];
  314 | }
  315 | 
  316 | /** Thứ tự phần/nhóm/câu/lựa chọn để so sánh hai phản hồi đề. */
  317 | export const orderOf = (parts: any[]) =>
  318 |   parts.flatMap((p: any) =>
  319 |     (p.questionGroup ?? []).flatMap((g: any) =>
  320 |       (g.questions ?? []).map((q: any) => `${p.partId}/${g.groupId}/${q.questionId}:${JSON.stringify(q.options)}`),
  321 |     ),
  322 |   );
  323 | 
  324 | const REDIS_CONTAINER = 'itest_test_redis';
  325 | /** Dừng / chạy lại Redis test thật (docker). Chỉ chạy khi ATT_INFRA_FAULT=yes trên container local đã xác minh. */
  326 | export function redisContainer(action: 'stop' | 'start') {
  327 |   assertLocal();
  328 |   if (process.env.ATT_INFRA_FAULT !== 'yes') throw new Error('Explicit ATT_INFRA_FAULT=yes required');
  329 |   const inspect = JSON.parse(execFileSync('docker', ['inspect', REDIS_CONTAINER], { encoding: 'utf8' }))[0];
  330 |   // PortBindings là cấu hình tĩnh, vẫn đọc được khi container đã dừng (NetworkSettings.Ports thì rỗng).
  331 |   if (inspect.Name !== '/' + REDIS_CONTAINER || !inspect.HostConfig?.PortBindings?.['6379/tcp']?.some((p: any) => p.HostPort === '6380')) {
  332 |     throw new Error('Refusing to touch an unverified Redis container');
  333 |   }
  334 |   execFileSync('docker', [action, ...(action === 'stop' ? ['-t', '2'] : []), REDIS_CONTAINER], { stdio: 'ignore', timeout: 20000 });
  335 | }
  336 | export async function waitRedisReady(redis: any) {
  337 |   for (let i = 0; i < 40; i++) {
  338 |     try {
  339 |       if (redis.status !== 'ready') await redis.connect().catch(() => undefined);
  340 |       if ((await redis.ping()) === 'PONG') return;
  341 |     } catch {
  342 |       /* đợi Redis */
  343 |     }
  344 |     await sleep(500);
  345 |   }
  346 |   throw new Error('Redis did not recover');
  347 | }
  348 | /** Gọi request nhưng biến lỗi timeout thành kết quả 'TIMEOUT' để ghi nhận hành vi treo. */
```