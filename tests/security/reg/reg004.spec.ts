import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { reg, registrationRows, evidence, useSecurityReg } from './reg.security.helper';

describe('REG004 - Security: Phân quyền cấp quyền vào thi',()=>{
  const fixture=useSecurityReg();
  it('SEC-REG004-01: Sinh viên không thể tự cấp quyền cá nhân hoặc toàn ca',async()=>{
    const f=fixture(),log=evidence('SEC-REG004-01');
    try{
      const set=await f.set(1),observations=[];
      for(const individual of [true,false]){
        const s=await f.session(set.examSetId,individual?'SELF':'ALL',{status:'NOT_STARTED'});
        await f.register(s.examSessionId,0);await f.register(s.examSessionId,1);
        await f.db.examRegistration.updateMany({where:{examSessionId:s.examSessionId},data:{isAccessGranted:false}});
        const route=reg+'/'+s.examSessionId+(individual?'/student/state':'/state');
        const template=reg+'/:id'+(individual?'/student/state':'/state');
        const body=individual?{studentCode:f.students[0].studentCode,isAccessGranted:true}:{isAccessGranted:true};
        const before=await registrationRows(f,s.examSessionId);
        const res=await (await f.http('patch',route,SEED_ACCOUNTS.STUDENT_1)).req.send(body);
        const after=await registrationRows(f,s.examSessionId);
        log.observe('STUDENT','PATCH',template,res,{unchanged:isDeepStrictEqual(before,after)});
        // Reset only fixture-owned grants for a valid positive control even when the negative test fails.
        await f.db.examRegistration.updateMany({where:{examSessionId:s.examSessionId},data:{isAccessGranted:false}});
        const control=await (await f.http('patch',route)).req.send(body);
        log.observe('ADMIN','PATCH',template,control);authorized(control);
        expect((await registrationRows(f,s.examSessionId)).filter(r=>r.isAccessGranted).map(r=>r.studentCode).sort()).toEqual((individual?[f.students[0].studentCode]:f.students.slice(0,2).map(r=>r.studentCode)).sort());
        observations.push({res,before,after});
      }
      for(const o of observations){authorizationDenied(o.res);expect(o.after).toEqual(o.before);}
    }finally{log.save();}
  },60000);
});
