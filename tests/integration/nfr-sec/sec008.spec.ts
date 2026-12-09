import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { denied, ok, useFixture } from './sec.helper';

describe('NFR-SEC008 - Integration: Chuỗi Guard toàn cục JwtAuthGuard → RolesGuard → Controller', () => {
  const fixture = useFixture();

  it('IT-SEC008-01: Phân biệt 401 khi thiếu token, 403 khi sai vai trò và 201 khi đúng vai trò ADMIN/TEACHER', async () => {
    const f = fixture();
    const dto = { username: `${f.prefix}-sv960`, password: 'Abc12345', roleName: 'STUDENT', code: `${f.prefix}-960` };

    const resStudent = await (await f.http('post', '/accounts', SEED_ACCOUNTS.STUDENT_1)).req.send(dto);
    expect(resStudent.status).toBe(403);
    denied(resStudent);
    expect(await f.db.account.findUnique({ where: { username: dto.username } })).toBeNull();

    const resAdmin = await (await f.http('post', '/accounts', SEED_ACCOUNTS.ADMIN)).req.send(dto);
    expect(resAdmin.status).toBe(201);
    const created = ok(resAdmin);
    f.trackAccount(created.accountId);
    expect(resAdmin.body.message).toBe('Tạo tài khoản thành công');

    const log = await f.waitForAuditLog({ entityName: 'Account', action: 'CREATE', accountId: f.adminId });
    expect(log).toMatchObject({ status: 'SUCCESS', accountId: f.adminId });

    const resNoToken = await request(environment.backendUrl).post('/accounts').send(dto);
    expect(resNoToken.status).toBe(401);
    denied(resNoToken);
    expect(resNoToken.body.message).toBe('Vui lòng đăng nhập');

    const { session } = await f.createInProgressSessionWithExam(f.teacherId, `${f.prefix}-reg`);
    const dtoTeacher = { username: `${f.prefix}-sv961`, password: 'Abc12345', roleName: 'STUDENT', code: `${f.prefix}-961` };
    const resTeacher = await (await f.http('post', `/accounts/${session.examSessionId}`, SEED_ACCOUNTS.TEACHER_1)).req.send(
      dtoTeacher
    );
    expect(resTeacher.status).toBe(201);
    f.trackAccount(ok(resTeacher).accountId);
  });
});
