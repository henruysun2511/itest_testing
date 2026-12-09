import { createRequire } from 'node:module';
import path from 'node:path';
import { environment } from '@config/environment';
import { assertLocal } from './environment.helper';
const requireBe=createRequire(path.resolve(process.cwd(),'../itest_backend/package.json'));
export async function observeFaceJob(attemptId:string,upload:()=>Promise<unknown>,outcome:'completed'|'failed'){
  assertLocal();
  if(process.env.FACE_WORKER_INTEGRATION!=='yes')throw new Error('FACE_WORKER_INTEGRATION=yes required');
  const {Queue,QueueEvents}=requireBe('bullmq');
  const url=new URL(environment.redisUrl||'redis://localhost:6380');
  const opts={prefix:process.env.FACE_QUEUE_PREFIX||'bull:ITEST:test',connection:{host:url.hostname,port:Number(url.port),password:url.password?decodeURIComponent(url.password):process.env.REDIS_PASSWORD,maxRetriesPerRequest:null}};
  const q=new Queue('face-verification',opts),events=new QueueEvents('face-verification',opts);
  let pausedByTest=false,jobId:string|undefined;
  try{
    await events.waitUntilReady();
    if(await q.isPaused())throw new Error('Dedicated face queue already paused');
    expect((await q.getWorkers()).length).toBeGreaterThan(0);
    await q.pause();pausedByTest=true;
    await upload();
    const jobs=(await q.getJobs(['waiting','paused','prioritized'])).filter((j:any)=>j.data?.examAttemptId===attemptId);
    expect(jobs).toHaveLength(1);
    const job=jobs[0];jobId=String(job.id);
    expect(typeof job.data.imageBuffer).toBe('string');expect(job.data.imageBuffer.length).toBeGreaterThan(0);
    expect(job.opts.attempts).toBe(2);
    const terminal=job.waitUntilFinished(events,45000).then(()=>({state:'completed'}),async(error:unknown)=>{
      const state=await q.getJob(jobId);
      // waitUntilFinished timeout is never a valid failed outcome.
      if(/timed out|timeout/i.test(String(error)))throw error;
      if(state&&await state.getState()!=='failed')throw error;
      return {state:'failed'};
    });
    await q.resume();pausedByTest=false;
    const observed=await terminal;
    expect(observed.state).toBe(outcome);
    const remaining=await q.getJob(jobId);
    if(outcome==='completed')expect(remaining??null).toBeNull();
    else if(remaining)expect(remaining.data.imageBuffer).toBeUndefined();
    return {jobId,outcome};
  }finally{
    try{
      if(jobId){const remaining=await q.getJob(jobId);if(remaining&&await remaining.getState()!=='active')await remaining.remove();}
    }finally{
      try{if(pausedByTest)await q.resume();}finally{try{await events.close();}finally{await q.close();}}
    }
  }
}
