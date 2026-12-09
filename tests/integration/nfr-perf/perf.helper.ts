import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SesFixture, ok, denied, listData, draftKey, studentUsers } from '../ses/ses.helper';
import { openSse } from '../ses/ses.sse';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import request from 'supertest';
import { environment } from '@config/environment';
export { ok, denied, listData, draftKey, studentUsers, openSse };
export const teacher=SEED_ACCOUNTS.TEACHER_1;
export const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
export function usePerfFixture(){
 let f:SesFixture;
 beforeEach(async()=>{f=new SesFixture();f.prefix='ITPERF-'+randomUUID().slice(0,8);await f.init();});
 afterEach(async()=>{await f?.cleanup();});
 return ()=>f;
}
export async function setup(f:SesFixture){
 const set=await f.set(1),e=set.exams[0],s=await f.session(set.examSetId,undefined,{status:'IN_PROGRESS'});
 return {set,e,s};
}
export async function call(f:SesFixture,method:'get'|'post'|'patch',url:string,user?:string,body?:unknown,timeout=15000){
 const req=request(environment.backendUrl)[method](url).set('Authorization','Bearer '+await f.token(user)).timeout({deadline:timeout});
 return body===undefined?await req:await req.send(body as object);
}
export async function waitFor(check:()=>boolean|Promise<boolean>,ms=15000){
 const deadline=Date.now()+ms;
 while(!await check()){if(Date.now()>deadline)throw new Error('Condition timeout');await sleep(100);}
}
export function readJsonl(path:string):any[]{
 const rows=readFileSync(path,'utf8').split(/\r?\n/).filter(l=>l.trim()).map(l=>JSON.parse(l));
 if(!rows.length)throw new Error('Evidence file is empty: '+path);
 return rows;
}
export function checkExternalSession(f:SesFixture,id:string){
 if(process.env.PERF_EXTERNAL_EVIDENCE!=='yes'||!process.env.PERF_EVIDENCE_SESSION_ID||id!==process.env.PERF_EVIDENCE_SESSION_ID)throw new Error('Explicit test session ID required');
 return f.db.examSession.findUniqueOrThrow({where:{examSessionId:id}});
}
export function normalizeAnswer(answer:unknown):string|null{
 if(answer===null||answer===undefined)return null;
 return typeof answer==='string'?answer:JSON.stringify(answer);
}
