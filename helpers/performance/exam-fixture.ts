import { randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { Prisma } from '../../../itest_backend/src/generated/prisma/client';
import { createPerformancePrisma } from './database';

const requireBe=createRequire(path.resolve('../itest_backend/package.json'));
type Actor={username:string;password:string;accountId:string;studentId:string;studentCode:string;role:'STUDENT';sessionId:string;attemptId:string|null;facePath?:string;cameraPath?:string};
type FaceFixture={subjectId:string;embedding:number[];jpeg:string;camera?:string};
type State={prefix:string;courseId:string;setId:string;examId:string;questionIds:string[];sessionIds:string[];adminId:string};
export class PerformanceExamFixture {
  readonly db=createPerformancePrisma();
  readonly redis=new (requireBe('ioredis'))(process.env.REDIS_URL||'redis://localhost:6380',{lazyConnect:true,maxRetriesPerRequest:1,connectTimeout:5000});
  readonly dir=path.resolve('fixtures/performance/.local');
  readonly stateFile=path.join(this.dir,'exam-state.json');
  readonly manifest=path.join(this.dir,'exam-data.json');
  private state?:State;
  private save(){writeFileSync(this.stateFile,JSON.stringify(this.state),{mode:0o600});}
  async init(){
    this.redis.on('error',()=>{});
    await this.redis.connect();await this.db.$connect();
  }
  async create(groups:number[],opts:{join?:boolean;essay?:boolean;mixed?:boolean;close?:boolean;faces?:FaceFixture[];teacherCount?:number}={}){
    if(existsSync(this.stateFile)||existsSync(this.manifest))throw new Error('Existing exam fixture; use performance:exam-cleanup first');
    if(!groups.length||groups.some(n=>!Number.isInteger(n)||n<1)||groups.reduce((a,b)=>a+b,0)>1000)throw new Error('Invalid exam fixture size');
    mkdirSync(this.dir,{recursive:true});
    const prefix='PERFEX-'+randomBytes(6).toString('hex')+'-';
    const roles=await this.db.role.findMany({where:{roleName:{in:['ADMIN','STUDENT','TEACHER']}}});
    const role=(name:string)=>{const r=roles.find(x=>x.roleName===name);if(!r)throw Error('Missing '+name+' role; run base seed');return r.roleId;};
    const department=await this.db.department.findFirstOrThrow();
    const password=randomBytes(18).toString('hex');
    const hash=await requireBe('bcrypt').hash(password,10);
    const s:State={prefix,courseId:randomUUID(),setId:randomUUID(),examId:randomUUID(),questionIds:Array.from({length:40},()=>randomUUID()),sessionIds:groups.map(()=>randomUUID()),adminId:randomUUID()};
    this.state=s;
    writeFileSync(this.stateFile,JSON.stringify(s),{mode:0o600,flag:'wx'});
    const admin={accountId:s.adminId,username:prefix+'admin',password,role:'ADMIN'};
    const teachers=Array.from({length:opts.teacherCount??1},(_,i)=>({accountId:randomUUID(),teacherId:randomUUID(),username:prefix+'teacher'+i,password,role:'TEACHER'}));
    const teacher=teachers[0];
    await this.db.$transaction([
      this.db.account.createMany({data:[admin,...teachers].map(a=>({accountId:a.accountId,username:a.username,password:hash,type:'LOCAL',status:'ACTIVE',roleId:role(a.role)}))}),
      this.db.profile.createMany({data:[admin,...teachers].map(a=>({accountId:a.accountId,fullName:a.username,faceEmbedding:[]}))}),
      this.db.teacher.createMany({data:teachers.map((t,i)=>({teacherId:t.teacherId,accountId:t.accountId,teacherCode:prefix+'GV'+i,departmentId:department.departmentId}))})
    ]);
    await this.db.course.create({data:{courseId:s.courseId,name:prefix+'course',departmentId:department.departmentId}});
    await this.db.teacherCourse.createMany({data:teachers.map(t=>({teacherId:t.teacherId,courseId:s.courseId}))});
    await this.db.examSet.create({data:{examSetId:s.setId,name:prefix+'set',courseId:s.courseId,createdBy:s.adminId}});
    await this.db.exam.create({data:{examId:s.examId,title:prefix+'exam',objectKey:prefix+'exam.pdf',examSetId:s.setId,createdBy:s.adminId,status:'ACCEPTED',examCodes:['101','102','103','104'],hasEssay:!!opts.essay}});
    const part=await this.db.part.create({data:{examId:s.examId,partIndex:1,content:'Performance test',mediaUrls:[]}});
    const group=await this.db.questionGroup.create({data:{partId:part.partId,groupIndex:1,instruction:'Chọn đáp án',mediaUrls:[]}});
    const questions=s.questionIds.map((questionId,i)=>({questionId,questionNumber:i+1,questionType:opts.essay&&i===39?'ESSAY' as const:opts.mixed&&i===1?'MULTIPLE_CHOICE' as const:'SINGLE_CHOICE' as const}));
    await this.db.question.createMany({data:questions.map(q=>({...q,groupId:group.groupId,content:'Câu '+q.questionNumber,options:q.questionType==='ESSAY'?Prisma.JsonNull:['A','B','C','D'].map(label=>({label,text:'Lựa chọn '+label+' câu '+q.questionNumber}))}))});
    await this.db.questionAnswer.createMany({data:questions.map(q=>({examId:s.examId,questionId:q.questionId,correctAnswer:q.questionType==='ESSAY'?[]:['A'],points:0.25}))});
    const sessions=s.sessionIds.map((examSessionId,i)=>({examSessionId,examSessionCode:prefix+'CS'+groups[i]+'-'+i,examSetId:s.setId,createdBy:s.adminId,date:new Date(Date.now()-60000),duration:120,room:'PERF-'+i,isCameraRequired:!!opts.faces,status:'IN_PROGRESS' as const}));
    await this.db.examSession.createMany({data:sessions});
    await this.db.examSessionTeacher.createMany({data:sessions.flatMap(x=>teachers.map(t=>({examSessionId:x.examSessionId,teacherId:t.teacherId})))});
    const actors:Actor[]=[];
    for(let g=0;g<groups.length;g++)for(let i=0;i<groups[g];i++){
      const username=prefix+'sv'+g+'-'+i;
      actors.push({username,password,accountId:randomUUID(),studentId:randomUUID(),studentCode:username.toUpperCase(),role:'STUDENT',sessionId:s.sessionIds[g],attemptId:opts.join?null:randomUUID()});
    }
    if(opts.faces){
      if(opts.faces.length!==actors.length)throw Error('Face fixture count mismatch');
      actors.forEach((a,i)=>{a.facePath=path.resolve(opts.faces![i].jpeg);if(opts.faces![i].camera)a.cameraPath=path.resolve(opts.faces![i].camera!);});
    }
    for(let i=0;i<actors.length;i+=100){
      const batch=actors.slice(i,i+100);
      await this.db.$transaction([
        this.db.account.createMany({data:batch.map(a=>({accountId:a.accountId,username:a.username,password:hash,type:'LOCAL',status:'ACTIVE',roleId:role('STUDENT')}))}),
        this.db.profile.createMany({data:batch.map((a,j)=>({accountId:a.accountId,fullName:a.username,faceEmbedding:opts.faces?.[i+j].embedding??[]}))}),
        this.db.student.createMany({data:batch.map(a=>({studentId:a.studentId,accountId:a.accountId,studentCode:a.studentCode,departmentId:department.departmentId}))}),
        this.db.examRegistration.createMany({data:batch.map((a,j)=>({examSessionId:a.sessionId,studentCode:a.studentCode,fullName:a.username,candidateNumber:String(i+j+1),status:'REGISTERED',isAccessGranted:true}))}),
        this.db.examAttempt.createMany({data:batch.filter(a=>a.attemptId).map(a=>({examAttemptId:a.attemptId!,studentId:a.studentId,examSessionId:a.sessionId,examId:s.examId,examCode:'101',ip:'127.0.0.1',status:'IN_PROGRESS'}))})
      ]);
    }
    if(opts.close){
      const p=this.redis.pipeline();
      for(const a of actors){
        const key='exam:draft:'+a.sessionId+':'+a.studentId;
        for(const q of questions)p.hset(key,'qid:'+q.questionId,JSON.stringify({questionId:q.questionId,answer:'A'}));
        p.expire(key,7200);
      }
      const result=await p.exec();if(!result||result.some((v:any)=>v[0]))throw new Error('Draft seed failed');
    }
    await this.redis.del('exam:'+s.examId+':answers');
    const manifest={schemaVersion:2,prefix,profile:'exam',admin,teacher,teachers,examSetId:s.setId,examSetName:prefix+'set',sessions:sessions.map(x=>({id:x.examSessionId,code:x.examSessionCode})),examId:s.examId,questions,actors,groups};
    writeFileSync(this.manifest,JSON.stringify(manifest),{mode:0o600});
    return manifest;
  }
  async cleanup(){
    if(!existsSync(this.stateFile))return;
    const s=JSON.parse(readFileSync(this.stateFile,'utf8')) as State;
    if(!/^PERFEX-[a-f0-9]{12}-$/.test(s.prefix))throw Error('Invalid fixture state');
    const sessions=await this.db.examSession.findMany({where:{examSessionId:{in:s.sessionIds},examSessionCode:{startsWith:s.prefix}},select:{examSessionId:true}});
    const attempts=await this.db.examAttempt.findMany({where:{examSessionId:{in:sessions.map(x=>x.examSessionId)}},select:{examAttemptId:true,examSessionId:true,studentId:true}});
    const keys=attempts.flatMap(a=>['exam:presence:'+a.examAttemptId,'exam:draft:'+a.examSessionId+':'+a.studentId]);
    keys.push('exam:'+s.examId+':answers');
    for(let i=0;i<keys.length;i+=200)await this.redis.del(...keys.slice(i,i+200));
    await this.db.examSession.deleteMany({where:{examSessionId:{in:sessions.map(x=>x.examSessionId)},examSessionCode:{startsWith:s.prefix}}});
    // Questions have a nullable group relation but no cascade from the group in current schema.
    await this.db.question.deleteMany({where:{questionId:{in:s.questionIds}}});
    await this.db.examSet.deleteMany({where:{examSetId:s.setId,name:s.prefix+'set'}});
    await this.db.course.deleteMany({where:{courseId:s.courseId,name:s.prefix+'course'}});
    // API bulk imports may have generated accounts and sessions under the same namespace.
    await this.db.examSession.deleteMany({where:{examSessionCode:{startsWith:s.prefix},createdBy:s.adminId}});
    await this.db.account.deleteMany({where:{username:{startsWith:s.prefix}}});
    if(existsSync(this.manifest))unlinkSync(this.manifest);
    unlinkSync(this.stateFile);
  }
  async disconnect(){this.redis.disconnect();await this.db.$disconnect();}
}
