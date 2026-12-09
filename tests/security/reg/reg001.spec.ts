import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { makeRequest } from '@helpers/integration/http.helper';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { reg, payload, registrationRows, evidence, useSecurityReg } from './reg.security.helper';

describe('REG001 - Security: Phân quyền đăng ký thi', () => {
  const fixture = useSecurityReg();
  it('SEC-REG001-01: STUDENT và giảng viên ngoài ca không được thêm hoặc hủy đăng ký', async () => {
    const f = fixture(), log = evidence('SEC-REG001-01');
    try {
      const set = await f.set(1);
      const observations = [];
      for (const [role, user] of [['STUDENT', SEED_ACCOUNTS.STUDENT_1], ['UNASSIGNED_TEACHER', SEED_ACCOUNTS.TEACHER_2]] as const) {
        const s = await f.session(set.examSetId, role, { status: 'NOT_STARTED' });
        await f.register(s.examSessionId, 1);
        const target = f.students[1].studentCode, added = payload(f.students[2].studentCode, 31);
        const route = reg + '/' + s.examSessionId;
        const read = () => registrationRows(f, s.examSessionId);
        expect((await read()).map(r => r.status)).toEqual(['REGISTERED']);
        expect(await f.db.examSessionTeacher.count({where:{examSessionId:s.examSessionId,teacherId:f.otherTeacher}})).toBe(0);
        const before = await read();
        const post = await (await f.http('post', route, user)).req.send([added]);
        const afterPost = await read();
        log.observe(role, 'POST', reg+'/:id', post, {unchanged:isDeepStrictEqual(before,afterPost),count:afterPost.length});
        const del = await makeRequest('delete', route+'/students/'+encodeURIComponent(target), await f.token(user));
        const afterDelete = await read();
        log.observe(role, 'DELETE', reg+'/:id/students/:student-code', del, {unchanged:isDeepStrictEqual(afterPost,afterDelete)});
        observations.push({post,del,before,afterPost,afterDelete});
      }
      const s = await f.session(set.examSetId, 'ADMIN', {status:'NOT_STARTED'});
      await f.register(s.examSessionId,1);
      const route=reg+'/'+s.examSessionId;
      const post=await (await f.http('post',route)).req.send([payload(f.students[2].studentCode,31)]);
      log.observe('ADMIN','POST',reg+'/:id',post);authorized(post);
      const del=await makeRequest('delete',route+'/students/'+encodeURIComponent(f.students[1].studentCode),await f.token());
      log.observe('ADMIN','DELETE',reg+'/:id/students/:student-code',del);authorized(del);
      expect(await registrationRows(f,s.examSessionId)).toEqual(expect.arrayContaining([
        expect.objectContaining({studentCode:f.students[1].studentCode,status:'CANCELLED'}),
        expect.objectContaining({studentCode:f.students[2].studentCode,status:'REGISTERED'})
      ]));
      for(const o of observations){authorizationDenied(o.post);authorizationDenied(o.del);expect(o.afterPost).toEqual(o.before);expect(o.afterDelete).toEqual(o.before);}
    } finally {log.save();}
  },60000);
});
