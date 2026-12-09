import { denied, listData, ok } from '../ses/ses.helper';
import { gradings, TEACHER, THIRD_TEACHER, useResFixture } from './res.helper';

type GradingListItem = { resultGradingId: string; role: string };

describe('RES002 - Integration: Phân công và danh sách chấm', () => {
  const fixture = useResFixture();

  it('IT-RES002-01: Phân công đủ kết quả và loại giảng viên trùng', async () => {
    const f = fixture();
    const { session, resultIds } = await f.seedResults(3);
    const res = await (await f.http('post', gradings + '/assign')).req.send({
      examSessionCode: session.examSessionCode, role: 'REVIEWER',
      teacherIds: [f.teacher, f.otherTeacher, f.teacher],
    });
    expect(ok(res)).toMatchObject({ count: 6 });
    expect(res.body.message).toBe('Phân công người chấm thành công');
    const assignments = await f.db.resultGrading.findMany({
      where: { resultId: { in: resultIds } }, select: { resultId: true, teacherId: true, role: true, status: true },
    });
    expect(assignments).toHaveLength(6);
    expect(assignments).toEqual(expect.arrayContaining(resultIds.flatMap((resultId) => [f.teacher, f.otherTeacher].map(
      (teacherId) => ({ resultId, teacherId, role: 'REVIEWER', status: 'ASSIGNED' }),
    ))));
  });

  it('IT-RES002-02: Điều chuyển đồng bộ dữ liệu với danh sách của hai giảng viên', async () => {
    const f = fixture();
    const { session, resultIds } = await f.seedResults(3);
    const { examSessionCode } = session;
    const { teacherId: newTeacherId } = await f.db.teacher.findFirstOrThrow({ where: { account: { username: THIRD_TEACHER } } });
    const role = 'FINAL_APPROVER';
    ok(await (await f.http('post', gradings + '/assign')).req.send({ examSessionCode, teacherIds: [f.teacher], role }));
    const oldList = () => f.http('get', gradings + '/me', TEACHER).then(({ req }) => req.query({ examSessionCode, status: 'ASSIGNED' }));
    const before = listData(await oldList());
    expect(before.meta.total).toBe(3);
    const res = await (await f.http('patch', gradings + '/reassign')).req.send({
      examSessionCode, oldTeacherId: f.teacher, newTeacherId, role,
    });
    expect(ok(res)).toMatchObject({ count: 3 });
    expect(res.body.message).toBe('Đổi người chấm thành công');
    const rows = await f.db.resultGrading.findMany({ where: { resultId: { in: resultIds } } });
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(expect.arrayContaining(resultIds.map((resultId) => expect.objectContaining({
      resultId, teacherId: newTeacherId, role, status: 'ASSIGNED',
    }))));

    const newList = listData<GradingListItem>(await (await f.http('get', gradings + '/me', THIRD_TEACHER)).req.query({ examSessionCode }));
    expect(newList.meta.total).toBe(3);
    expect(newList.items.every((item) => item.role === role)).toBe(true);
    expect(newList.items.map((item) => item.resultGradingId).sort()).toEqual(rows.map((row) => row.resultGradingId).sort());
    const after = listData(await oldList());
    expect(after.items).toEqual([]);
    expect(after.meta.total).toBe(0);
  });

  it('IT-RES002-03: Lọc, tìm theo tiền tố và phân trang danh sách chấm', async () => {
    const f = fixture();
    const first = await f.seedResults(15);
    const second = await f.seedResults(10);
    const assigned = [...first.resultIds.slice(0, 13), ...second.resultIds.slice(0, 2)];
    const completed = [...first.resultIds.slice(13), ...second.resultIds.slice(2)];
    for (const [status, ids] of [['ASSIGNED', assigned], ['COMPLETED', completed]] as const) {
      await f.db.resultGrading.createMany({
        data: ids.map((resultId, index) => ({ resultId, teacherId: f.teacher, status, gradedAt: new Date(1000 * index) })),
      });
    }
    const examSessionCode = first.session.examSessionCode.slice(0, -2).toLowerCase();
    const expected = await f.db.resultGrading.findMany({
      where: { resultId: { in: first.resultIds }, teacherId: f.teacher, status: 'ASSIGNED' }, orderBy: { gradedAt: 'asc' },
    });
    const page = listData<GradingListItem>(await (await f.http('get', gradings + '/me', TEACHER)).req.query({
      examSessionCode, status: 'ASSIGNED', page: 2, limit: 5, sortOrder: 'asc',
    }));
    expect(page.meta).toMatchObject({ total: expected.length, page: 2, limit: 5, hasNextPage: true });
    expect(page.items.map((item) => item.resultGradingId)).toEqual(expected.slice(5, 10).map((row) => row.resultGradingId));

    const rows = await f.db.resultGrading.findMany({
      where: { resultId: { in: [...assigned, ...completed] } },
      include: { result: { include: { examAttempt: { include: { student: true } } } } },
    });
    // Every fixture student starts with the scoped prefix. A mid-code term must match none.
    for (const search of [f.prefix.toLowerCase(), f.prefix.slice(2).toLowerCase()]) {
      const matching = rows.filter(({ result }) => result.examAttempt.student.studentCode.toLowerCase().startsWith(search));
      const list = listData<GradingListItem>(await (await f.http('get', gradings)).req.query({ search, limit: 100 }));
      expect(list.meta.total).toBe(matching.length);
      expect(list.items.map((item) => item.resultGradingId).sort()).toEqual(matching.map((row) => row.resultGradingId).sort());
    }
    const invalid = await (await f.http('get', gradings)).req.query({ limit: 101 });
    denied(invalid);
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toMatch(/limit/);
  });

  it('IT-RES002-04: Phân công đồng thời không sinh bản ghi trùng hoặc dở dang', async () => {
    const f = fixture();
    const { session, resultIds } = await f.seedResults(3);
    const { teacherId: thirdTeacher } = await f.db.teacher.findFirstOrThrow({ where: { account: { username: THIRD_TEACHER } } });
    const requests = [[f.teacher, f.otherTeacher], [f.otherTeacher, thirdTeacher]];
    await f.token();
    const tokenRequests = await Promise.all(requests.map(() => f.http('post', gradings + '/assign')));
    const responses = await Promise.all(tokenRequests.map(({ req }, index) => req.send({
      examSessionCode: session.examSessionCode, role: 'REVIEWER', teacherIds: requests[index],
    })));
    const successfulTeacherIds = new Set<string>();
    responses.forEach((res, index) => {
      if (res.status >= 400) {
        denied(res);
      } else {
        ok(res);
        requests[index].forEach((teacherId) => successfulTeacherIds.add(teacherId));
      }
    });
    expect(successfulTeacherIds.size).toBeGreaterThanOrEqual(2);
    const rows = await f.db.resultGrading.findMany({ where: { resultId: { in: resultIds } } });
    expect(rows.every(({ role, status }) => role === 'REVIEWER' && status === 'ASSIGNED')).toBe(true);
    expect(rows.map(({ resultId, teacherId }) => resultId + '/' + teacherId).sort()).toEqual(
      resultIds.flatMap((resultId) => [...successfulTeacherIds].map((teacherId) => resultId + '/' + teacherId)).sort(),
    );
  });
});
