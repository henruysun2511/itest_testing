import { randomUUID } from 'node:crypto';
import { useResFixture, setup, resultRow, assign, grade, call, ok, denied, listData, results, teacher, teacher2, scores, readResult, score } from './res.helper';
import { withStudents } from '../reg/reg.helper';
describe('RES004 - Integration: Tra cứu kết quả',()=>{
 const fixture=useResFixture();
 async function dataset(f:ReturnType<typeof fixture>,run:(x:any)=>Promise<void>){
  const x=await setup(f),y=await setup(f);
  await withStudents(f,11,async students=>{
   const rows:any[]=[];
   for(let i=0;i<12;i++){
    const st=students[i===11?0:i],s=i<7?x.s:y.s,e=i<7?x.e:y.e;
    await f.db.examRegistration.create({data:{examSessionId:s.examSessionId,studentCode:st.studentCode,fullName:'RES Search '+i,candidateNumber:'R'+i}});
    const a=await f.db.examAttempt.create({data:{examSessionId:s.examSessionId,studentId:st.studentId,examId:e.examId,examCode:'101',ip:'127.0.0.1',status:'COMPLETED'}});
    const r=await f.db.result.create({data:{examAttemptId:a.examAttemptId,status:'PUBLISHED',scoreDetail:{totalScore:3+i%8}}});
    rows.push({resultId:r.resultId,studentCode:st.studentCode,examSessionId:s.examSessionId,totalScore:3+i%8});
   }
   // Scope using DB-backed student code filter to avoid unrelated results.
   // For unfiltered search, compare the whole DB without assuming it contains only fixture data.
   await run({x,y,rows,students});
  });
 }
 it('IT-RES004-01: Search và JSON score range',async()=>{
  const f=fixture();
  await dataset(f,async({x,rows,students})=>{
   const all=listData(await (await f.http('get',results+'/search')).req);
   expect(all.meta.total).toBe(await f.db.result.count());expect(all.items).toHaveLength(Math.min(all.meta.total,all.meta.limit));
   for(const q of [{studentCode:students[0].studentCode.toLowerCase()},{examSessionId:x.s.examSessionId,minTotalScore:5,maxTotalScore:8},{studentCode:'missing-'+randomUUID()}]){
    const page=listData(await (await f.http('get',results+'/search')).req.query(q));
    const expected=rows.filter((r:any)=>('studentCode'in q?r.studentCode.toLowerCase().includes(q.studentCode!):r.examSessionId===q.examSessionId&&r.totalScore>=5&&r.totalScore<=8));
    expect(page.meta.total).toBe(expected.length);expect(page.items.map((r:any)=>r.resultId).sort()).toEqual(expected.map((r:any)=>r.resultId).sort());
   }
  });
 },60000);
 it('IT-RES004-02: Sắp xếp và phân trang',async()=>{
  const f=fixture();
  await dataset(f,async()=>{
   // Full-table reference mirrors the unfiltered source case, including tie break.
   const rows=await f.db.$queryRaw<Array<{result_id:string,total_score:number|null}>>`SELECT result_id, CASE WHEN jsonb_typeof(score_detail->'totalScore')='number' THEN (score_detail->>'totalScore')::float8 ELSE NULL END AS total_score FROM results`;
   for(const [sortOrder,page] of [['asc',1],['desc',3]] as const){
    const expected=[...rows].sort((a,b)=>a.total_score===null?(b.total_score===null?a.result_id.localeCompare(b.result_id):1):b.total_score===null?-1:(sortOrder==='asc'?a.total_score-b.total_score:b.total_score-a.total_score)||a.result_id.localeCompare(b.result_id));
    const d=listData(await (await f.http('get',results+'/search')).req.query({sortOrder,page,limit:5}));
    expect(d.items.map((v:any)=>v.resultId)).toEqual(expected.slice((page-1)*5,page*5).map(v=>v.result_id));expect(d.meta.total).toBe(rows.length);expect(d.meta.hasNextPage).toBe(page*5<rows.length);
   }
   const bad=await (await f.http('get',results+'/search')).req.query({limit:101});expect(bad.status).toBe(400);denied(bad);
  });
 },60000);
 it('IT-RES004-03: Chi tiết, search và bảng điểm nhất quán',async()=>{
  const f=fixture(),x=await setup(f,true);
  try{
   const {r}=await resultRow(f,x.s.examSessionId,x.e.examId,0),a=await assign(f,r.resultId,f.teacher,'REVIEWER','GRADING'),b=await assign(f,r.resultId,f.otherTeacher,'FINAL_APPROVER','GRADING');
   await grade(f,a.resultGradingId,x.qs,teacher);await grade(f,b.resultGradingId,x.qs,teacher2);
   const actual=await readResult(f,r.resultId),detail=ok(await call(f,'get',results+'/'+r.resultId));
   expect(detail.scoreDetail).toMatchObject({essayScores:expect.any(Array),reviewerComment:'Khá',totalScore:score(actual)});
   const list=listData(await (await f.http('get',results+'/search')).req.query({examSessionId:x.s.examSessionId,studentCode:f.students[0].studentCode}));
   expect(list.items).toEqual([expect.objectContaining({resultId:r.resultId,totalScore:score(actual)})]);
   expect(await scores(f,x.s.examSessionCode)).toEqual([expect.objectContaining({resultId:r.resultId,totalScore:score(actual)})]);
   const bad=await call(f,'get',results+'/'+randomUUID());denied(bad);expect(bad.body.message).toMatch(/Không tìm thấy kết quả/i);
  }finally{await x.dispose();}
 });
 const countFault=process.env.INTEGRATION_COUNT_HARNESS==='yes'?it:it.skip;
 countFault('IT-RES004-04: Count failure in Promise.all returns controlled HTTP error',async()=>{
  const f=fixture(),x=await setup(f);
  await resultRow(f,x.s.examSessionId,x.e.examId,0,2,'PUBLISHED');
  const {verifyCountFailure}=await import('./res004.harness');
  await verifyCountFailure(f,x.s.examSessionId);
 },60000);
});
