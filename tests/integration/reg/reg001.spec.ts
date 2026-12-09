import { payload, reg, registrationRows, rejected, ok, useRegFixture, unknownCode } from './reg.helper';

describe('REG001 - Integration: Đăng ký thi', () => {
  const fixture = useRegFixture();
  it('IT-REG001-01: Thêm danh sách hợp lệ', async () => {
    const f = fixture(); const set = await f.set(1); const s = await f.session(set.examSetId);
    const rows = [payload(f.students[0].studentCode, 1, 'Nguyễn Văn A'), payload(f.students[1].studentCode, 2, 'Trần Thị B')];
    const res = await (await f.http('post', reg + '/' + s.examSessionId)).req.send(rows);
    expect(ok(res)).toMatchObject({ count: 2 });
    expect(res.body.message).toBe('Thêm danh sách thí sinh thi thành công');
    const actual = await registrationRows(f, s.examSessionId);
    expect(actual).toHaveLength(2);
    for (const r of rows) expect(actual.find(x => x.studentCode === r.studentCode)).toMatchObject({ studentCode: r.studentCode, fullName: r.fullName, candidateNumber: r.candidateNumber, dateOfBirth: new Date(r.dateOfBirth), status: 'REGISTERED', isAccessGranted: false });
  });
  it.each(['within-list', 'already-registered'])('IT-REG001-02: Từ chối trùng mã, rollback (%s)', async kind => {
    const f = fixture(); const set = await f.set(1); const s = await f.session(set.examSetId);
    await f.register(s.examSessionId, 0);
    const old = await registrationRows(f, s.examSessionId);
    const duplicate = kind === 'within-list' ? f.students[2].studentCode : f.students[0].studentCode;
    const rows = [payload(kind === 'within-list' ? duplicate : f.students[3].studentCode, 4), payload(duplicate, 5)];
    const res = await (await f.http('post', reg + '/' + s.examSessionId)).req.send(rows);
    // Capture DB state even when the response assertion fails.
    const after = await registrationRows(f, s.examSessionId);
    expect(after).toEqual(old);
    rejected(res); expect(res.body.message).toContain('Dữ liệu đã tồn tại');
    // SRS also requires identification of the duplicate code.
    expect(res.body.message).toContain(duplicate);
  });
  it.each(['empty-name', 'invalid-birth', 'unknown-student'])('IT-REG001-03: Dữ liệu không hợp lệ (%s)', async kind => {
    const f = fixture(); const set = await f.set(1); const s = await f.session(set.examSetId);
    const code = kind === 'unknown-student' ? unknownCode() : f.students[0].studentCode;
    const row = payload(code, 6);
    if (kind === 'empty-name') row.fullName = '';
    if (kind === 'invalid-birth') row.dateOfBirth = '2004-02-31';
    const res = await (await f.http('post', reg + '/' + s.examSessionId)).req.send([row]);
    expect(await registrationRows(f, s.examSessionId)).toEqual([]);
    rejected(res);
    if (kind === 'empty-name') expect(res.body.message).toMatch(/fullName|họ tên/i);
    if (kind === 'invalid-birth') expect(res.body.message).toMatch(/dateOfBirth|ngày sinh/i);
    if (kind === 'unknown-student') expect(res.body.message).toContain(code);
  });
  // IT-REG001-04, IT-REG001-05: manual Chrome + DevTools, see README.
});
