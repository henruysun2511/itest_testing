import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { reg, registrationRows, evidence, useSecurityReg } from './reg.security.helper';

describe('REG002 - Security: Bảo vệ danh sách thí sinh', () => {
  const fixture=useSecurityReg();
  it('SEC-REG002-01: Sinh viên không được truy xuất thông tin thí sinh khác',async()=>{
    const f=fixture(),log=evidence('SEC-REG002-01');
    try{
      const set=await f.set(1),s=await f.session(set.examSetId,'LIST');
      await f.register(s.examSessionId,0);await f.register(s.examSessionId,1);
      await f.db.examRegistration.update({where:{studentCode_examSessionId:{studentCode:f.students[1].studentCode,examSessionId:s.examSessionId}},data:{fullName:'SEC REG Other Candidate',candidateNumber:'SEC-OTHER'}});
      const before=await registrationRows(f,s.examSessionId),route=reg+'/'+s.examSessionId;
      const res=await (await f.http('get',route,SEED_ACCOUNTS.STUDENT_1)).req.query({limit:100});
      log.observe('STUDENT','GET',reg+'/:id',res);
      const control=await (await f.http('get',route)).req.query({limit:100});
      log.observe('ADMIN','GET',reg+'/:id',control);
      const data=authorized(control),items=Array.isArray(data)?data:data?.data;
      expect(items).toHaveLength(2);
      expect(items).toEqual(expect.arrayContaining([expect.objectContaining({studentCode:f.students[1].studentCode,fullName:'SEC REG Other Candidate',candidateNumber:'SEC-OTHER'})]));
      expect(await registrationRows(f,s.examSessionId)).toEqual(before);
      authorizationDenied(res);
      expect(JSON.stringify(res.body)).not.toContain(f.students[1].studentCode);
      expect(JSON.stringify(res.body)).not.toContain('SEC REG Other Candidate');
      expect(JSON.stringify(res.body)).not.toContain('SEC-OTHER');
    }finally{log.save();}
  },60000);
});
