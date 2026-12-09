import path from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {PerformanceExamFixture} from '../../helpers/performance/exam-fixture';
import {apiLogin,api,delay,percentile} from '../../helpers/performance/browser';
import {testFiles,validatePng,pacedUpload} from '../../helpers/performance/files';
import {faceFixtures} from './join-ui';

export async function uploadRun(out:string,base:string){
 if(process.env.PERF_ALLOW_TEST_STORAGE!=='YES')throw Error('Explicit PERF_ALLOW_TEST_STORAGE=YES required: dedicated non-production Cloudinary and Supabase storage only');
 const f=new PerformanceExamFixture();let created=false,stop=false,background:Promise<void>|undefined;
 let faces:any[]|undefined,faceBlock:string|null=null;
 try{faces=faceFixtures(10,[]);}catch(e){faceBlock=e instanceof Error?e.message:'Face fixtures missing';}
 const rows:any[]=[],lookups:any[]=[],cleanupErrors:any[]=[];
 try{
  await f.init();const data=await f.create([10],{join:true,faces});created=true;
  const auth=await apiLogin(base,data.admin);
  const paths=await testFiles(path.join(f.dir,'upload-files'));
  const png=validatePng(paths.png),pdf=readFileSync(paths.pdf);
  if(pdf.length>1024*1024||pdf.subarray(0,5).toString()!=='%PDF-')throw Error('Invalid PDF test fixture');
  const folder=data.prefix+'media';
  background=(async()=>{
   while(!stop){
    const start=Date.now();
    try{const r=await api(base,auth,'/accounts?page=1&limit=20','GET');lookups.push({start:r.start,end:r.end,status:r.status,ok:r.ok&&Array.isArray(r.data),ms:r.end-r.start});}
    catch{lookups.push({start,ok:false});}
    await delay(1000);
   }
  })();
  async function media(trial:number,calibration=false){
   const r=await pacedUpload(base,'/cloudinaries/media',auth,png,'image/png','file','media.png',{folder});
   let cleaned=false;
   if(r.data?.public_id&&typeof r.data.public_id==='string'){
    const deleted=await api(base,auth,'/cloudinaries/media','DELETE',{publicId:r.data.public_id,resourceType:'image'});
    cleaned=deleted.ok;
    if(!cleaned)cleanupErrors.push({type:'media',id:r.data.public_id});
   }
   const {data:unused,...e}=r;
   rows.push({type:'png',trial,calibration,cleaned,...e});
   return r;
  }
  const calibration=await media(0,true);
  const bandwidthVerified=calibration.complete&&calibration.achievedMbps!==null&&calibration.achievedMbps>=3.8&&calibration.achievedMbps<=4.05;
  if(!bandwidthVerified)throw Error('Client send-rate calibration outside 4 Mbps tolerance');
  for(let i=1;i<=10;i++){
   await media(i);
   const r=await pacedUpload(base,'/storage/exam-pdf-exams',auth,pdf,'application/pdf','file','exam.pdf');
   let cleaned=false;
   if(typeof r.data?.objectKey==='string'&&r.data.objectKey.startsWith('exams/')){
    const del=await api(base,auth,'/storage/exam-pdf','DELETE',{filePath:r.data.objectKey});cleaned=del.ok;
    if(!cleaned)cleanupErrors.push({type:'pdf',id:r.data.objectKey});
   }
   const {data:unused,...e}=r;rows.push({type:'pdf',trial:i,calibration:false,cleaned,...e});
   if(faces){
    const actor=data.actors[i-1],token=await apiLogin(base,actor),jpeg=readFileSync(actor.facePath!);
    const result=await pacedUpload(base,'/exam-sessions/'+actor.sessionId+'/join',token,jpeg,'image/jpeg','face','face.jpg');
    const registration=await f.db.examRegistration.findUnique({where:{studentCode_examSessionId:{studentCode:actor.studentCode,examSessionId:actor.sessionId}}});
    const {data:ignore,...sample}=result;rows.push({type:'face',trial:i,calibration:false,cleaned:true,facePassed:registration?.faceVerificationResult==='PASSED',...sample});
   }
  }
  const measured=rows.filter(x=>!x.calibration);
  const summary=Object.fromEntries(['png','pdf','face'].map(type=>{
   const r=measured.filter(x=>x.type===type);
   return [type,{count:r.length,p95Ms:percentile(r.map(x=>x.ms)),maxMs:r.length?Math.max(...r.map(x=>x.ms)):null,failures:r.filter(x=>!x.ok||!x.complete||x.ms>30000||!x.cleaned||(type==='face'&&!x.facePassed)).length}];
  }));
  writeFileSync(path.join(out,'upload-summary.json'),JSON.stringify({caseId:'PT-PERF001-04',bandwidthVerified,bandwidthBasis:'application-paced bytes measured at HTTP client; verify actual wire rate separately for formal acceptance',rows,summary,lookups,cleanupErrors,faceBlock,assessment:'REVIEW_REQUIRED'},null,2));
  return measured.some(x=>!x.ok||!x.complete||x.ms>30000||!x.cleaned)||lookups.some(x=>!x.ok)||cleanupErrors.length?1:faceBlock?2:2;
 }finally{
  stop=true;if(background)await background.catch(()=>{});
  // Persist partial evidence even if any transport or fixture failed.
  writeFileSync(path.join(out,'upload-partial.json'),JSON.stringify({rows,lookups,cleanupErrors,faceBlock},null,2));
  try{if(created)await f.cleanup();}finally{await f.disconnect();}
 }
}
