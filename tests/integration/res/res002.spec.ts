import { useResFixture, setup, resultRow, assign, call, ok, denied, listData, grad, teacher, teacher2 } from './res.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { withStudents } from '../reg/reg.helper';
describe('RES002 - Integration: Phân công chấm',()=>{
 const fixture=useResFixture();
 async function three(f:ReturnType<typeof fixture>){
  const x=await setup(f);const rows=[];for(let i=0;i<3;i++)rows.push(await resultRow(f,x.s.examSessionId,x.e.examId,i));return {...x,ids:rows.map(v=>v.r.resultId)};
 }
 it('IT-RES002-01: Phân công loại bỏ teacherId trùng',async()=>{
  const f=fixture(),x=await three(f);
  const res=await call(f,'post',grad+'/assign',undefined,{examSessionCode:x.s.examSessionCode,teacherIds:[f.teacher,f.otherTeacher,f.teacher],role:'REVIEWER'});
  expect(ok(res).count).toBe(6);expect(res.body.message).toBe('Phân công người chấm thành công');
  const rows=await f.db.resultGrading.findMany({where:{resultId:{in:x.ids}}});
  expect(rows).toHaveLength(6);
  for(const resultId of x.ids)for(const teacherId of [f.teacher,f.otherTeacher])expect(rows).toEqual(expect.arrayContaining([expect.objectContaining({resultId,teacherId,role:'REVIEWER',status:'ASSIGNED'})]));
 });
 it('IT-RES002-02: Điều chuyển công việc',async()=>{
  const f=fixture(),x=await three(f);
  for(const id of x.ids)await assign(f,id,f.teacher,'FINAL_APPROVER');
  const res=await call(f,'patch',grad+'/reassign',undefined,{examSessionCode:x.s.examSessionCode,oldTeacherId:f.teacher,newTeacherId:f.otherTeacher,role:'FINAL_APPROVER'});
  expect(ok(res).count).toBe(3);expect(res.body.message).toBe('Đổi người chấm thành công');
  const rows=await f.db.resultGrading.findMany({where:{resultId:{in:x.ids}}});expect(rows).toHaveLength(3);expect(rows.every(r=>r.teacherId===f.otherTeacher&&r.role==='FINAL_APPROVER')).toBe(true);
  const query={examSessionCode:x.s.examSessionCode,status:'ASSIGNED',limit:100};
  const old=listData(await (await f.http('get',grad+'/me',teacher)).req.query(query));
  const next=listData(await (await f.http('get',grad+'/me',teacher2)).req.query(query));
  expect(old.meta.total).toBe(0);expect(next.meta.total).toBe(3);expect(next.items.map((r:any)=>r.resultId).sort()).toEqual(x.ids.sort());
 });
 it('IT-RES002-03: Lọc, tìm kiếm, phân trang công việc',async()=>{
  const f=fixture(),x=await setup(f),other=await f.session((await f.set(1)).examSetId,undefined,{status:'FINISHED'});
  await withStudents(f,25,async students=>{
   for(let i=0;i<25;i++){
    const st=students[i],sid=i<15?x.s.examSessionId:other.examSessionId;
    await f.db.examRegistration.create({data:{examSessionId:sid,studentCode:st.studentCode,fullName:'RES '+i,candidateNumber:'R'+i}});
    const a=await f.db.examAttempt.create({data:{examSessionId:sid,studentId:st.studentId,examId:x.e.examId,examCode:'101',ip:'127.0.0.1',status:'COMPLETED'}});
    const r=await f.db.result.create({data:{examAttemptId:a.examAttemptId,scoreDetail:{totalScore:i}}});
    await f.db.resultGrading.create({data:{resultId:r.resultId,teacherId:f.teacher,status:i<15?'ASSIGNED':'COMPLETED',gradedAt:new Date(1700000000000+i*1000)}});
   }
   const expected=await f.db.resultGrading.findMany({where:{teacherId:f.teacher,status:'ASSIGNED',result:{examAttempt:{examSessionId:x.s.examSessionId}}},orderBy:{gradedAt:'asc'}});
   const p=listData(await (await f.http('get',grad+'/me',teacher)).req.query({examSessionCode:x.s.examSessionCode.toLowerCase(),status:'ASSIGNED',page:2,limit:5,sortOrder:'asc'}));
   expect(p.meta.total).toBe(15);expect(p.items.map((r:any)=>r.resultGradingId)).toEqual(expected.slice(5,10).map(r=>r.resultGradingId));
   const search=listData(await (await f.http('get',grad)).req.query({search:students[0].studentCode.toLowerCase(),limit:100}));
   expect(search.meta.total).toBe(1);expect(search.items[0].studentCode).toBe(students[0].studentCode);
   const bad=await (await f.http('get',grad+'/me',teacher)).req.query({limit:101});expect(bad.status).toBe(400);denied(bad);
  });
 },60000);
 it('IT-RES002-04: Phân công đồng thời không trùng hoặc dở dang',async()=>{
  const f=fixture(),x=await three(f);
  const t=await f.db.teacher.findFirstOrThrow({where:{account:{username:SEED_ACCOUNTS.TEACHER_UNASSIGNED}}});
  const sets=[[f.teacher,f.otherTeacher],[f.otherTeacher,t.teacherId]];
  const responses=await Promise.all(sets.map(teacherIds=>call(f,'post',grad+'/assign',undefined,{examSessionCode:x.s.examSessionCode,teacherIds,role:'REVIEWER'})));
  const succeeded=responses.map((r,i)=>({r,i})).filter(v=>v.r.status>=200&&v.r.status<300);
  expect(succeeded.length).toBeGreaterThanOrEqual(1);
  for(const r of responses)if(r.status>=400){denied(r);expect(r.status).toBeLessThan(500);}else ok(r);
  const expected=[...new Set(succeeded.flatMap(v=>sets[v.i]))].flatMap(teacherId=>x.ids.map(resultId=>resultId+'|'+teacherId+'|REVIEWER')).sort();
  const rows=await f.db.resultGrading.findMany({where:{resultId:{in:x.ids}}});
  expect(rows.map(r=>r.resultId+'|'+r.teacherId+'|'+r.role).sort()).toEqual(expected);
 });
});
