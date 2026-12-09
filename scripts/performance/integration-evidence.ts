import { createReadStream, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { spawn } from 'node:child_process';
import path from 'node:path';
type Fixture = { prefix:string; sessions:{id:string;code:string}[]; actors:{studentId:string;sessionId:string}[]; questions:{questionId:string}[] };

export async function verifyIntegrationEvidence(caseId:string, fixture:Fixture, journal:string, out:string){
  const draft=caseId==='PT-PERF002-06';
  if(!draft&&caseId!=='PT-PERF004-02')throw Error('Unsupported integration evidence workload');
  const size=draft?750:500;
  if(!/^PERFEX-[a-f0-9]{12}-$/.test(fixture.prefix)||fixture.sessions.length!==1||fixture.actors.length!==size)throw Error('Invalid isolated workload fixture');
  const sessionId=fixture.sessions[0].id;
  const actors=new Set(fixture.actors.map(a=>a.studentId));
  const questions=new Set(fixture.questions.map(q=>q.questionId));
  if(actors.size!==size||fixture.actors.some(a=>a.sessionId!==sessionId)||questions.size!==40)throw Error('Unexpected workload size or question mapping');
  const op=draft?'draft':'submit', rows:any[]=[];
  let acknowledged=0, failed=0;
  if(!existsSync(journal))throw Error('Missing actual k6 journal');
  for await(const line of createInterface({input:createReadStream(journal),crlfDelay:Infinity})){
    const index=line.indexOf('PERF_EVENT ');if(index<0)continue;
    const e=JSON.parse(line.slice(index+11));
    if(e.op!==op)continue;
    if(e.caseId!==caseId||e.sessionId!==sessionId||!actors.has(e.studentId))throw Error('Journal does not belong to the current dedicated workload');
    if(e.ok!==true||!Number.isInteger(e.status)||e.status<200||e.status>=300){failed++;continue;}
    if(!Number.isFinite(e.end)||e.end<e.start)throw Error('Invalid acknowledgment timestamp');
    acknowledged++;
    const answers=draft?e.changes:e.answers;
    if(!Array.isArray(answers)||!answers.length||answers.some((a:any)=>!questions.has(a.questionId)||!Object.hasOwn(a,'answer')))throw Error('Missing actual acknowledged answers');
    if(draft)for(const a of answers)rows.push({examSessionId:sessionId,studentId:e.studentId,questionId:a.questionId,answer:a.answer,timestamp:e.end});
    else{
      if(answers.length!==40||new Set(answers.map((a:any)=>a.questionId)).size!==40)throw Error('Expected 40 submitted answers per successful request');
      rows.push({examSessionId:sessionId,studentId:e.studentId,answers});
    }
  }
  if(!rows.length)throw Error('No successful requests in real k6 journal');
  const evidence=path.join(out,draft?'draft_ok.jsonl':'submit_ok.jsonl');
  writeFileSync(evidence,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
  const testId=draft?'IT-PERF002-02':'IT-PERF004-01';
  const suite=draft?'perf002':'perf004';
  const report=path.join(out,'integration-evidence.jest.json');
  const child={...process.env,PERF_EXTERNAL_EVIDENCE:'yes',PERF_EVIDENCE_SESSION_ID:sessionId,
    ...(draft?{PERF_DRAFT_OK_JSONL:evidence,PERF_SUBMIT_OK_JSONL:''}:{PERF_SUBMIT_OK_JSONL:evidence,PERF_DRAFT_OK_JSONL:''})};
  const exit=await new Promise<number>(resolve=>{
    const p=spawn(process.execPath,[path.resolve('node_modules/jest/bin/jest.js'),'--config','config/jest/jest.integration.config.ts','--runInBand','--runTestsByPath','tests/integration/nfr-perf/'+suite+'.spec.ts','--testNamePattern',testId,'--json','--outputFile',report],{env:child,stdio:'inherit',windowsHide:true});
    p.once('error',()=>resolve(2));p.once('close',c=>resolve(c??2));
  });
  let status='BLOCKED';
  if(existsSync(report)){
    const j=JSON.parse(readFileSync(report,'utf8'));
    const cases=(j.testResults||[]).flatMap((s:any)=>s.assertionResults||[]).filter((r:any)=>(r.fullName||r.title).includes(testId));
    status=cases.length===1&&cases[0].status==='passed'&&exit===0&&j.success===true?'PASSED':exit!==0||cases.some((r:any)=>r.status==='failed')?'FAILED':'BLOCKED';
  }
  const summary={caseId,testId,sessionId,acknowledged,failed,rows:rows.length,status,jestExitCode:exit,report,evidence};
  writeFileSync(path.join(out,'integration-evidence.json'),JSON.stringify(summary,null,2));
  if(process.env.INTEGRATION_EVIDENCE_RESULT)writeFileSync(process.env.INTEGRATION_EVIDENCE_RESULT,JSON.stringify(summary,null,2));
  return status==='PASSED'?0:status==='FAILED'?1:2;
}
