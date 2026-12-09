import {randomBytes} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import {once} from 'node:events';
import {delay} from './browser';

const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function chunk(name:string,data:Buffer){
 const type=Buffer.from(name),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);
 let c=0xffffffff;for(const b of Buffer.concat([type,data]))c=crcTable[(c^b)&255]^(c>>>8);
 crc.writeUInt32BE((c^0xffffffff)>>>0);
 return Buffer.concat([length,type,data,crc]);
}
/** Actual RGB PNG raster, not a renamed random binary; pad a small legal ancillary chunk to exactly 10 MiB. */
export function png10MiB(){
 const width=1800,height=1940,target=10*1024*1024;
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
 const raw=randomBytes(height*(width*3+1));for(let i=0;i<height;i++)raw[i*(width*3+1)]=0;
 const parts=[Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:0}))];
 const iend=chunk('IEND',Buffer.alloc(0));const remaining=target-parts.reduce((n,p)=>n+p.length,0)-iend.length-12;
 if(remaining<10)throw Error('PNG padding calculation failed');
 const text=Buffer.alloc(remaining,32);Buffer.from('Comment\0Synthetic performance image').copy(text);
 const png=Buffer.concat([...parts,chunk('tEXt',text),iend]);if(png.length!==target)throw Error('PNG size mismatch');return png;
}
export async function testFiles(dir:string){
 mkdirSync(dir,{recursive:true});
 const png=path.join(dir,'media-10MiB.png'),pdf=path.join(dir,'exam-under-1MiB.pdf');
 writeFileSync(png,png10MiB());
 const requireBe=createRequire(path.resolve('../itest_backend/package.json'));
 const {PDFDocument,StandardFonts}=requireBe('pdf-lib');
 const doc=await PDFDocument.create();const p=doc.addPage();const font=await doc.embedFont(StandardFonts.Helvetica);p.drawText('Synthetic iTEST performance fixture',{x:40,y:700,size:18,font});
 writeFileSync(pdf,Buffer.from(await doc.save()));return {png,pdf};
}
export function validatePng(p:string){
 const b=readFileSync(p);if(b.length!==10*1024*1024||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Expected actual 10 MiB PNG');return b;
}
/** Client-paced multipart at 4,000,000 bit/s; no host-wide traffic shaping. */
export async function pacedUpload(base:string,route:string,auth:string,file:Buffer,mime:string,field:string,name:string,fields:Record<string,string>={}){
 const boundary='itest-perf-'+randomBytes(12).toString('hex');
 const head=Object.entries(fields).map(([k,v])=>'--'+boundary+'\r\nContent-Disposition: form-data; name="'+k+'"\r\n\r\n'+v+'\r\n').join('')+
 '--'+boundary+'\r\nContent-Disposition: form-data; name="'+field+'"; filename="'+name+'"\r\nContent-Type: '+mime+'\r\n\r\n';
 const body=Buffer.concat([Buffer.from(head),file,Buffer.from('\r\n--'+boundary+'--\r\n')]);
 const url=new URL(base+route),transport=url.protocol==='https:'?https:http;
 const bytesPerSecond=500000,chunkSize=16384;
 const started=Date.now();let sent=0,firstByte=0,finishedSending=0;
 const req=transport.request(url,{method:'POST',headers:{Authorization:'Bearer '+auth,'Content-Type':'multipart/form-data; boundary='+boundary,'Content-Length':body.length,'X-Request-ID':'perf-upload-'+boundary}});
 const result=new Promise<{status:number;raw:string;end:number}>((resolve,reject)=>{
  req.once('error',reject);req.once('response',res=>{
   const chunks:Buffer[]=[];res.on('data',c=>chunks.push(Buffer.from(c)));res.on('error',reject);
   res.on('end',()=>resolve({status:res.statusCode??0,raw:Buffer.concat(chunks).toString('utf8'),end:Date.now()}));
  });
 });
 // Prevent unhandled rejection before the paced sender completes.
 void result.catch(()=>{});
 const timeout=setTimeout(()=>req.destroy(Error('Upload timeout')),120000);
 try{
  firstByte=Date.now();
  for(let i=0;i<body.length;i+=chunkSize){
   if(req.destroyed)break;
   const part=body.subarray(i,i+chunkSize);
   const target=firstByte+Math.ceil((i+part.length)/bytesPerSecond*1000);
   await delay(target-Date.now());
   if(req.destroyed)break;
   if(!req.write(part))await once(req,'drain');
   sent+=part.length;
  }
  if(!req.destroyed){req.end();finishedSending=Date.now();}
  const response=await result;
  let b:any;try{b=JSON.parse(response.raw);}catch{b=null;}
  const sendingMs=finishedSending-firstByte;
  const achievedMbps=sendingMs>0?sent*8/(sendingMs*1000):null;
  return {status:response.status,ok:response.status>=200&&response.status<300&&b?.success===true,start:started,end:response.end,ms:response.end-started,sendingMs,sentBytes:sent,totalBytes:body.length,achievedMbps,data:b?.data,complete:sent===body.length};
 }finally{clearTimeout(timeout);if(!req.destroyed&&!req.writableEnded)req.destroy();}
}
