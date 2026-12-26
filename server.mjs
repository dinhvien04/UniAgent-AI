import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {handle} from './api/agent.js';
import {REQUEST_BYTE_LIMIT} from './lib/request-guard.js';
const root=path.resolve('public');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://'+(req.headers.host||'localhost'));
  if(url.pathname==='/api/agent'){
   const chunks=[];let bytes=0;
   const tooLarge=()=>{req.resume();res.writeHead(413,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify({error:'Request too large. Try a shorter request.'}));};
   if(Number(req.headers['content-length'])>REQUEST_BYTE_LIMIT){tooLarge();return}
   for await(const c of req.iterator({destroyOnReturn:false})){bytes+=c.length;if(bytes>REQUEST_BYTE_LIMIT){tooLarge();return}chunks.push(c)}
   const body=Buffer.concat(chunks);
   const r=await handle(new Request(url,{method:req.method,headers:req.headers,...(req.method==='GET'||req.method==='HEAD'?{}:{body})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return
  }
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]){res.writeHead(404);res.end('Not found');return}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]});res.end(await readFile(file));
 } catch {if(!res.headersSent)res.writeHead(404);res.end('Not found')}
});
server.listen(Number(process.env.PORT)||3000,()=>console.log('UniAgent running on http://localhost:'+server.address().port));
