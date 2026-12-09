import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { setup, attempts, sessionSnapshot, evidence, useSecurityRom } from './rom.security.helper';

describe('ROM002 - Security: Bảo vệ lượt làm bài',()=>{
  const fixture=useSecurityRom();
  it('SEC-ROM002-01: Sinh viên không thể tạm dừng hoặc thu bài của sinh viên khác',async()=>{
    const f=fixture(),log=evidence('SEC-ROM002-01');
    try{
      const observations=[];
      for(const pause of [true,false]){
        const {s,e}=await setup(f);
        await f.register(s.examSessionId,0);await f.register(s.examSessionId,1);
        const victim=await f.attempt(s.examSessionId,0,e.examId,{status:'IN_PROGRESS',startTime:new Date(Date.now()-60000),lastResumedAt:new Date(Date.now()-60000)});
        await f.draft(s.examSessionId,0,e.questionId);
        const read=()=>sessionSnapshot(f,s.examSessionId,[e.examId]),before=await read();
        const route=attempts+'/'+s.examSessionId+(pause?'/'+victim.studentId+'/pause-state':'/force-submit/selected');
        const template=attempts+'/:id'+(pause?'/:student-id/pause-state':'/force-submit/selected');
        const method=pause?'patch':'post',body=pause?{isPaused:true}:{studentIds:[victim.studentId],studentCodes:[f.students[0].studentCode]};
        const res=await (await f.http(method,route,SEED_ACCOUNTS.STUDENT_2)).req.send(body);
        const after=await read();
        log.observe('STUDENT',pause?'PATCH':'POST',template,res,{unchanged:isDeepStrictEqual(before,after)});
        observations.push({res,before,after});
        // Independent session for a valid assigned-proctor control.
        const control=await setup(f);await f.register(control.s.examSessionId,0);
        const a=await f.attempt(control.s.examSessionId,0,control.e.examId,{status:'IN_PROGRESS'});
        await f.draft(control.s.examSessionId,0,control.e.questionId);
        const positive=await (await f.http(method,attempts+'/'+control.s.examSessionId+(pause?'/'+a.studentId+'/pause-state':'/force-submit/selected'),SEED_ACCOUNTS.TEACHER_1)).req.send(body);
        log.observe('TEACHER',pause?'PATCH':'POST',template,positive);authorized(positive);
        expect((await f.db.examAttempt.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).status).toBe(pause?'PAUSE':'COMPLETED');
      }
      for(const o of observations){authorizationDenied(o.res);expect(o.after).toEqual(o.before);}
    }finally{log.save();}
  },90000);
});
