import { isDeepStrictEqual } from 'node:util';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { authorizationDenied, authorized } from '@helpers/security/assertion.helper';
import { setup, attempts, find, waitFor, evidence, useSecurityRom } from './rom.security.helper';

describe('ROM003 - Security: Quyền sở hữu heartbeat',()=>{
  const fixture=useSecurityRom();
  it('SEC-ROM003-02: SV01 không thể duy trì hoặc khôi phục lượt thi của SV02',async()=>{
    const f=fixture(),log=evidence('SEC-ROM003-02');
    try{
      const {s,e}=await setup(f);
      await f.register(s.examSessionId,0);await f.register(s.examSessionId,1);
      const a=await f.attempt(s.examSessionId,1,e.examId,{status:'IN_PROGRESS',ip:'10.0.0.20'});
      const key='exam:presence:'+a.examAttemptId,route=attempts+'/'+a.examAttemptId+'/heartbeat',template=attempts+'/:id/heartbeat';
      const read=async()=>({attempt:await find(f,a.examAttemptId),frauds:await f.db.fraudDetail.findMany({where:{examAttemptId:a.examAttemptId},orderBy:{fraudDetailId:'asc'}}),presence:await f.redis.get(key)});
      const heartbeat=async(user:string,ip:string)=>(await f.http('post',route,user)).req.set('X-Forwarded-For',ip);
      const own=await heartbeat(SEED_ACCOUNTS.STUDENT_2,'10.0.0.20');
      log.observe('STUDENT','POST',template,own);authorized(own);
      const config=await f.redis.config('GET','notify-keyspace-events');
      expect(config[1]).toMatch(/E/);expect(config[1]).toMatch(/[xA]/);
      const before=await read(),ttl=await f.redis.pttl(key);expect(ttl).toBeGreaterThan(0);
      const denied=await heartbeat(SEED_ACCOUNTS.STUDENT_1,'10.0.0.99');
      const after=await read(),afterTtl=await f.redis.pttl(key);
      log.observe('STUDENT','POST',template,denied,{unchanged:isDeepStrictEqual(before,after)&&afterTtl<=ttl});
      // Do not refresh the real victim's heartbeat. Wait for the actual Redis expiry handler.
      await waitFor(async()=> (await find(f,a.examAttemptId)).status==='DISCONNECTED',30000);
      const disconnected=await read();
      expect(disconnected.attempt.status).toBe('DISCONNECTED');
      expect(disconnected.presence).toBeNull();
      expect(disconnected.frauds.filter(x=>x.fraudType==='NETWORK_DISRUPTION')).toHaveLength(1);
      const again=await heartbeat(SEED_ACCOUNTS.STUDENT_1,'10.0.0.99');
      const final=await read();
      log.observe('STUDENT','POST',template,again,{unchanged:isDeepStrictEqual(disconnected,final)});
      authorizationDenied(denied);authorizationDenied(again);
      expect(after).toEqual(before);expect(afterTtl).toBeLessThanOrEqual(ttl);
      expect(final).toEqual(disconnected);expect(final.attempt.status).toBe('DISCONNECTED');
      expect(final.frauds.filter(x=>x.fraudType==='IP_CHANGED')).toEqual(before.frauds.filter(x=>x.fraudType==='IP_CHANGED'));
    }finally{log.save();}
  },90000);
});
