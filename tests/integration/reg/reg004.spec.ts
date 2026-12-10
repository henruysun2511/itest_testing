import { randomUUID } from 'node:crypto';
import { reg, sessions, teachers, ok, rejected, listData, registrationRows, useRegFixture, withStudents, payload, unknownCode } from './reg.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

describe('REG004 - Integration: Quyền vào thi và giám sát', () => {
  const fixture = useRegFixture();
  it('IT-REG004-01: Cấp/thu hồi quyền và join thật', async () => {
    const f = fixture();const set=await f.set(1);const s=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS',isCameraRequired:false});const id=s.examSessionId;
    await f.register(id,0);await f.register(id,1);
    const route=reg+'/'+id+'/student/state';const a=f.students[0],b=f.students[1];
    await f.db.examRegistration.update({where:{studentCode_examSessionId:{studentCode:a.studentCode,examSessionId:id}},data:{isAccessGranted:false}});
    const grant=await (await f.http('patch',route)).req.send({studentCode:' '+a.studentCode+' ',isAccessGranted:'true'});ok(grant);expect(grant.body.message).toBe('Cập nhật quyền vào thi thành công');
    expect((await registrationRows(f,id)).find(x=>x.studentCode===a.studentCode)?.isAccessGranted).toBe(true);
    const joined=await (await f.http('post',sessions+'/'+id+'/join',SEED_ACCOUNTS.STUDENT_1)).req;ok(joined);expect(joined.body.message).toBe('Vào phòng thi thành công');
    expect(await f.db.examAttempt.count({where:{examSessionId:id,studentId:a.studentId}})).toBe(1);
    ok(await (await f.http('patch',route)).req.send({studentCode:b.studentCode,isAccessGranted:false}));
    expect((await registrationRows(f,id)).find(x=>x.studentCode===b.studentCode)?.isAccessGranted).toBe(false);
    const denied=await (await f.http('post',sessions+'/'+id+'/join',SEED_ACCOUNTS.STUDENT_2)).req;rejected(denied);expect(denied.body.message).toMatch(/không hợp lệ|không được phép/i);
    expect(await f.db.examAttempt.count({where:{examSessionId:id,studentId:b.studentId}})).toBe(0);
  });
  // BR-REG-004-04 is explicitly proposed in the source workbook; run only after approval.
  const proposed=process.env.REG_REGISTERED_ONLY_CONFIRMED==='yes'?it:it.skip;
  proposed('IT-REG004-02: Cấp/thu hồi hàng loạt chỉ REGISTERED (BR đề xuất)', async () => {
    const f = fixture();const set=await f.set(1);const s=await f.session(set.examSetId);const id=s.examSessionId;
    await withStudents(f,5,async students=>{
      await f.db.examRegistration.createMany({data:students.map((st,i)=>({...payload(st.studentCode,i),dateOfBirth:new Date('2004-01-25'),examSessionId:id,status:i<3?'REGISTERED':i===3?'BLOCKED':'CANCELLED',isAccessGranted:i===3}))});
      const old=await registrationRows(f,id);
      const observations=[];
      for(const isAccessGranted of [true,false]){
        ok(await (await f.http('patch',reg+'/'+id+'/state')).req.send({isAccessGranted}));
        const after=await registrationRows(f,id);const {items,meta}=listData(await (await f.http('get',reg+'/'+id)).req.query({page:1,limit:10}));
        const expected=old.map(x=>({...x,isAccessGranted:x.status==='REGISTERED'?isAccessGranted:x.isAccessGranted}));
        observations.push({after,expected,items,meta});
      }
      for(const o of observations){expect(o.after).toEqual(o.expected);expect(o.meta.total).toBe(5);expect(o.items).toHaveLength(5);for(const x of o.expected)expect(o.items).toEqual(expect.arrayContaining([expect.objectContaining({studentCode:x.studentCode,status:x.status,isAccessGranted:x.isAccessGranted})]));}
    });
  });
  it.each(['unknown-student','unknown-session-student','unknown-session-all'])('IT-REG004-03: Định danh không tồn tại (%s)', async kind => {
    const f = fixture();const set=await f.set(1);const s=await f.session(set.examSetId);await f.register(s.examSessionId,0);const old=await registrationRows(f,s.examSessionId);
    const id=kind==='unknown-student'?s.examSessionId:randomUUID();
    const res=await (await f.http('patch',reg+'/'+id+(kind==='unknown-session-all'?'/state':'/student/state'))).req.send(kind==='unknown-session-all'?{isAccessGranted:true}:{studentCode:kind==='unknown-student'?unknownCode():f.students[0].studentCode,isAccessGranted:true});
    expect(await registrationRows(f,s.examSessionId)).toEqual(old);rejected(res);
  });
  it('IT-REG004-04: Thu hồi khi đang thi, giữ nháp và chặn resume', async () => {
    const f = fixture();const set=await f.set(1);const e=set.exams[0];const s=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS'});const id=s.examSessionId;
    await f.register(id,0);const a=await f.attempt(id,0,e.examId);
    const key=await f.draft(id,0,e.questionId);
    // Five entries, all actual question IDs in the isolated exam.
    const q=await f.db.question.findUniqueOrThrow({where:{questionId:e.questionId}});
    const extraIds:string[]=[];
    try{
      for(let i=2;i<=5;i++){const x=await f.db.question.create({data:{groupId:q.groupId,questionNumber:i,content:'REG '+i,options:['A','B'],questionType:'SINGLE_CHOICE'}});extraIds.push(x.questionId);await f.redis.hset(key,'qid:'+x.questionId,JSON.stringify({questionId:x.questionId,answer:'A'}));}
      const before=await f.redis.hgetall(key);expect(Object.keys(before)).toHaveLength(5);
      ok(await (await f.http('patch',reg+'/'+id+'/student/state')).req.send({studentCode:f.students[0].studentCode,isAccessGranted:false}));
      expect((await registrationRows(f,id))[0].isAccessGranted).toBe(false);
      expect(await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).toEqual(a);
      expect(await f.redis.hgetall(key)).toEqual(before);
      // Simulate disconnection as fixture state; not a test of network detection.
      const disconnected=await f.db.examAttempt.update({where:{examAttemptId:a.examAttemptId},data:{status:'DISCONNECTED'}});
      const res=await (await f.http('post',sessions+'/'+id+'/join',SEED_ACCOUNTS.STUDENT_1)).req;
      expect(await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).toEqual(disconnected);
      expect(await f.redis.hgetall(key)).toEqual(before);expect(await f.db.result.count({where:{examAttemptId:a.examAttemptId}})).toBe(0);rejected(res);
    }finally{await f.db.question.deleteMany({where:{questionId:{in:extraIds}}});}
  });
  it('IT-REG004-05: Quyền giám sát trước và sau phân công (FR-REG-003)', async () => {
    // Keep this assignment outside seeded/current sessions; the Backend correctly
    // rejects an invigilator who already has an overlapping assignment.
    const f = fixture();const set=await f.set(1);const s=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS',date:new Date(Date.UTC(2001,0,1))});const id=s.examSessionId;
    await f.register(id,0);const a=await f.attempt(id,0,set.exams[0].examId);
    const route='/exam-attempts/exam-sessions/'+id;const user=SEED_ACCOUNTS.TEACHER_2;
    const before=await (await f.http('get',route,user)).req.query({page:1,limit:10});
    ok(await (await f.http('post',teachers)).req.send({examSessionId:id,teacherIds:[f.otherTeacher]}));
    const {items,meta}=listData(await (await f.http('get',route,user)).req.query({page:1,limit:10}));
    expect(meta.total).toBe(1);expect(items).toHaveLength(1);expect(items[0]).toMatchObject({examAttemptId:a.examAttemptId});
    rejected(before);expect(before.body.data??null).toBeNull();
  });
});
