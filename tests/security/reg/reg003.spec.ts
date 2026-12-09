import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { makeRequest } from '@helpers/integration/http.helper';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { teachers, assignments, evidence, useSecurityReg } from './reg.security.helper';

describe('REG003 - Security: Phân quyền phân công giám thị',()=>{
  const fixture=useSecurityReg();
  it('SEC-REG003-01: STUDENT và TEACHER không được phân công hoặc gỡ giám thị',async()=>{
    const f=fixture(),log=evidence('SEC-REG003-01');
    try{
      const set=await f.set(1),observations=[];
      // Different future slots avoid schedule-conflict errors masking authorization.
      for(const [i,[role,user]] of ([['STUDENT',SEED_ACCOUNTS.STUDENT_1],['UNASSIGNED_TEACHER',SEED_ACCOUNTS.TEACHER_2]] as const).entries()){
        const s=await f.session(set.examSetId,role,{status:'NOT_STARTED',date:new Date(Date.now()+(30+i*3)*86400000)});
        const read=()=>assignments(f,s.examSessionId),before=await read();
        expect(before.map(a=>a.teacherId)).toEqual([f.teacher]);
        const post=await (await f.http('post',teachers,user)).req.send({examSessionId:s.examSessionId,teacherIds:[f.otherTeacher]});
        const afterPost=await read();log.observe(role,'POST',teachers,post,{unchanged:isDeepStrictEqual(before,afterPost)});
        const del=await makeRequest('delete',teachers+'/'+before[0].examSessionTeacherId,await f.token(user));
        const afterDelete=await read();log.observe(role,'DELETE',teachers+'/:id',del,{unchanged:isDeepStrictEqual(afterPost,afterDelete)});
        observations.push({post,del,before,afterPost,afterDelete});
      }
      const s=await f.session(set.examSetId,'ADMIN',{status:'NOT_STARTED',date:new Date(Date.now()+40*86400000)});
      const before=await assignments(f,s.examSessionId);
      const post=await (await f.http('post',teachers)).req.send({examSessionId:s.examSessionId,teacherIds:[f.otherTeacher]});
      log.observe('ADMIN','POST',teachers,post);authorized(post);
      expect((await assignments(f,s.examSessionId)).map(a=>a.teacherId).sort()).toEqual([f.teacher,f.otherTeacher].sort());
      const del=await makeRequest('delete',teachers+'/'+before[0].examSessionTeacherId,await f.token());
      log.observe('ADMIN','DELETE',teachers+'/:id',del);authorized(del);
      expect((await assignments(f,s.examSessionId)).map(a=>a.teacherId)).toEqual([f.otherTeacher]);
      for(const o of observations){authorizationDenied(o.post);authorizationDenied(o.del);expect(o.afterPost).toEqual(o.before);expect(o.afterDelete).toEqual(o.before);}
    }finally{log.save();}
  },60000);
});
