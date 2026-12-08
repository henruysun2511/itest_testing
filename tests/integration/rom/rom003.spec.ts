import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { api, attempts, denied, find, join, listData, listRoute, ok, route, session, setup, sleep, stream, student, teacher, useRomFixture, waitFor, openSse } from './rom.helper';
import { assertLocal, draftKey } from '../ses/ses.helper';

describe('ROM003 - Integration: Trạng thái và kết nối', () => {
  const fixture = useRomFixture();
  it('IT-ROM003-01: Đổi trạng thái và cô lập SSE giữa hai phòng', async () => {
    const f = fixture();const {s,set}=await setup(f,1,{status:'NOT_STARTED'});const other=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS'});
    await f.db.examSessionTeacher.create({data:{examSessionId:other.examSessionId,teacherId:f.otherTeacher}});
    const a=await stream(f,s.examSessionId);try{
      const b=await openSse(route(other.examSessionId)+'/events',await f.token(SEED_ACCOUNTS.TEACHER_2));
      try{const res=await (await f.http('patch',route(s.examSessionId)+'/status',teacher)).req.send({status:'IN_PROGRESS'});ok(res);expect(res.body.message).toBe('Thay đổi trạng thái thành công');expect((await session(f,s.examSessionId)).status).toBe('IN_PROGRESS');
        expect(await a.wait('SESSION_STATUS_CHANGED')).toMatchObject({examSessionId:s.examSessionId,data:{status:'IN_PROGRESS'},timestamp:expect.any(String)});
        await sleep(2000);expect(b.events.filter(x=>x.type==='SESSION_STATUS_CHANGED')).toHaveLength(0);
      }finally{await b.close();}
    }finally{await a.close();}
  });
  it('IT-ROM003-02: Pause/resume toàn phòng, giữ nguyên COMPLETED và TRANSFERRED', async () => {
    const f = fixture();const {s,e}=await setup(f);const id=s.examSessionId;const start=new Date(Date.now()-600000);
    const statuses=['IN_PROGRESS','DISCONNECTED','COMPLETED','TRANSFERRED'] as const;
    const rows=[];for(let i=0;i<4;i++){await f.register(id,i);rows.push(await f.attempt(id,i,e.examId,{status:statuses[i],startTime:start,lastResumedAt:start,consumedTime:i*10}));}
    const events = await stream(f, id, 80000);
    try {
      const pauseStarted = Date.now();
      ok(await (await f.http('patch', route(id) + '/pause-state', teacher)).req.send({isPaused:true}));
      expect((await session(f,id)).status).toBe('PAUSE');
      const paused = await Promise.all(rows.slice(0,2).map(x=>find(f,x.examAttemptId)));
      for(let i=0;i<2;i++){
        expect(paused[i].status).toBe('PAUSE');
        expect(paused[i].consumedTime).toBeGreaterThanOrEqual(i*10+Math.floor((pauseStarted-start.getTime())/1000)-2);
      }
      for(const row of rows.slice(2))expect(await find(f,row.examAttemptId)).toEqual(row);
      await events.wait('ATTEMPT_PAUSED');

      await sleep(30000);
      const resumeStarted = Date.now();
      ok(await (await f.http('patch', route(id) + '/pause-state', teacher)).req.send({isPaused:false}));
      expect((await session(f,id)).status).toBe('IN_PROGRESS');
      for(const p of paused){
        const actual = await find(f,p.examAttemptId);
        expect(actual).toMatchObject({status:'IN_PROGRESS',consumedTime:p.consumedTime});
        expect(actual.lastResumedAt!.getTime()).toBeGreaterThanOrEqual(resumeStarted-1000);
      }
      for(const row of rows.slice(2))expect(await find(f,row.examAttemptId)).toEqual(row);
      await events.wait('ATTEMPT_RESUMED');
    } finally {
      await events.close();
    }
  }, 90000);
  it('IT-ROM003-03: Redis presence expired, DISCONNECTED và heartbeat phục hồi', async () => {
    const f = fixture();const {s,e}=await setup(f);await f.register(s.examSessionId,0);const a=await f.attempt(s.examSessionId,0,e.examId);
    const config=await f.redis.config('GET','notify-keyspace-events');expect(config[1]).toMatch(/E/);expect(config[1]).toMatch(/[xA]/);
    const heartbeat=async()=>ok(await (await f.http('post',attempts+'/'+a.examAttemptId+'/heartbeat',student)).req);
    const key='exam:presence:'+a.examAttemptId;
    await heartbeat();await sleep(5000);await heartbeat();
    const ttl=await f.redis.ttl(key);expect(ttl).toBeGreaterThan(0);expect(ttl).toBeLessThanOrEqual(10);
    const events = await stream(f, s.examSessionId, 55000);
    try{await sleep(15000);
      const row=await find(f,a.examAttemptId);expect(row).toMatchObject({status:'DISCONNECTED',warningCount:a.warningCount+1});
      expect(await f.db.fraudDetail.count({where:{examAttemptId:a.examAttemptId,fraudType:'NETWORK_DISRUPTION'}})).toBe(1);
      await events.wait('STUDENT_VIOLATION');await events.wait('ATTEMPT_DISCONNECTED');
      const before=Date.now();await heartbeat();const resumed=await find(f,a.examAttemptId);
      expect(resumed.status).toBe('IN_PROGRESS');expect(resumed.lastResumedAt!.getTime()).toBeGreaterThanOrEqual(before-1000);
      await events.wait('ATTEMPT_RESUMED');
    }finally{await events.close();}
  }, 60000);
  it('IT-ROM003-04: SSE reconnect và API tải lại trạng thái (API portion)', async () => {
    const f = fixture();const {s,e}=await setup(f);const id=s.examSessionId;await f.register(id,0);const a=await f.attempt(id,0,e.examId);await f.register(id,1);
    const first=await stream(f,id);await first.close();
    ok(await join(f,id,SEED_ACCOUNTS.STUDENT_2));ok(await (await f.http('patch',attempts+'/'+id+'/'+a.studentId+'/pause-state',teacher)).req.send({isPaused:true}));
    await sleep(20000);const again=await stream(f,id);
    try{const {items}=listData(await (await f.http('get',listRoute(id),teacher)).req.query({page:1,limit:10}));expect(items).toEqual(expect.arrayContaining([expect.objectContaining({studentId:a.studentId,status:'PAUSE'}),expect.objectContaining({studentId:f.students[1].studentId,status:'IN_PROGRESS'})]));}
    finally{await again.close();}
    // Does not prove automatic React Query refetch or rendered UI; see README.
  }, 60000);
  const load=process.env.ROM_LOAD_100==='yes'?it:it.skip;
  load('IT-ROM003-05: 100 sinh viên join đồng thời, 3 SSE', async () => {
    const f = fixture();const {s}=await setup(f);const id=s.examSessionId;
    const ids:string[]=[];const students:Array<{username:string;studentId:string;studentCode:string}>=[];const streams:Array<Awaited<ReturnType<typeof openSse>>>=[];
    const seed=await f.db.account.findUniqueOrThrow({where:{accountId:f.students[0].accountId}});if(!seed.password)throw new Error('Seed LOCAL password hash required');
    try{
      const third=await f.db.teacher.findFirstOrThrow({where:{account:{username:SEED_ACCOUNTS.TEACHER_UNASSIGNED}}});
      await f.db.examSessionTeacher.createMany({data:[f.otherTeacher,third.teacherId].map(teacherId=>({examSessionId:id,teacherId}))});
      for(let i=0;i<100;i++){const username='rom'+randomUUID().replace(/-/g,'').slice(0,18);const acc=await f.db.account.create({data:{username,type:'LOCAL',roleId:seed.roleId,password:seed.password}});ids.push(acc.accountId);
        await f.db.profile.create({data:{accountId:acc.accountId,fullName:'ROM synthetic '+i,faceEmbedding:[]}});
        const st=await f.db.student.create({data:{accountId:acc.accountId,studentCode:username}});students.push({username,studentId:st.studentId,studentCode:st.studentCode});
        await f.db.examRegistration.create({data:{examSessionId:id,studentCode:st.studentCode,fullName:'ROM synthetic '+i,candidateNumber:'R'+i,isAccessGranted:true}});
      }
      // Authenticate before opening streams; only join requests are concurrent.
      for(let i=0;i<students.length;i+=10)await Promise.all(students.slice(i,i+10).map(x=>f.token(x.username)));
      for(const u of [teacher,SEED_ACCOUNTS.TEACHER_2,SEED_ACCOUNTS.TEACHER_UNASSIGNED]) {
        streams.push(await openSse(route(id) + '/events', await f.token(u), 180000));
      }
      const results=await Promise.allSettled(students.map(x=>join(f,id,x.username)));expect(results.filter(x=>x.status==='fulfilled')).toHaveLength(100);
      for(const r of results){if(r.status==='fulfilled')ok(r.value);}
      const rows=await f.db.examAttempt.findMany({where:{examSessionId:id}});expect(rows).toHaveLength(100);expect(rows.map(x=>x.studentId).sort()).toEqual(students.map(x=>x.studentId).sort());
      for(const st of streams){await waitFor(()=>st.events.filter(x=>x.type==='STUDENT_JOINED').length>=100,8000);expect(st.events.filter(x=>x.type==='STUDENT_JOINED').map(x=>x.data.studentId).sort()).toEqual(students.map(x=>x.studentId).sort());}
    }finally{
      try{await Promise.all(streams.map(x=>x.close()));const rows=await f.db.examAttempt.findMany({where:{examSessionId:id}});const keys=rows.flatMap(x=>['exam:presence:'+x.examAttemptId,draftKey(x.examSessionId,x.studentId)]);if(keys.length)await f.redis.del(...keys);}
      finally{await f.db.account.deleteMany({where:{accountId:{in:ids}}});}
    }
  }, 240000);
  const fault=process.env.ROM_REDIS_FAULT==='yes'?it:it.skip;
  fault('IT-ROM003-06: Redis gián đoạn và nộp bài sau phục hồi (API portion)', async () => {
    assertLocal();const f = fixture();const {s,e}=await setup(f);const id=s.examSessionId;await f.register(id,0);const a=await f.attempt(id,0,e.examId);const key=await f.draft(id,0,e.questionId);
    const container='itest_test_redis';const info=JSON.parse(execFileSync('docker',['inspect',container],{encoding:'utf8'}))[0];
    if(info.Name!=='/'+container||!info.State.Running||info.State.Paused||!info.NetworkSettings.Ports['6379/tcp']?.some((p:any)=>p.HostPort==='6380'))throw new Error('Refusing to interrupt unverified test Redis');
    const answers=[{questionId:e.questionId,answer:'A'}];const body={examSessionId:id,changes:answers};const req=(await f.http('post',attempts+'/draft',student)).req.send(body);
    execFileSync('docker',['pause',container],{timeout:15000,stdio:'ignore'});
    let response: Awaited<typeof req>|undefined;let transportError:unknown;
    let observedDuringOutage=false;
    const pending=Promise.resolve(req).then(r=>{response=r;},e=>{transportError=e;});
    try{await sleep(5000);observedDuringOutage=!!response&&response.status>=400;}
    finally{execFileSync('docker',['unpause',container],{timeout:15000,stdio:'ignore'});}
    await pending;
    // Retain evidence of outage handling, but still exercise recovery before asserting it.
    expect(transportError).toBeUndefined();
    await waitFor(async()=>{try{return await f.redis.ping()==='PONG';}catch{return false;}},15000);
    ok(await (await f.http('post',attempts+'/draft',student)).req.send(body));expect(JSON.parse(await f.redis.hget(key,'qid:'+e.questionId))).toMatchObject({answer:'A'});
    ok(await (await f.http('post',attempts+'/'+id+'/submit',student)).req.send({answers}));expect((await find(f,a.examAttemptId)).status).toBe('COMPLETED');expect(await f.db.result.count({where:{examAttemptId:a.examAttemptId}})).toBe(1);
    expect((await f.db.result.findUniqueOrThrow({where:{examAttemptId:a.examAttemptId}})).scoreDetail).toMatchObject({totalScore:2});
    expect(observedDuringOutage).toBe(true);expect(response).toBeDefined();denied(response!);
    // Browser-side retention of answers needs separate evidence.
  }, 90000);
});
