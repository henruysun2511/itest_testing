import { canAccess } from './res.security.helper';
import { NotFoundException } from '@nestjs/common';
import { UserRole } from 'common/enums/user-role.enum';
import type { PrismaService } from 'modules/prisma/prisma.service';
import { ResultController } from 'modules/result/controllers/result.controller';
import { ResultRepository } from 'modules/result/repositories/result.repository';
import { ResultService } from 'modules/result/services/result.service';
import type { StudentAnswerService } from 'modules/student-answer/services/student-answer.service';

describe('RES004 - Security: Phạm vi truy cập kết quả thi', () => {
  it('SEC-RES004-01: Sinh viên chỉ được xem chi tiết kết quả của mình', async () => {
    const student = { accountId: 'fixture-account', roleName: UserRole.STUDENT, numberCode: 'FIXTURE-OWNER' };
    const makeResult = (id: string, studentCode: string) => ({
      resultId: id,
      status: 'PUBLISHED',
      scoreDetail: { totalScore: 8 },
      examAttempt: {
        studentId: 'fixture-' + studentCode,
        student: { studentCode, account: { profile: null } },
        examSession: null,
      },
    });
    const own = makeResult('fixture-own', student.numberCode);
    const other = Array.from({ length: 20 }, (_, index) => makeResult(`fixture-other-${index}`, `FIXTURE-STUDENT-${index}`));
    const rows = new Map([own, ...other].map(row => [row.resultId, row]));
    const prisma = {
      result: {
        findUnique: jest.fn(async ({ where }: { where: { resultId: string } }) => rows.get(where.resultId) ?? null),
      },
    } as unknown as PrismaService;
    const controller = new ResultController(new ResultService({} as StudentAnswerService, new ResultRepository(prisma)));

    await expect(controller.getResultById(own.resultId, student)).resolves.toMatchObject({
      resultId: own.resultId, studentCode: student.numberCode,
    });
    for (const { resultId } of other) {
      await expect(controller.getResultById(resultId, student)).rejects.toBeInstanceOf(NotFoundException);
    }
    expect(canAccess(ResultController, ResultController.prototype.searchResults, UserRole.ADMIN)).toBe(true);
    expect(canAccess(ResultController, ResultController.prototype.searchResults, UserRole.STUDENT)).toBe(false);
  });
});
