import { api, denied, ok, useFixture } from './exm.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

describe('EXM001 - Integration: Quản lý bộ đề', () => {
  const fixture = useFixture();

  it('IT-EXM001-01: Danh sách bộ đề phối hợp repository và PostgreSQL, chỉ trả bộ đề chưa xóa', async () => {
    const f = fixture();
    const visible = await f.set(`${f.namespace}-visible`);
    const deleted = await f.set(`${f.namespace}-deleted`);
    await f.db.examSet.update({ where: { examSetId: deleted.examSetId }, data: { deletedAt: new Date() } });
    const response = await (await f.http('get', api)).query({ search: f.namespace, page: 1, limit: 10 });
    const data = ok(response);
    const items = Array.isArray(data) ? data : data.data;
    const meta = response.body.meta ?? data.meta;
    const rows = await f.db.examSet.findMany({ where: { name: { contains: f.namespace }, deletedAt: null } });
    expect(items.map((x: any) => x.examSetId).sort()).toEqual(rows.map(x => x.examSetId).sort());
    expect(items.map((x: any) => x.examSetId)).toContain(visible.examSetId);
    expect(items.map((x: any) => x.examSetId)).not.toContain(deleted.examSetId);
    expect(meta.total).toBe(rows.length);
    expect(items[0]).toEqual(expect.objectContaining({ course: { courseId: f.courseId, name: expect.any(String) } }));
  });

  it('IT-EXM001-02: Tạo bộ đề lưu đúng trạng thái theo vai trò', async () => {
    const f = fixture();
    const name = `${f.namespace}-admin-created`;
    const created = ok(await (await f.http('post', api)).send({ name, courseId: f.courseId }));
    f.setIds.push(created.examSetId);
    const row = await f.db.examSet.findUniqueOrThrow({ where: { examSetId: created.examSetId } });
    expect(row).toMatchObject({ name, courseId: f.courseId, createdBy: f.adminId, status: 'APPROVED', deletedAt: null });

    const teacherName = `${f.namespace}-teacher-created`;
    const teacherCreated = ok(await (await f.http('post', api, SEED_ACCOUNTS.TEACHER_1)).send({ name: teacherName, courseId: f.courseId }));
    f.setIds.push(teacherCreated.examSetId);
    expect(await f.db.examSet.findUniqueOrThrow({ where: { examSetId: teacherCreated.examSetId } })).toMatchObject({ name: teacherName, status: 'PENDING' });
  });

  it('IT-EXM001-03: Unique name trong cùng course trả lỗi chuẩn và không tạo thêm row', async () => {
    const f = fixture();
    const existing = await f.set(`${f.namespace}-duplicate`);
    const before = await f.db.examSet.count({ where: { courseId: f.courseId } });
    const response = await (await f.http('post', api)).send({ name: existing.name, courseId: f.courseId });
    denied(response);
    expect(response.body.message).toEqual(expect.any(String));
    expect(await f.db.examSet.count({ where: { courseId: f.courseId } })).toBe(before);
  });

  it('IT-EXM001-04: Xóa mềm bộ đề không xóa đề thi hoặc ca thi tham chiếu', async () => {
    const f = fixture();
    const set = await f.set();
    const seededExam = await f.exam(set.examSetId);
    const deleted = ok(await (await f.http('delete', `${api}/${set.examSetId}`)));
    expect(deleted.examSetId).toBe(set.examSetId);
    expect(await f.db.examSet.findUniqueOrThrow({ where: { examSetId: set.examSetId } })).toMatchObject({ deletedAt: expect.any(Date) });
    expect(await f.db.exam.findUniqueOrThrow({ where: { examId: seededExam.exam.examId } })).toMatchObject({ examSetId: set.examSetId });
  });

  const fault = process.env.SES_DB_FAULT === 'yes' ? it : it.skip;
  fault('IT-EXM001-05: DB lỗi khi cập nhật bộ đề trả lỗi, dữ liệu giữ nguyên', async () => {
    const f = fixture();
    const row = await f.set();
    const req = await f.http('put', `${api}/${row.examSetId}`);
    const { withDatabasePaused } = await import('../ses/ses.fault');
    await withDatabasePaused(async () => denied(await req.send({ name: `${f.namespace}-changed` })));
    expect(await f.db.examSet.findUniqueOrThrow({ where: { examSetId: row.examSetId } })).toMatchObject({ name: row.name });
  }, 90000);
});
