import { api, denied, listData, useFixture } from './ses.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

describe('SES002 - Integration: Tra cứu ca thi', () => {
  const fixture = useFixture();
  it('IT-SES002-01: Lọc kết hợp và đối chiếu PostgreSQL', async () => {
    const f = fixture();
    const set = await f.set(1);
    const date = new Date('2026-12-20T07:00:00Z');
    for(let i=0;i<12;i++) await f.session(set.examSetId, i<5?'KTPM-'+i:'OTHER-'+i,{date:i<5?date:new Date('2026-12-21T07:00:00Z'),status:i<3?'NOT_STARTED':'FINISHED'});
    const search = f.prefix+'-KTPM';
    const expected = await f.db.examSession.findMany({where:{examSessionCode:{contains:search,mode:'insensitive'},status:'NOT_STARTED',date:{gte:new Date('2026-12-20T00:00:00Z'),lt:new Date('2026-12-21T00:00:00Z')}}});
    const res = await (await f.http('get',api)).req.query({search:search.toLowerCase(),status:'NOT_STARTED',date:'2026-12-20',page:1,limit:10});
    const {items,meta}=listData(res);
    expect(res.body.message).toBe('Lấy danh sách ca thi thành công');
    expect(expected).toHaveLength(3);
    expect(items.map((x:any)=>x.examSessionId).sort()).toEqual(expected.map(x=>x.examSessionId).sort());
    expect(meta.total).toBe(3);
    for(const row of items) expect(row).toEqual(expect.objectContaining({examSessionCode:expect.any(String),examSetId:set.examSetId,room:expect.any(String),date:expect.any(String),duration:90,status:'NOT_STARTED'}));
  });
  it('IT-SES002-02: Hợp đồng tìm kiếm examSessionCode của Frontend', async () => {
    const f=fixture(); const set=await f.set(1);
    const match=await f.session(set.examSetId,'KTPM');
    await f.session(set.examSetId,'OTHER');
    const {items}=listData(await (await f.http('get',api)).req.query({examSessionCode:f.prefix+'-KTPM',page:1,limit:10,sortBy:'date',sortOrder:'desc'}));
    expect(items.map((x:any)=>x.examSessionId)).toEqual([match.examSessionId]);
    // API contract only; browser evidence is separately required for this case.
  });
  it('IT-SES002-03: Danh sách ca thi của sinh viên', async () => {
    const f=fixture(); const set=await f.set(1);
    const rows=await Promise.all(Array.from({length:5},(_,i)=>f.session(set.examSetId,'MY-'+i,{status:i===0?'FINISHED':'IN_PROGRESS'})));
    for(let i=0;i<5;i++) await f.register(rows[i].examSessionId,i<3?0:1,i===2?'CANCELLED':'REGISTERED');
    await f.attempt(rows[0].examSessionId,0,set.exams[0].examId,{status:'COMPLETED',endTime:new Date()});
    const route=api+'/my-sessions';
    const query={search:f.prefix,page:1,limit:10};
    const all=listData(await (await f.http('get',route,SEED_ACCOUNTS.STUDENT_1)).req.query(query));
    expect(all.items.map((x:any)=>x.examSessionId).sort()).toEqual(rows.slice(0,2).map(x=>x.examSessionId).sort());
    expect(all.items.find((x:any)=>x.examSessionId===rows[0].examSessionId)).toMatchObject({attemptStatus:'COMPLETED',isAccessGranted:true});
    expect(all.items.find((x:any)=>x.examSessionId===rows[1].examSessionId)).toMatchObject({attemptStatus:null,isAccessGranted:true});
    const filtered=listData(await (await f.http('get',route,SEED_ACCOUNTS.STUDENT_1)).req.query({...query,status:'FINISHED'}));
    expect(filtered.items.map((x:any)=>x.examSessionId)).toEqual([rows[0].examSessionId]);
  });
  it('IT-SES002-04: Giảng viên lọc ca theo học phần', async () => {
    const f=fixture(); const c1=await f.course(),c2=await f.course(),c3=await f.course([f.otherTeacher]);
    const sets=await Promise.all([c1,c2,c3].map(c=>f.set(1,c)));
    const expected=[];
    for(let i=0;i<3;i++) for(let j=0;j<i+2;j++){const s=await f.session(sets[i].examSetId,'COURSE-'+i+'-'+j);if(i===0)expected.push(s.examSessionId);}
    const {items,meta}=listData(await (await f.http('get',api+'/teacher-sessions',SEED_ACCOUNTS.TEACHER_1)).req.query({courseId:c1,search:f.prefix,page:1,limit:20}));
    expect(items.map((x:any)=>x.examSessionId).sort()).toEqual(expected.sort());expect(meta.total).toBe(2);
  });
  const fault = process.env.SES_DB_FAULT === 'yes' ? it : it.skip;
  fault('IT-SES002-05: Lỗi PostgreSQL khi tra cứu', async () => {
    const f=fixture(); const set=await f.set(1);const s=await f.session(set.examSetId);
    const requests=[(await f.http('get',api)).req,(await f.http('get',api+'/'+s.examSessionId)).req];
    const {withDatabasePaused}=await import('./ses.fault');
    await withDatabasePaused(async()=>{for(const req of requests){const res=await req;denied(res);expect(res.body.message).toEqual(expect.any(String));expect(res.body.data??null).toBeNull();}});
    // Browser error-state evidence is separately required.
  },90000);
});
