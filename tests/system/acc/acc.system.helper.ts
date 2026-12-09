import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { assertLocal } from '../../../helpers/integration/environment.helper';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { PrismaClient } from '../../../../itest_backend/src/generated/prisma/client';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';

const requireBe = createRequire(path.resolve(process.cwd(), '../itest_backend/package.json'));
const bcrypt = requireBe('bcrypt') as { hash(pw: string, rounds: number): Promise<string> };

export { buildAccountsExcel } from '../../../helpers/browser/excel.helper';
export const loginUi = loginInBrowser;

export class SysAccFixture {
  db!: PrismaClient;
  prefix = 'STACC-' + randomUUID().slice(0, 8);
  private accountIds: string[] = [];

  async init() {
    assertLocal();
    this.db = new PrismaClient();
    await this.db.$connect();
  }

  trackUsername(username: string) {
    return this.db.account.findUnique({ where: { username } }).then((a) => {
      if (a) this.accountIds.push(a.accountId);
      return a;
    });
  }

  async createStudent(suffix: string, opts: { password?: string; status?: 'ACTIVE' | 'INACTIVE' } = {}) {
    const role = await this.db.role.findUniqueOrThrow({ where: { roleName: 'STUDENT' } });
    const username = `${this.prefix}-${suffix}`;
    const hashedPassword = await bcrypt.hash(opts.password ?? SEED_PASSWORD, 10);
    const account = await this.db.account.create({
      data: {
        username,
        password: hashedPassword,
        type: 'LOCAL',
        status: opts.status ?? 'ACTIVE',
        roleId: role.roleId,
      },
    });
    this.accountIds.push(account.accountId);
    await this.db.profile.create({ data: { accountId: account.accountId, fullName: `Sys ${suffix}` } });
    const studentCode = `ST-${this.prefix}-${suffix}`;
    await this.db.student.create({ data: { accountId: account.accountId, studentCode } });
    return { account, username, studentCode };
  }

  async cleanup() {
    try {
      if (!this.db) return;
      // Discover API/UI-created rows even if a success assertion failed before trackUsername.
      const owned = await this.db.account.findMany({ where: { username: { startsWith: this.prefix + '-' } }, select: { accountId: true } });
      this.accountIds = [...new Set([...this.accountIds, ...owned.map(a => a.accountId)])];
      if (this.accountIds.length) {
        await this.db.auditLog.deleteMany({ where: { accountId: { in: this.accountIds } } });
        await this.db.token.deleteMany({ where: { accountId: { in: this.accountIds } } });
        await this.db.account.deleteMany({ where: { accountId: { in: this.accountIds } } });
      }
    } finally {
      await this.db?.$disconnect();
    }
  }
}
