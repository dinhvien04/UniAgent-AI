import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../api/agent.js';
import {sampleState} from '../public/core.js';
import {workspaceContext} from '../public/workspace-agent.js';

test('probability guidance requires consistent joint and conditional denominators, integer invented counts and preserves supplied data',async()=>{
 const prompt='Giải thích xác suất có điều kiện bằng một ví dụ.';
 const req=new Request('https://uniagent.test/api/agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt,context:workspaceContext(sampleState('2026-12-26'),prompt,{today:'2026-12-26'}),config:{mode:'managed',accessCode:'test-only-code'}})});
 let calls=0;
 const res=await handle(req,{CF_ACCOUNT_ID:'f'.repeat(32),CF_AI_TOKEN:'synthetic-test-token-only',UNIAGENT_ACCESS_CODE:'test-only-code'},async (url,options)=>{
  if(url.includes('/ai/run/'))return new Response('',{status:503});
  calls++;const payload=JSON.parse(options.body);
  assert.match(payload.messages[0].content,/P\(B\|A\) must divide by count\(A\)/);
  assert.match(payload.messages[0].content,/count\(A and B\)\/count\(B\)/);
  assert.match(payload.messages[0].content,/integer counts throughout/);
  assert.match(payload.messages[0].content,/preserve user-provided figures/);
  assert.match(payload.messages[0].content,/5% false-positive rate means 95% specificity/);
  assert.equal(payload.tools,undefined);
  assert.equal(payload.messages.at(-1).content,prompt);
  return Response.json({choices:[{message:{content:'Xác suất có điều kiện là tỷ số giữa giao và biến cố điều kiện.'}}]});
 });
 assert.equal(res.status,200);assert.equal(calls,1);assert.deepEqual((await res.json()).actions,[]);
});
