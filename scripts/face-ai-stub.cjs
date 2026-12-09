'use strict';
// Local-only fault fixture. Never returns fabricated successful recognition.
const http=require('node:http');
const port=8001;
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://127.0.0.1:'+port).pathname;
  if(req.method==='GET'&&pathname==='/health'){
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({mode:'stub-500'}));return;
  }
  if(req.method==='POST'&&pathname==='/api/embedding/compare'){
    // Discard biometric bytes without saving/logging them.
    req.resume();
    req.once('end',()=>{
      console.log('[face-stub] compare -> HTTP 500');
      res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({detail:'Controlled integration fault'}));
    });
    return;
  }
  req.resume();res.writeHead(404);res.end();
});
server.listen(port,'127.0.0.1',()=>console.log('Test AI fault stub: http://127.0.0.1:'+port));
