import { canAccess } from './res.security.helper';
import { UserRole } from 'common/enums/user-role.enum';
import { ResultGradingController } from 'modules/result-grading/controllers/result-grading.controller';

describe('RES002 - Security: Phân quyền quản lý phân công chấm', () => {
  it('SEC-RES002-01: Chỉ ADMIN được phân công và điều chuyển người chấm', () => {
    const { assignGraders, reassignGrader } = ResultGradingController.prototype;
    const handlers = { assignGraders, reassignGrader };
    const roles = [UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT];

    const policy = Object.entries(handlers).map(([action, handler]) => ({
      action,
      allowedRoles: roles.filter(role => canAccess(ResultGradingController, handler, role)),
    }));

    expect(policy).toEqual([
      { action: 'assignGraders', allowedRoles: [UserRole.ADMIN] },
      { action: 'reassignGrader', allowedRoles: [UserRole.ADMIN] },
    ]);
  });
});
