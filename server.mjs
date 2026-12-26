import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {handle} from './api/agent.js';
const root=path.resolve('public');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://'+(req.headers.host||'localhost'));
  if(url.pathname==='/api/agent'){let body='';for await(const c of req){body+=c;if(body.length>105000){res.writeHead(413);res.end();return}}const r=await handle(new Request(url,{method:req.method,headers:req.headers,...(req.method==='GET'||req.method==='HEAD'?{}:{body})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return}
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]){res.writeHead(404);res.end('Not found');return}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]});res.end(await readFile(file));
 } catch {if(!res.headersSent)res.writeHead(404);res.end('Not found')}
});
server.listen(Number(process.env.PORT)||3000,()=>console.log('UniAgent running on http://localhost:'+server.address().port));
