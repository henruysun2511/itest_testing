import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '@helpers/database/seed.constants';
import { denied, extractCookie, ok, useFixture } from './acc.helper';
import { withDatabasePaused } from './acc.fault';

describe('ACC008 - Integration: Quản lý vai trò, phân quyền & token rotation', () => {
  const fixture = useFixture();
  const dbFault = process.env.ACC_DB_FAULT === 'yes' ? it : it.skip;

  it('IT-ACC008-01: Chuỗi TrimInterceptor → ValidationPipe → RoleService → DB chuẩn hóa tên vai trò', async () => {
    const f = fixture();
    const roleNameRaw = `  ${f.prefix}_giam_sat  `;
    const expectedName = `${f.prefix.toUpperCase()}_GIAM_SAT`;

    const res = await (await f.http('post', '/roles', SEED_ACCOUNTS.ADMIN)).req.send({
      roleName: roleNameRaw,
      description: 'Vai trò giám sát',
    });
    const created = ok(res);
    f.trackRole(created.roleId);
    expect(res.body.message).toBe('Tạo quyền thành công');

    const dbRole = await f.db.role.findUniqueOrThrow({ where: { roleId: created.roleId } });
    expect(dbRole.roleName).toBe(expectedName);

    const list = ok(await (await f.http('get', '/roles', SEED_ACCOUNTS.ADMIN)).req);
    expect(list.some((r: any) => r.roleName === expectedName && r.description === 'Vai trò giám sát')).toBe(true);
  });

  it('IT-ACC008-02: Ánh xạ lỗi Prisma P2002 (trùng tên vai trò) và P2025 (không tìm thấy) qua GlobalExceptionFilter', async () => {
    const f = fixture();
    const countBefore = await f.db.role.count();

    const dupRes = await (await f.http('post', '/roles', SEED_ACCOUNTS.ADMIN)).req.send({
      roleName: 'student',
      description: 'x',
    });
    denied(dupRes);
    expect(dupRes.body.message).toBe('Dữ liệu đã tồn tại');

    const missingRes = await (await f.http('put', '/roles/00000000-0000-0000-0000-000000000000', SEED_ACCOUNTS.ADMIN)).req.send({
      description: 'x',
    });
    denied(missingRes);
    expect(missingRes.body.message).toBe('Không tìm thấy dữ liệu');

    expect(await f.db.role.count()).toBe(countBefore);
  });

  it('IT-ACC008-03: Xóa mềm vai trò loại khỏi GET /roles và chặn tạo tài khoản dùng vai trò đã xóa', async () => {
    const f = fixture();
    const roleName = `${f.prefix.toUpperCase()}_GS`;
    const role = await f.db.role.create({ data: { roleName, description: 'Temp' } });
    f.trackRole(role.roleId);

    const delRes = await (await f.http('delete', `/roles/${role.roleId}`, SEED_ACCOUNTS.ADMIN)).req;
    ok(delRes);
    expect(delRes.body.message).toBe('Xóa thành công');

    const dbRole = await f.db.role.findUniqueOrThrow({ where: { roleId: role.roleId } });
    expect(dbRole.deletedAt).not.toBeNull();

    const list = ok(await (await f.http('get', '/roles', SEED_ACCOUNTS.ADMIN)).req);
    expect(list.some((r: any) => r.roleId === role.roleId)).toBe(false);

    const createAccRes = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send({
      username: `${f.prefix}-gs01`,
      password: 'Gs@12345',
      roleName,
      code: 'GS01',
    });
    denied(createAccRes);
  });

  it('IT-ACC008-04: Chuỗi JwtAuthGuard → RolesGuard chặn STUDENT/TEACHER trên endpoint hạn chế và endpoint thiếu @Roles', async () => {
    const f = fixture();

    const postAccStudent = await (await f.http('post', '/accounts', SEED_ACCOUNTS.STUDENT_1)).req.send({
      username: `${f.prefix}-unauth`,
      password: 'Abc12',
      roleName: 'STUDENT',
      code: 'X01',
    });
    expect(postAccStudent.status).toBe(403);
    denied(postAccStudent);

    const settingBefore = await f.db.setting.findFirst();
    for (const user of [SEED_ACCOUNTS.STUDENT_1, SEED_ACCOUNTS.TEACHER_1]) {
      const putSetting = await (await f.http('put', '/settings', user)).req.send({
        logoUrl: 'https://evil.local/logo.png',
      });
      expect(putSetting.status).toBe(403);
      denied(putSetting);
    }
    const settingAfter = await f.db.setting.findFirst();
    expect(settingAfter).toEqual(settingBefore);
  });

  dbFault('IT-ACC008-05: Lỗi cơ sở dữ liệu khi thêm vai trò trả về lỗi và không lưu bản ghi', async () => {
    const f = fixture();
    const roleName = `${f.prefix.toUpperCase()}_LOI_TEST`;
    const token = await f.token(SEED_ACCOUNTS.ADMIN);

    await withDatabasePaused(async () => {
      const res = await request(environment.backendUrl)
        .post('/roles')
        .set('Authorization', `Bearer ${token}`)
        .send({ roleName, description: 'x' });
      denied(res);
    });

    const list = ok(await (await f.http('get', '/roles', SEED_ACCOUNTS.ADMIN)).req);
    expect(list.some((r: any) => r.roleName === roleName)).toBe(false);
  });

  it('IT-ACC008-06: Dùng lại Refresh Token cũ sau khi logout bị từ chối HTTP 401 và không ghi thêm token', async () => {
    const f = fixture();
    const { account, username } = await f.createAccount({ suffix: 'rot', roleName: 'STUDENT' });

    const loginRes = await request(environment.backendUrl).post('/auth/login').send({ username, password: SEED_PASSWORD });
    const at = ok(loginRes).accessToken;
    const rt1 = extractCookie(loginRes, 'refreshToken')!.value;

    ok(
      await request(environment.backendUrl)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${at}`)
        .set('Cookie', `refreshToken=${rt1}`)
    );

    const reuseRes = await request(environment.backendUrl)
      .post('/auth/refresh-token')
      .set('Cookie', `refreshToken=${rt1}`);
    expect(reuseRes.status).toBe(401);
    denied(reuseRes);
    expect(reuseRes.body.message).toBe('Token đã bị thu hồi');
    expect(reuseRes.body.data?.accessToken).toBeUndefined();
    expect(await f.db.token.count({ where: { accountId: account.accountId } })).toBe(0);
  });
});
