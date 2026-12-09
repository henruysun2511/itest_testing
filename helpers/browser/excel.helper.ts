import { createRequire } from 'node:module';
import path from 'node:path';

const requireFe = createRequire(path.resolve(process.cwd(), '../itest_fe/package.json'));
export function workbook(headers: string[], rows: string[][], sheetName: string): Buffer {
  const XLSX = requireFe('xlsx');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...rows]), sheetName);
  return XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
}
export function buildAccountsExcel(rows: Array<{username:string;password:string;code:string}>): Buffer {
  return workbook(['username','password','code'], rows.map(r => [r.username,r.password,r.code]), 'Accounts');
}
type Registration = { studentCode:string; fullName:string; dateOfBirth:string; candidateNumber:string };
export function registrationWorkbook(rows: Registration[]): Buffer {
  return workbook(['Mã SV','Họ tên','Ngày sinh','SBD'], rows.map(r => [r.studentCode,r.fullName,r.dateOfBirth,r.candidateNumber]), 'Danh sách');
}
