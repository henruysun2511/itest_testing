import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorized } from '@helpers/security/assertion.helper';
import { probeSecuritySse } from '@helpers/security/sse.helper';
import { setup, studentStream, attempts, evidence, useSecurityRom } from './rom.security.helper';

describe('ROM001 - Security: Cô lập SSE cá nhân',()=>{
  const fixture=useSecurityRom();
  it('SEC-ROM001-02: SV01 không được mở luồng riêng SV02 hoặc nhận RETAKE_GRANTED',async()=>{
    const f=fixture(),log=evidence('SEC-ROM001-02');
    try{
      const {s,set,e}=await setup(f,2);
      await f.register(s.examSessionId,0);await f.register(s.examSessionId,1);
      const victim=await f.attempt(s.examSessionId,1,e.examId,{status:'COMPLETED',endTime:new Date()});
      await f.db.result.create({data:{examAttemptId:victim.examAttemptId,scoreDetail:{totalScore:2}}});
      const own=await studentStream(f,s.examSessionId,1);
      try{
        const route='/exam-sessions/'+s.examSessionId+'/student-events/'+victim.studentId;
        const probe=await probeSecuritySse(route,await f.token(SEED_ACCOUNTS.STUDENT_1));
        try{
          const res=await (await f.http('patch',attempts+'/retake-permission',SEED_ACCOUNTS.TEACHER_1)).req.send({studentId:victim.studentId,studentCode:f.students[1].studentCode,examSessionId:s.examSessionId});
          log.observe('TEACHER','PATCH',attempts+'/retake-permission',res);authorized(res);
          const event=await own.wait('RETAKE_GRANTED');
          expect(event).toMatchObject({examSessionId:s.examSessionId,data:{studentId:victim.studentId,examId:set.exams[1].examId}});
          log.observeHttp('STUDENT','GET','/exam-sessions/:id/student-events/:student-id',200,true,false,{eventReceived:true});
          if(probe.stream)await new Promise(resolve=>setTimeout(resolve,1000));
          log.observeHttp('STUDENT','GET','/exam-sessions/:id/student-events/:student-id',probe.status,typeof probe.body?.success==='boolean'?probe.body.success:null,probe.body?.data!=null,{eventReceived:probe.events.length>0});
          expect(probe.status).toBe(403);
          expect(probe.stream).toBe(false);expect(probe.body?.success).toBe(false);expect(probe.body?.data??null).toBeNull();expect(probe.events).toHaveLength(0);
        }finally{await probe.close();}
      }finally{await own.close();}
    }finally{log.save();}
  },60000);
});
