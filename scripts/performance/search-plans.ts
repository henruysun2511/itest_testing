import * as dotenv from 'dotenv';
import path from 'node:path';
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { PrismaClient } from '../../../itest_be/src/generated/prisma/client';

dotenv.config({path:path.resolve('.env.test')});
const dir=path.resolve('fixtures/performance/.local');
const manifest=path.join(dir,'data.json');
const output=process.env.PERF_PLAN_FILE||path.resolve('reports/performance/search-plans.json');
type Filter={api:string;name:string;query:Record<string,string|number>;total?:number};
const dbUrl=new URL(process.env.DATABASE_URL||'');
if(process.env.PERF_ALLOW_LOAD!=='YES'||!['localhost','127.0.0.1','[::1]'].includes(dbUrl.hostname)||
   dbUrl.port!=='5433'||dbUrl.pathname!=='/itest_test'||(process.env.DIRECT_URL&&new URL(process.env.DIRECT_URL).href!==dbUrl.href)){
  throw new Error('Dedicated test database only');
}
const db=new PrismaClient();
const wrap=(v:unknown)=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?x.toString():x,2);
async function run(){
  const fixture=JSON.parse(readFileSync(manifest,'utf8'));
  if(fixture.profile!=='large')throw new Error('Run performance:seed -- --large first');
  const prefix=fixture.prefix;
  if(!/^PERF-[a-f0-9]{12}-$/.test(prefix))throw new Error('Invalid fixture namespace');
  const counts=await Promise.all([db.account.count({where:{deletedAt:null}}),db.student.count(),db.result.count(),db.examSession.count()]);
  if(counts.some(n=>n<100000))throw new Error('Each of the four tables must contain at least 100000 rows');
  await db.$executeRawUnsafe('ANALYZE');
  const filters:Filter[]=[
    {api:'accounts',name:'username-many',query:{search:'SV2600',limit:100}},
    {api:'accounts',name:'email-role',query:{search:'@hvnh.edu.vn',roleName:'STUDENT',limit:100}},
    {api:'accounts',name:'username-few',query:{search:prefix+'SV2600000',limit:100}},
    {api:'accounts',name:'username-none',query:{search:prefix+'missing',limit:100}},
    {api:'results',name:'score-many',query:{studentCode:'26A40',minTotalScore:5,maxTotalScore:9,limit:100}},
    {api:'results',name:'score-few',query:{studentCode:prefix+'26A40000',minTotalScore:0,maxTotalScore:10,limit:100}},
    {api:'results',name:'score-none',query:{studentCode:prefix+'missing',minTotalScore:5,maxTotalScore:9,limit:100}},
    {api:'sessions',name:'session-many',query:{search:'CT2026',status:'FINISHED',date:'2026-06-15',limit:20}},
    {api:'sessions',name:'session-few',query:{search:prefix+'CT2026-000000',status:'FINISHED',date:'2026-06-15',limit:20}},
    {api:'sessions',name:'session-none',query:{search:prefix+'missing',status:'FINISHED',date:'2026-06-15',limit:20}}
  ];
  const plans:unknown[]=[];
  const summarize=(v:any):number=>Number(v[0].count);
  for(const f of filters){
    const q=f.query;
    let countSql:string,planSql:string,params:unknown[];
    if(f.api==='accounts'){
      params=['%'+q.search+'%',q.roleName?'%'+q.roleName+'%':null];
      const predicate="a.deleted_at IS NULL AND (a.username ILIKE $1 OR a.email ILIKE $1) AND ($2::text IS NULL OR ro.role_name ILIKE $2)";
      const from=" FROM accounts a JOIN roles ro ON ro.role_id=a.role_id WHERE "+predicate;
      countSql='SELECT COUNT(*) AS count'+from;
      planSql='SELECT a.account_id,a.username,a.email,ro.role_name'+from+' ORDER BY a.created_at DESC LIMIT '+Number(q.limit);
    }else if(f.api==='results'){
      params=['%'+q.studentCode+'%',q.minTotalScore,q.maxTotalScore];
      const from=" FROM results r JOIN exam_attempts ea ON ea.exam_attempt_id=r.exam_attempt_id JOIN students s ON s.student_id=ea.student_id WHERE s.student_code ILIKE $1 AND (r.score_detail->>'totalScore')::numeric >= $2::numeric AND (r.score_detail->>'totalScore')::numeric <= $3::numeric";
      countSql='SELECT COUNT(*) AS count'+from;
      planSql="SELECT r.result_id"+from+" ORDER BY (r.score_detail->>'totalScore')::numeric DESC NULLS LAST,r.result_id ASC LIMIT "+Number(q.limit);
    }else{
      params=['%'+q.search+'%',q.status,'2026-06-15T00:00:00.000Z','2026-06-15T23:59:59.999Z'];
      const from=" FROM exam_sessions es WHERE es.exam_session_code ILIKE $1 AND es.status::text=$2 AND es.date BETWEEN $3::timestamptz AND $4::timestamptz";
      countSql='SELECT COUNT(*) AS count'+from;
      planSql='SELECT es.exam_session_id,es.exam_session_code,es.date,es.status'+from+' ORDER BY es.date DESC LIMIT '+Number(q.limit);
    }
    f.total=summarize(await db.$queryRawUnsafe(countSql,...params));
    const plan=await db.$queryRawUnsafe('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+planSql,...params);
    plans.push({api:f.api,filter:f.name,expectedTotal:f.total,query:planSql,plan});
  }
  const logSetting=await db.$queryRawUnsafe('SHOW log_min_duration_statement');
  const indexes=await db.$queryRawUnsafe("SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND tablename IN ('accounts','roles','students','results','exam_attempts','exam_sessions') ORDER BY tablename,indexname");
  const evidence={capturedAt:new Date().toISOString(),profile:fixture.profile,counts:{accounts:counts[0],students:counts[1],results:counts[2],sessions:counts[3]},logSetting,indexes,plans,
    assessment:'REVIEW_REQUIRED',note:'Representative SQL based on repository filters. Review selective/nonselective plans and actual server slow-query logs; a sequential scan alone does not prove failure.'};
  mkdirSync(path.dirname(output),{recursive:true});
  writeFileSync(output,wrap(evidence));
  // All expected totals come from independent SQL, not the HTTP system under test.
  writeFileSync(manifest,JSON.stringify({...fixture,filters,searchPlanCapturedAt:evidence.capturedAt}),{mode:0o600});
  console.log('Search plan evidence:',output);
}
run().catch(e=>{console.error('Search plan collection failed:',e instanceof Error?e.message:'unknown');process.exitCode=1;}).finally(()=>db.$disconnect());
