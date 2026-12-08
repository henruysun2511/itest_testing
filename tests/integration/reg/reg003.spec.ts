import { randomUUID } from 'node:crypto';
import { assignments, ok, rejected, remove, sessions, teachers, unassignedSession, useRegFixture, withStudents, payload, unknownCode, registrationRows } from './reg.helper';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';

describe('REG003 - Integration: Phân công giám thị', () => {
  const fixture = useRegFixture();
  it('IT-REG003-01: Phân công và truy vấn danh sách', async () => {
    const f = fixture();const set=await f.set(1);const s=await unassignedSession(f,set.examSetId);
    const teacherIds=[f.teacher,f.otherTeacher];
    const res=await (await f.http('post',teachers)).req.send({examSessionId:s.examSessionId,teacherIds});
    expect(ok(res)).toMatchObject({count:2,examSessionId:s.examSessionId});expect(res.body.message).toBe('Phân công giám thị thành công');
    expect((await assignments(f,s.examSessionId)).map(x=>x.teacherId).sort()).toEqual([...teacherIds].sort());
    const list=ok(await (await f.http('get',teachers+'/'+s.examSessionId)).req);
    expect(list).toHaveLength(2);
    for(const teacherId of teacherIds){const t=await f.db.teacher.findUniqueOrThrow({where:{teacherId},include:{account:{include:{profile:true}}}});expect(list).toEqual(expect.arrayContaining([expect.objectContaining({teacherId,teacher:expect.objectContaining({teacherCode:t.teacherCode,account:expect.objectContaining({profile:expect.objectContaining({fullName:t.account.profile?.fullName})})})})]));}
  });
  it.each(['unknown-session','unknown-teacher','student-id'])('IT-REG003-02: Phân công sai và rollback (%s)', async kind => {
    const f = fixture();const set=await f.set(1);const s=await unassignedSession(f,set.examSetId);const old=await assignments(f,s.examSessionId);
    const examSessionId=kind==='unknown-session'?randomUUID():s.examSessionId;
    const teacherIds=kind==='unknown-session'?[f.teacher]:kind==='unknown-teacher'?[f.otherTeacher,randomUUID()]:[f.students[0].studentId];
    const res=await (await f.http('post',teachers)).req.send({examSessionId,teacherIds});
    expect(await assignments(f,s.examSessionId)).toEqual(old);rejected(res);
  });
  it.each(['same-start','overlap','create-session'])('IT-REG003-03: Từ chối trùng lịch (%s)', async kind => {
    const f = fixture();const set=await f.set(1);const start=new Date(Date.now()+2*86400000);
    const existing=await f.session(set.examSetId,undefined,{date:start,duration:90});
    if(kind==='create-session'){
      const body=f.body(set.examSetId,'CONFLICT',{date:new Date(start.getTime()+30*60000).toISOString(),teacherIds:[f.teacher]});
      const res=await (await f.http('post',sessions)).req.send(body);
      expect(await f.db.examSession.count({where:{examSessionCode:body.examSessionCode}})).toBe(0);rejected(res);expect(res.body.message).toMatch(/thời gian|trùng lịch/i);
    }else{
      const s=await unassignedSession(f,set.examSetId,{date:new Date(start.getTime()+(kind==='overlap'?60*60000:0))});
      const res=await (await f.http('post',teachers)).req.send({examSessionId:s.examSessionId,teacherIds:[f.teacher]});
      expect(await assignments(f,s.examSessionId)).toEqual([]);rejected(res);expect(res.body.message).toMatch(/thời gian|trùng lịch/i);
    }
    expect((await assignments(f,existing.examSessionId)).map(x=>x.teacherId)).toEqual([f.teacher]);
  });
  it('IT-REG003-04: Không được gỡ giám thị khi ca đang diễn ra', async () => {
    const f = fixture();const set=await f.set(1);const s=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS'});const old=await assignments(f,s.examSessionId);
    const res=await remove(f,teachers+'/'+old[0].examSessionTeacherId);
    expect(await assignments(f,s.examSessionId)).toEqual(old);rejected(res);
  });
  it('IT-REG003-04: Gỡ trước giờ thi, sau đó từ chối 5 thao tác giám thị', async () => {
    const f = fixture();const set=await f.set(1);const s=await f.session(set.examSetId);const id=s.examSessionId;
    const old=await assignments(f,id);const assignmentId=old[0].examSessionTeacherId;
    ok(await remove(f,teachers+'/'+assignmentId));expect(await assignments(f,id)).toEqual([]);
    await f.db.examSession.update({where:{examSessionId:id},data:{status:'IN_PROGRESS'}});
    await f.register(id,0);const attempt=await f.attempt(id,0,set.exams[0].examId);
    await withStudents(f,1,async ([st])=>{
      const newCode=unknownCode();const username=newCode;
      await f.db.examRegistration.create({data:{...payload(newCode,9),dateOfBirth:new Date('2004-01-25'),examSessionId:id}});
      await f.db.examRegistration.create({data:{...payload(st.studentCode,10),dateOfBirth:new Date('2004-01-25'),examSessionId:id}});
      const pw='REG-Test-123'; const user=SEED_ACCOUNTS.TEACHER_1;
      const checks=[
        {method:'post',route:'/accounts/'+id,body:{username,password:pw,roleName:'STUDENT',code:newCode},message:/Giám thị không thuộc ca thi này/i},
        {method:'patch',route:'/accounts/'+id+'/password',body:{studentAccountId:st.accountId,password:pw,passwordConfirm:pw},message:/Giám thị không thuộc ca thi này/i},
        {method:'post',route:'/exam-session-handlings/'+attempt.examAttemptId,body:{studentId:attempt.studentId,examSessionId:id,reason:'REG authorization test',type:'WARNING'},message:/không hợp lệ|không được phép|không thuộc/i},
        {method:'patch',route:sessions+'/'+id+'/pause-state',body:{isPaused:true}},
        {method:'post',route:sessions+'/'+id+'/close',body:undefined},
      ] as const;
      const original=await f.db.account.findUniqueOrThrow({where:{accountId:st.accountId},select:{password:true}});
      const before=await registrationRows(f,id);
      try{
        const observations=[];
        for(const c of checks){const req=(await f.http(c.method,c.route,user)).req;const res=await (c.body?req.send(c.body):req);observations.push({route:c.route,status:res.status,success:res.body.success,message:res.body.message,expected:'message' in c?c.message:undefined});}
        expect(await f.db.account.count({where:{username}})).toBe(0);
        expect(await f.db.account.findUniqueOrThrow({where:{accountId:st.accountId},select:{password:true}})).toEqual(original);
        expect(await f.db.examSessionHandling.count({where:{examSessionId:id}})).toBe(0);
        expect((await f.db.examSession.findUniqueOrThrow({where:{examSessionId:id}})).status).toBe('IN_PROGRESS');
        expect((await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:attempt.examAttemptId}})).status).toBe('IN_PROGRESS');
        expect(await registrationRows(f,id)).toEqual(before);
        for(const o of observations){expect(o.status).toBeGreaterThanOrEqual(400);expect(o.status).toBeLessThan(500);expect(o.success).toBe(false);if(o.expected)expect(o.message).toMatch(o.expected);}
        const again=await remove(f,teachers+'/'+assignmentId);rejected(again);expect(again.body.message).toMatch(/Không tìm thấy dữ liệu/i);
      }finally{await f.db.account.deleteMany({where:{username}});}
    });
  }, 90000);
});
