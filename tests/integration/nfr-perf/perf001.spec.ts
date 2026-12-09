import { mkdtemp, unlink, rmdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { api, denied, listData, ok } from '../ses/ses.helper';
import { STUDENT, usePerfFixture } from './perf.helper';

type BulkAccount = { username: string; password: string; code: string };
type Spreadsheet = typeof import('../../../../itest_fe/node_modules/xlsx');
const frontendRequire = createRequire(resolve(__dirname, '../../../../itest_fe/package.json'));

describe('NFR-PERF-001 - Integration: Phân trang và nhập hàng loạt', () => {
  const fixture = usePerfFixture();

  it('IT-PERF001-01: Áp dụng giới hạn phân trang trên ba API danh sách', async () => {
    const f = fixture();
    await f.seedAccounts(150);
    const { examSetId } = await f.set(25);
    await f.db.examSession.createMany({
      data: Array.from({ length: 25 }, (_, index) => ({ ...f.body(examSetId, String(index)), createdBy: f.admin })),
    });
    const endpoints = [
      { route: '/accounts', total: await f.db.account.count({ where: { deletedAt: null } }) },
      { route: api, total: await f.db.examSession.count() },
      { route: '/exams/exam-set/' + examSetId, total: await f.db.exam.count({ where: { examSetId } }) },
    ];
    const defaults = [];
    for (const { route, total } of endpoints) {
      const initial = listData(await (await f.http('get', route)).req);
      expect(initial.meta).toMatchObject({
        total, page: 1, totalPages: Math.ceil(total / initial.meta.limit),
        hasNextPage: total > initial.meta.limit, hasPrevPage: false,
      });
      expect(initial.items).toHaveLength(Math.min(initial.meta.limit, total));
      defaults.push({ route, limit: initial.meta.limit, count: initial.items.length });
      const max = listData(await (await f.http('get', route)).req.query({ limit: 100 }));
      expect(max.meta).toMatchObject({ total, page: 1, limit: 100, totalPages: Math.ceil(total / 100), hasNextPage: total > 100 });
      expect(max.items).toHaveLength(Math.min(total, 100));
      for (const [field, value] of [['limit', 101], ['limit', 0], ['page', 0]] as const) {
        const res = await (await f.http('get', route)).req.query({ [field]: value });
        denied(res);
        expect(res.status).toBe(400);
        expect(res.body.message).toContain(field);
      }
    }
    expect(defaults).toEqual(endpoints.map(({ route, total }) => ({ route, limit: 20, count: Math.min(20, total) })));
  });

  it('IT-PERF001-02: Nhập 500 tài khoản từ Excel và từ chối lô có dòng trùng', async () => {
    const f = fixture();
    const xlsx: Spreadsheet = frontendRequire('xlsx');
    const directory = await mkdtemp(join(tmpdir(), 'itest-perf-'));
    const validFile = join(directory, 'students_500.xlsx');
    const duplicateFile = join(directory, 'students_500_dup.xlsx');
    const rows = Array.from({ length: 500 }, (_, index) => ({
      username: `${f.prefix}-SV${String(index + 1).padStart(8, '0')}`,
      password: 'Abc12345',
      code: `${f.prefix}-26A${String(index + 1).padStart(7, '0')}`,
    }));
    const usernames = rows.map(({ username }) => username);
    f.trackAccounts(usernames);
    const where = { username: { in: usernames } };
    const writeFile = (path: string, data: BulkAccount[]) => {
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, xlsx.utils.json_to_sheet(data), 'Students');
      xlsx.writeFile(workbook, path);
    };
    const upload = async (file: string) => {
      const { req } = await f.longPost('/accounts/bulk', 90_000);
      const start = performance.now();
      const workbook = xlsx.readFile(file);
      const accounts = xlsx.utils.sheet_to_json<BulkAccount>(workbook.Sheets[workbook.SheetNames[0]])
        .map(({ username, password, code }) => ({ username: String(username).trim(), password: String(password).trim(), code: String(code).trim() }));
      expect(accounts).toEqual(rows);
      const res = await req.send({ roleName: STUDENT, accounts });
      return { res, elapsed: performance.now() - start };
    };

    try {
      writeFile(validFile, rows);
      const valid = await upload(validFile);
      console.info(`PERF bulk 500: ${valid.elapsed.toFixed(1)} ms`);
      const inserted = await f.db.account.findMany({ where, include: { student: true, profile: true, role: true } });
      await f.removeAccounts(usernames);
      const duplicate = rows[249];
      const role = await f.db.role.findFirstOrThrow({ where: { roleName: STUDENT } });
      const existing = await f.db.account.create({ data: { username: duplicate.username, roleId: role.roleId, type: 'LOCAL' } });
      writeFile(duplicateFile, rows);
      const invalid = await upload(duplicateFile);
      const outcome = ({ status, body }: typeof valid.res) => ({ status, message: body.message });
      expect({ valid: outcome(valid.res), duplicate: outcome(invalid.res), insertedCount: inserted.length }).toEqual({
        valid: { status: 201, message: 'Tạo danh sách tài khoản thành công' },
        duplicate: { status: 409, message: expect.stringContaining(duplicate.username) },
        insertedCount: 500,
      });
      expect(ok(valid.res)).toHaveLength(500);
      denied(invalid.res);
      expect(invalid.res.body.data).toBeNull();
      expect(await f.db.account.findMany({ where, include: { student: true } })).toEqual([{ ...existing, student: null }]);

      const byUsername = new Map(inserted.map((account) => [account.username, account]));
      for (const row of rows) {
        const account = byUsername.get(row.username);
        expect(account).toMatchObject({ role: { roleName: STUDENT }, student: { studentCode: row.code }, profile: expect.any(Object) });
        expect(account?.password).toMatch(/^\$2[aby]\$/);
      }
      await f.assertPasswordHash(rows[0].password, byUsername.get(rows[0].username)!.password);
      expect(valid.elapsed).toBeLessThanOrEqual(60_000);
    } finally {
      for (const file of [validFile, duplicateFile]) {
        await unlink(file).catch((error: NodeJS.ErrnoException) => { if (error.code !== 'ENOENT') throw error; });
      }
      await rmdir(directory);
    }
  }, 180_000);
});
