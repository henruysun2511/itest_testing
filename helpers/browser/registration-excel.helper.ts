import { createRequire } from 'node:module';
import path from 'node:path';

// Reuse the existing frontend dependency; do not add an unpinned dependency to testing.
const requireFe = createRequire(path.resolve(process.cwd(), '../itest_fe/package.json'));
type Registration = { studentCode:string; fullName:string; dateOfBirth:string; candidateNumber:string };
export function registrationWorkbook(rows: Registration[]): Buffer {
  const XLSX = requireFe('xlsx');
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Mã SV','Họ tên','Ngày sinh','SBD'],
    ...rows.map(r => [r.studentCode,r.fullName,r.dateOfBirth,r.candidateNumber]),
  ]);
  XLSX.utils.book_append_sheet(wb,ws,'Danh sách');
  return XLSX.write(wb,{bookType:'xlsx',type:'buffer'});
}
