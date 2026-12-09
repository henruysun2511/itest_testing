import { reg, registrationRows, rejected, denied, listData, useRegFixture, withStudents, payload } from './reg.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { withDatabasePaused } from '../ses/ses.fault';

describe('REG002 - Integration: Danh sách thí sinh', () => {
  const fixture = useRegFixture();
  it.each<{ search?: string; status?: string }>([{}, { search: 'nguyễn' }, { status: 'BLOCKED' }, { search: 'nguyễn', status: 'REGISTERED' }])('IT-REG002-01: Lọc và đối chiếu DB (%j)', async query => {
    const f = fixture(); const set = await f.set(1); const s1 = await f.session(set.examSetId); const s2 = await f.session(set.examSetId);
    await withStudents(f, 17, async students => {
      await f.db.examRegistration.createMany({ data: students.map((st,i) => ({ ...payload(st.studentCode, i+1, (i<3?'Nguyễn':'Trần')+' Test '+String(i).padStart(2,'0')), dateOfBirth: new Date('2004-01-25'), examSessionId: i<12?s1.examSessionId:s2.examSessionId, status: i<8?'REGISTERED':i<10?'BLOCKED':i<12?'CANCELLED':'REGISTERED' })) });
      const res = await (await f.http('get', reg+'/'+s1.examSessionId)).req.query({ page:1,limit:10,sortOrder:'asc',...query });
      const {items,meta} = listData(res);
      const expected = (await registrationRows(f,s1.examSessionId)).filter(r => (!query.status || r.status===query.status) && (!query.search || [r.fullName,r.studentCode,r.candidateNumber].some(x=>x.toLowerCase().includes(query.search!.toLowerCase()))));
      expect(meta.total).toBe(expected.length); expect(items).toHaveLength(Math.min(expected.length,10));
      expect(new Set(items.map((x:any)=>x.studentCode)).size).toBe(items.length);
      for (const x of items) { const row=expected.find(r=>r.studentCode===x.studentCode); expect(row).toBeDefined(); expect(x).toMatchObject({registrationId:row!.examRegistrationId,studentCode:row!.studentCode,fullName:row!.fullName,candidateNumber:row!.candidateNumber,status:row!.status,isAccessGranted:row!.isAccessGranted,studentId:students.find(st=>st.studentCode===x.studentCode)!.studentId}); }
    });
  });
  it('IT-REG002-02: API contract phân trang Admin và Giám thị (cần bổ sung UI)', async () => {
    const f = fixture(); const set=await f.set(1); const s=await f.session(set.examSetId);
    await withStudents(f,25,async students=>{
      await f.db.examRegistration.createMany({data:students.map((st,i)=>({studentCode:st.studentCode,fullName:'Test '+String(i).padStart(2,'0'),candidateNumber:'25.0'+String(i).padStart(2,'0'),examSessionId:s.examSessionId,isAccessGranted:i%2===0}))});
      const expected=await f.db.examRegistration.findMany({where:{examSessionId:s.examSessionId},orderBy:{fullName:'asc'},skip:10,take:10});
      for(const user of [SEED_ACCOUNTS.ADMIN,SEED_ACCOUNTS.TEACHER_1]){
        const {items,meta}=listData(await (await f.http('get',reg+'/'+s.examSessionId,user)).req.query({page:2,limit:10,search:'25.0',sortOrder:'asc'}));
        expect(meta.total).toBe(25);expect(items).toHaveLength(10);
        expect(items.map((x:any)=>({studentCode:x.studentCode,fullName:x.fullName,candidateNumber:x.candidateNumber,status:x.status,isAccessGranted:x.isAccessGranted}))).toEqual(expected.map(({studentCode,fullName,candidateNumber,status,isAccessGranted})=>({studentCode,fullName,candidateNumber,status,isAccessGranted})));
      }
    });
  });
  it.each(['00000000-0000-4000-8000-000000000000','abc'])('IT-REG002-03: Mã ca không hợp lệ (%s)', async id => {
    const f = fixture(); const res=await (await f.http('get',reg+'/'+id)).req.query({page:1,limit:10});
    rejected(res);expect(res.body.data??null).toBeNull();expect(res.body.message).toMatch(/không tồn tại|không hợp lệ|không tìm thấy/i);
  });
  const fault=process.env.SES_DB_FAULT==='yes'?it:it.skip;
  fault('IT-REG002-03: PostgreSQL gián đoạn (cần bổ sung UI)', async () => {
    const f = fixture();const set=await f.set(1);const s=await f.session(set.examSetId);await f.register(s.examSessionId,0);
    const req=(await f.http('get',reg+'/'+s.examSessionId)).req.query({page:1,limit:10});
    try {
      await withDatabasePaused(async () => {
        const res = await req;
        denied(res);
        expect(res.body.message).toEqual(expect.any(String));
        // The exception filter can return diagnostic text in data.
        // Reject successful/list-shaped data, not valid error diagnostics.
        const data = res.body.data ?? null;
        expect(data === null || typeof data === 'string').toBe(true);
      });
    } finally {
      // PostgreSQL stop/start invalidates existing Prisma connections.
      await f.db.$disconnect();
      await f.db.$connect();
    }
    expect((await registrationRows(f, s.examSessionId))).toHaveLength(1);
  }, 90000);
});
