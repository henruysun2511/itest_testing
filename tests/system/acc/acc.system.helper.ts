import { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { PrismaClient } from '../../../../itest_be/src/generated/prisma/client';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';

const requireBe = createRequire(path.resolve(process.cwd(), '../itest_be/package.json'));
const bcrypt = requireBe('bcrypt') as { hash(pw: string, rounds: number): Promise<string> };

export async function loginUi(page: Page, username: string, password: string) {
  await page.goto('/auth/login');
  await page.getByPlaceholder('Tên đăng nhập').fill(username);
  await page.getByPlaceholder('Mật khẩu').fill(password);
  await page.locator('button[type="submit"]').click();
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8');
    const crc = crc32(e.data);
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(e.data.length, 18);
    local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    locals.push(local, e.data);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(e.data.length, 20);
    central.writeUInt32LE(e.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centrals.push(central);
    offset += local.length + e.data.length;
  }
  const cd = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, eocd]);
}

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function buildAccountsExcel(rows: Array<{ username: string; password: string; code: string }>): Buffer {
  const allRows = [['username', 'password', 'code'], ...rows.map((r) => [r.username, r.password, r.code])];
  const cols = ['A', 'B', 'C'];
  const sheetRows = allRows
    .map(
      (r, idx) =>
        `<row r="${idx + 1}">${r
          .map((v, c) => `<c r="${cols[c]}${idx + 1}" t="inlineStr"><is><t>${xmlEscape(v)}</t></is></c>`)
          .join('')}</row>`
    )
    .join('');

  return buildZip([
    {
      name: '[Content_Types].xml',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'
      ),
    },
    {
      name: '_rels/.rels',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
      ),
    },
    {
      name: 'xl/workbook.xml',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<sheets><sheet name="Accounts" sheetId="1" r:id="rId1"/></sheets></workbook>'
      ),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: Buffer.from(
        '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'
      ),
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      data: Buffer.from(
        `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`
      ),
    },
  ]);
}

export class SysAccFixture {
  db!: PrismaClient;
  prefix = 'ITSYSA-' + randomUUID().slice(0, 8);
  private accountIds: string[] = [];

  async init() {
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
