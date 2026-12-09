'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { spawnSync } = require('node:child_process');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'fixtures/integration/.local');
const face=path.join(root,'fixtures/face');
const dotenv=require('dotenv');
const env={...dotenv.parse(fs.readFileSync(path.join(root,'.env.test'))),...process.env};
require('./run-integration.cjs').local(env);
const args=process.argv.slice(2);
const flags=new Set(args);
if(args.some(a=>!['--face','--pdf'].includes(a))) throw Error('Use --face and/or --pdf');
const makeFace=flags.has('--face') || !args.length;
const makePdf=flags.has('--pdf') || !args.length;
const names=['face_register.jpg','face_ok.jpg','face_other.jpg'];
function exists(p){return fs.existsSync(p)&&fs.statSync(p).isFile();}
function find(root,name){
  const result=[];
  for(const e of fs.readdirSync(root,{withFileTypes:true})){
    const p=path.join(root,e.name);
    if(e.isDirectory())result.push(...find(p,name));
    else if(e.isFile()&&e.name.toLowerCase()===name)result.push(p);
  }
  return result;
}
async function main(){
  fs.mkdirSync(output,{recursive:true});
  const envPath=path.join(output,'fixtures.env');
  const settings=exists(envPath)?dotenv.parse(fs.readFileSync(envPath)):{};
  if(makeFace){
    if(env.INTEGRATION_ALLOW_FACE_FIXTURES!=='yes')throw Error('Set INTEGRATION_ALLOW_FACE_FIXTURES=yes only for approved synthetic/consented face images');
    fs.mkdirSync(face,{recursive:true});
    if(names.some(n=>!exists(path.join(face,n)))){
      const zip=path.join(root,'itest_face_fixtures.zip');
      if(!exists(zip))throw Error('Face fixture archive not found; supply the three approved images in fixtures/face.');
      const temp=fs.mkdtempSync(path.join(output,'face-extract-'));
      try{
        const result=process.platform==='win32'
          ? spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Expand-Archive -LiteralPath $env:ITEST_FIXTURE_ZIP -DestinationPath $env:ITEST_FIXTURE_TEMP'],{env:{...process.env,ITEST_FIXTURE_ZIP:zip,ITEST_FIXTURE_TEMP:temp},stdio:'inherit'})
          : spawnSync('unzip',['-q',zip,'-d',temp],{stdio:'inherit'});
        if(result.status!==0)throw Error('Could not extract archive; extract approved images manually.');
        for(const n of names){
          const matches=find(temp,n);
          if(matches.length!==1)throw Error('Archive must contain exactly one '+n);
          const dest=path.join(face,n);
          if(!exists(dest))fs.copyFileSync(matches[0],dest,fs.constants.COPYFILE_EXCL);
        }
      }finally{fs.rmSync(temp,{recursive:true,force:true});}
    }
    const ai=new URL(env.AI_FACE_URL||'http://localhost:8000');
    if(!['localhost','127.0.0.1','[::1]'].includes(ai.hostname)||ai.port!=='8000'||ai.protocol!=='http:')throw Error('Use local test AI port 8000');
    for(const n of names) {
      const p=path.join(face,n), bytes=fs.readFileSync(p);
      if(bytes.length===0||bytes.length>50*1024||bytes[0]!==255||bytes[1]!==216)throw Error(n+' must be JPEG, at most 50 KiB, for periodic face tests; resize approved source locally');
    }
    const form=new FormData();
    form.append('image',new Blob([fs.readFileSync(path.join(face,names[0]))],{type:'image/jpeg'}),names[0]);
    const response=await fetch(new URL('/api/embedding/extract',ai),{method:'POST',body:form,redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('AI embedding extraction HTTP '+response.status);
    const data=await response.json();
    if(data.success!==true||data.dimensions!==128||!Array.isArray(data.embedding)||data.embedding.length!==128||!data.embedding.every(Number.isFinite))throw Error('AI did not return a valid 128-value embedding');
    fs.writeFileSync(path.join(face,'embedding.json'),JSON.stringify(data.embedding),{mode:0o600});
    Object.assign(settings,{SES_FACE_OK:'fixtures/face/face_ok.jpg',SES_FACE_OTHER:'fixtures/face/face_other.jpg',SES_FACE_EMBEDDING:'fixtures/face/embedding.json',MON_FACE_OTHER:'fixtures/face/face_other.jpg',MON_FACE_EMBEDDING:'fixtures/face/embedding.json',SEC_FACE_FILE:'fixtures/face/face_ok.jpg',SEC_FACE_EMBEDDING:'fixtures/face/embedding.json',SEC_FACE_OUTCOME:'completed',ROM_FACE_FILE:'fixtures/face/face_ok.jpg',ROM_FACE_EMBEDDING:'fixtures/face/embedding.json'});
    console.log('Prepared actual AI embedding and local image paths (matching/mismatch must still be tested).');
  }
  if(makePdf){
    const req=createRequire(path.join(root,'../itest_backend/package.json'));
    const { PDFDocument, StandardFonts }=req('pdf-lib');
    for(const [name,n] of [['small.pdf',1],['long.pdf',20]]){
      const doc=await PDFDocument.create(), font=await doc.embedFont(StandardFonts.Helvetica);
      for(let i=1;i<=n;i++){
        const p=doc.addPage([595,842]);
        p.drawText('ITEST Synthetic Exam - Part '+i,{x:50,y:790,size:16,font});
        for(let j=1;j<=4;j++){
          p.drawText('Question '+((i-1)*4+j)+'. What is '+j+' + 1?',{x:50,y:740-(j-1)*130,size:12,font});
          p.drawText('A. '+(j+1)+'    B. '+(j+2)+'    C. '+(j+3)+'    D. '+(j+4),{x:55,y:710-(j-1)*130,size:12,font});
        }
      }
      fs.writeFileSync(path.join(output,name),await doc.save());
    }
    const systemDoc=await PDFDocument.create();
    const systemFont=await systemDoc.embedFont(StandardFonts.Helvetica);
    const sheet=systemDoc.addPage([595,842]);
    const line=(s,y,size=12)=>sheet.drawText(s,{x:45,y,size,font:systemFont});
    line('PART 1: READING COMPREHENSION',790,16);
    line('Group 1: Read the passage and answer Questions 1-3.',755,13);
    line('Lan has two red books and one blue book. She studies at home.',730);
    const questions=[
      ['How many red books does Lan have?','Two','One','Three','Four'],
      ['What color is her other book?','Blue','Green','White','Yellow'],
      ['Where does Lan study?','At home','At school','At a cafe','On a bus'],
      ['What does Minh ride?','A bicycle','A train','A bus','A car'],
      ['When does Minh visit the library?','Monday','Tuesday','Friday','Sunday']
    ];
    for(let i=0;i<questions.length;i++){
      if(i===3){
        line('Group 2: Read the passage and answer Questions 4-5.',430,13);
        line('Minh rides a bicycle and visits the library on Monday.',405);
      }
      const y=i<3?690-i*80:365-(i-3)*80;
      const q=questions[i];
      line('Question '+(i+1)+'. '+q[0],y);
      line('A. '+q[1]+'    B. '+q[2]+'    C. '+q[3]+'    D. '+q[4],y-25,11);
    }
    fs.writeFileSync(path.join(output,'system-five.pdf'),await systemDoc.save());
    settings.SYSTEM_QST_EXAM_PDF='fixtures/integration/.local/system-five.pdf';
    Object.assign(settings,{EXM_PDF_FIXTURE:'fixtures/integration/.local/small.pdf',EXM_SMALL_PDF:'fixtures/integration/.local/small.pdf'});
    console.log('Generated one-page and 20-page synthetic PDFs. Cloud signed URLs and real Gemini output still require dedicated cloud execution.');
  }
  fs.writeFileSync(envPath,Object.entries(settings).map(([k,v])=>k+'='+JSON.stringify(v)).join('\n')+'\n',{mode:0o600});
  console.log('Fixture settings saved to fixtures/integration/.local/fixtures.env (not committed).');
}
main().catch(e=>{console.error('Fixture preparation failed: '+e.message);process.exitCode=2;});
