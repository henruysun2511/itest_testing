export type StreamEvent={type:string;at:number;data:any;serverAt:number|null};
export type Stream={id:string;openedAt:number;closedAt:number|null;error:string|null;events:StreamEvent[];abort:()=>void;done:Promise<void>};
/** Actual authenticated HTTP stream. No reconnect: a dropped connection must be reported. */
export async function openStream(base:string,route:string,token:string,id:string):Promise<Stream>{
 const controller=new AbortController();
 const started=Date.now();
 const timer=setTimeout(()=>controller.abort(),60000);
 const response=await fetch(base+route,{headers:{Authorization:'Bearer '+token,Accept:'text/event-stream'},signal:controller.signal,redirect:'manual'}).finally(()=>clearTimeout(timer));
 if(response.status!==200||!response.headers.get('content-type')?.includes('text/event-stream')||!response.body){controller.abort();throw Error('SSE open failed '+id+' HTTP '+response.status);}
 const stream:Stream={id,openedAt:Date.now(),closedAt:null,error:null,events:[],abort:()=>controller.abort(),done:Promise.resolve()};
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
 function emit(frame:string){
  const lines=frame.split(/\r?\n/);
  const raw=lines.filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
  if(!raw)return;
  try{const p=JSON.parse(raw);const type=p.type||lines.find(l=>l.startsWith('event:'))?.slice(6).trim();
   if(typeof type!=='string')throw Error('Event type absent');
   const serverAt=Date.parse(p.timestamp);stream.events.push({type,at:Date.now(),data:p.data,serverAt:Number.isFinite(serverAt)?serverAt:null});
  }catch{stream.error='Unparseable event frame';}
 }
 stream.done=(async()=>{
  try{
   for(;;){const r=await reader.read();if(r.done)break;buffer+=decoder.decode(r.value,{stream:true});
    for(;;){const m=/\r?\n\r?\n/.exec(buffer);if(!m)break;emit(buffer.slice(0,m.index));buffer=buffer.slice(m.index+m[0].length);}
   }
   if(buffer.trim())emit(buffer);
  }catch(e){if(!controller.signal.aborted)stream.error=e instanceof Error?e.message:'Stream error';}
  finally{stream.closedAt=Date.now();reader.releaseLock();}
 })();
 return stream;
}
export function eventStudent(e:StreamEvent){
 return e.data?.studentId??e.data?.updatedAttempts?.[0]?.studentId??null;
}
