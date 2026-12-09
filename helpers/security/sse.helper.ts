import { environment } from '@config/environment';

/** Inspect a connection even if a permission bug opens a stream. Never wait indefinitely. */
export async function probeSecuritySse(route: string, token: string, lifetimeMs=25000) {
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),lifetimeMs);
  const events: unknown[]=[];
  let reading: Promise<void>|undefined;
  try{
    const response=await fetch(environment.backendUrl+route,{headers:{Authorization:'Bearer '+token,Accept:'text/event-stream'},signal:controller.signal,redirect:'error'});
    const stream=response.headers.get('content-type')?.includes('text/event-stream')===true;
    let body: any=null;
    if(stream&&response.body){
      const reader=response.body.getReader(),decoder=new TextDecoder();
      reading=(async()=>{let buffer='';try{while(true){const r=await reader.read();if(r.done)break;buffer+=decoder.decode(r.value,{stream:true});buffer=buffer.replace(/\r\n/g,'\n');let i:number;while((i=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,i);buffer=buffer.slice(i+2);const data=frame.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('\n');if(data){try{events.push(JSON.parse(data));}catch{events.push('non-json SSE data');}}}}}catch(e){if(!controller.signal.aborted)throw e;}finally{reader.releaseLock();}})();
      // Attach a handler immediately to avoid an unhandled rejection before the caller closes.
      void reading.catch(()=>{});
    }else{
      const raw=await response.text();try{body=JSON.parse(raw);}catch{body=null;}
    }
    return {status:response.status,stream,body,events,close:async()=>{clearTimeout(timer);controller.abort();await reading;}};
  }catch(e){clearTimeout(timer);controller.abort();throw e;}
}
