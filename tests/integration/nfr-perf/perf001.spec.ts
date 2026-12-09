import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { usePerfFixture, setup, call, ok, denied, listData } from './perf.helper';
describe('PERF001 - Phân trang và nhập hàng loạt',()=>{
 const fixture=usePerfFixture();
 it('IT-PERF001-01: Pagination mặc định và giới hạn',async()=>{
  const f=fixture(),x=await setup(f);
  const seed=await f.db.account.findUniqueOrThrow({where:{accountId:f.students[0].accountId}});
  const names=Array.from({length:150},(_,i)=>f.prefix+'-page-'+i);
  try{
   await f.db.account.createMany({data:names.map(username=>({username,roleId:seed.roleId,type:'LOCAL'}))});
   for(const route of ['/accounts','/exam-sessions','/exams/exam-set/'+x.set.examSetId]){
    const normal=listData(await call(f,'get',route));
    expect(normal.meta.limit).toBe(20);expect(normal.items.length).toBeLessThanOrEqual(20);
    expect(normal.items.length).toBe(Math.min(normal.meta.total,20));
    const max=listData(await call(f,'get',route+'?limit=100'));
    expect(max.meta.limit).toBe(100);expect(max.items.length).toBe(Math.min(max.meta.total,100));
    for(const query of ['limit=101','limit=0','page=0']){
     const res=await call(f,'get',route+'?'+query);expect(res.status).toBe(400);denied(res);
    }
   }
  }finally{await f.db.account.deleteMany({where:{username:{in:names}}});}
 },60000);
 const bulk=process.env.PERF_BULK_500==='yes'?it:it.skip;
 bulk('IT-PERF001-02: API bulk 500 tài khoản (API portion)',async()=>{
  const f=fixture();
  const make=(tag:string)=>Array.from({length:500},(_,i)=>({username:f.prefix+'-'+tag+'-'+i,password:'Sv@12345',code:f.prefix+'-'+tag+'-'+i}));
  const valid=make('ok'),invalid=make('bad');
  const names=[...valid,...invalid].map(v=>v.username);
  try{
   const t0=performance.now();
   const response=await call(f,'post','/accounts/bulk',undefined,{roleName:'STUDENT',accounts:valid},120000);
   const elapsed=performance.now()-t0;console.info('PERF001-02 API elapsed ms:',elapsed);
   ok(response);expect(elapsed).toBeLessThanOrEqual(60000);
   const rows=await f.db.account.findMany({where:{username:{in:valid.map(v=>v.username)}},include:{student:true,profile:true}});
   expect(rows).toHaveLength(500);
   for(const row of rows){expect(row.password).toMatch(/^\$2[aby]\$/);expect(row.profile).not.toBeNull();expect(row.student?.studentCode).toBe(valid.find(v=>v.username===row.username)?.code);}
   invalid[249].username=valid[249].username;
   const bad=await call(f,'post','/accounts/bulk',undefined,{roleName:'STUDENT',accounts:invalid},120000);
   denied(bad);expect(bad.body.message).toEqual(expect.any(String));
   // Source requires line 250 identification, not just a generic duplicate message.
   expect(JSON.stringify(bad.body)).toMatch(/250/);
   const after=await f.db.account.findMany({where:{username:{in:names}},select:{username:true}});
   console.info('PERF001-02 rows after invalid batch:',after.length);
   // Bulk transaction is all-or-nothing; if team adopts partial import, revise only with approved business rule.
   expect(after).toHaveLength(500);
  }finally{await f.db.account.deleteMany({where:{username:{in:names}}});}
 },300000);
});
