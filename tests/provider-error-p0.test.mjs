import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyProviderError,retrySeconds} from '../lib/provider-error.js';
import {handle} from '../api/agent.js';
import {sampleState} from '../public/core.js';
import {workspaceContext} from '../public/workspace-agent.js';
import {translate} from '../public/i18n.js';

const now=Date.UTC(2026,11,27,12,30);
const errorResponse=(data,retry)=>Response.json(data,{status:429,headers:retry===undefined?{}:{'Retry-After':retry}});
const env={VERCEL:'1',CF_ACCOUNT_ID:'a'.repeat(32),CF_AI_TOKEN:'synthetic-provider-token',UNIAGENT_ACCESS_CODE:'synthetic-code',UNIAGENT_QUOTA_WORKER_URL:'https://quota.example.workers.dev/reserve',UNIAGENT_QUOTA_WORKER_TOKEN:'c'.repeat(64)};
const today='2026-12-27',state=sampleState(today);
let seq=0;
const request=(prompt,config)=>new Request('https://uni.test/api/agent',{method:'POST',headers:{'content-type':'application/json','x-vercel-forwarded-for':'198.51.100.'+(++seq)},body:JSON.stringify({prompt,config,context:workspaceContext(state,prompt,{today,mode:'public'})})});
const response=content=>Response.json({choices:[{message:{content},finish_reason:'stop'}]});
const isEmbedding=url=>url.includes('/ai/run/');
const okay=()=>Response.json({result:0});
const never=()=>assert.fail('unreserved provider request');
const units=options=>JSON.parse(options.body).units;

test('Cloudflare REST and OpenAI-compatible daily denial use documented code, not message guessing',async()=>{
 for(const data of [{errors:[{code:3036,message:'sensitive raw provider payload'}]},{error:{code:'3036',message:'not for clients'}}]){
  const f=await classifyProviderError(errorResponse(data,'60'),now);
  assert.equal(f.status,429);assert.equal(f.body.code,'AI_PROVIDER_DAILY_LIMIT');assert.equal(f.body.providerCode,3036);
  assert.equal(f.retryAfter,41400);assert.doesNotMatch(JSON.stringify(f),/sensitive|not for clients/);
 }
});
test('Cloudflare capacity denial preserves upstream delay; no daily quota claim',async()=>{
 for(const data of [{errors:[{code:3040}]},{error:{code:'3040'}}]){
  const f=await classifyProviderError(errorResponse(data,'17'),now);
  assert.equal(f.body.code,'AI_PROVIDER_CAPACITY');assert.equal(f.body.providerCode,3040);assert.equal(f.retryAfter,17);
 }
});
test('HTTP 429 of unknown origin stays unknown; malformed, oversized and hostile bodies never escape',async()=>{
 for(const r of [errorResponse({error:{code:99999,message:'3036 secret-token'}}),new Response('3036 private text',{status:429}),new Response('x'.repeat(17000),{status:429}),errorResponse({code:'<script>'},'bad')]){
  const f=await classifyProviderError(r,now);assert.equal(f.body.code,'AI_PROVIDER_LIMIT_UNKNOWN');assert.equal(f.body.providerCode,undefined);assert.equal(f.retryAfter,60);
  assert.doesNotMatch(JSON.stringify(f),/secret-token|private text|99999|<script>/);
 }
});
test('Retry-After accepts bounded delta seconds and IMF-fixdate without forwarding arbitrary text',()=>{
 assert.equal(retrySeconds('15',now),15);
 assert.equal(retrySeconds(new Date(now+42000).toUTCString(),now),42);
 assert.equal(retrySeconds('99999999',now),86400);
 assert.equal(retrySeconds('0',now),1);
 for(const invalid of ['-1','1.5','javascript:','2027-01-01',null])assert.equal(retrySeconds(invalid,now),null);
});
test('mandatory exact public chat reserves only one unit and still requires actual provider completion',async()=>{
 const reservations=[],calls=[];
 const r=await handle(request('GPA hiện tại của tôi là bao nhiêu?'),env,async(url,opt)=>{calls.push(url);assert.equal(JSON.parse(opt.body).temperature,0);return response('ACK')},async(_,opt)=>{reservations.push(units(opt));return okay()});
 assert.equal(r.status,200);assert.deepEqual(reservations,[1]);assert.equal(calls.length,1);
 const j=await r.json();assert.equal(j.inference,true);assert.match(j.reply,/3\.60/);
});
test('all-exact multiple proposals reserve only one mandatory acknowledgement and preserve explicit approval',async()=>{
 const reservations=[],calls=[];
 const r=await handle(request('Tạo task Đọc sách ngày mai 30 phút; tạo task Ôn bài ngày mai 20 phút'),env,async(url)=>{calls.push(url);return response('ACK')},async(_,opt)=>{reservations.push(units(opt));return okay()});
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.inference,true);assert.equal(j.actions.length,2);
 assert.deepEqual(reservations,[1]);assert.equal(calls.length,1);assert.equal(state.tasks.length,4);
});
test('low remaining budget reserves chat first and labels retrieval degradation; no unreserved provider call',async()=>{
 const reservations=[],calls=[];
 const r=await handle(request('Giải thích binary search'),env,async(url)=>{calls.push(url);assert.ok(!isEmbedding(url));return response('Real transport fixture')},async(_,opt)=>{reservations.push(units(opt));return Response.json({result:reservations.length===1?0:2})});
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.mode,'ai');assert.equal(j.retrieval.strategy,'lexical-fallback');
 assert.deepEqual(reservations,[1,1]);assert.equal(calls.length,1);
});
test('optional reservation service failure never sends unreserved embeddings, prepaid chat remains real',async()=>{
 let stores=0,calls=0;
 const r=await handle(request('Giải thích binary search'),env,async(url)=>{calls++;assert.ok(!isEmbedding(url));return response('Valid actual-chat fixture')},async()=>++stores===1?okay():new Response(null,{status:503}));
 assert.equal(r.status,200);assert.equal(calls,1);assert.equal(stores,2);assert.equal((await r.json()).retrieval.strategy,'lexical-fallback');
});
test('atomic mandatory reservation denial is distinctly minute, personal day, global day; no transport',async()=>{
 for(const [result,expected] of [[1,'PUBLIC_MINUTE_LIMIT'],[2,'PUBLIC_DAILY_LIMIT'],[3,'PUBLIC_GLOBAL_LIMIT']]){
  const r=await handle(request('GPA hiện tại của tôi là bao nhiêu?'),env,never,()=>Response.json({result}));
  assert.equal(r.status,429);assert.equal((await r.json()).code,expected);assert.ok(Number(r.headers.get('Retry-After'))>0);
 }
});
test('real provider failure prevents exact output and surfaces safe original reason',async()=>{
 const r=await handle(request('GPA hiện tại của tôi là bao nhiêu?'),env,()=>errorResponse({errors:[{code:3040,message:'sensitive'}]},'19'),okay);
 assert.equal(r.status,429);assert.equal(r.headers.get('retry-after'),'19');const j=await r.json();assert.equal(j.providerCode,3040);assert.equal(j.code,'AI_PROVIDER_CAPACITY');assert.equal(j.reply,undefined);assert.equal(j.actions,undefined);assert.doesNotMatch(JSON.stringify(j),/sensitive/);
});
test('confirmed account daily quota from embedding stops further paid chat attempts',async()=>{
 let calls=0;
 const r=await handle(request('Giải thích binary search'),env,async(url)=>{calls++;assert.ok(isEmbedding(url));return errorResponse({errors:[{code:3036}]})},okay);
 assert.equal(r.status,429);assert.equal(calls,1);const j=await r.json();assert.equal(j.code,'AI_PROVIDER_DAILY_LIMIT');assert.equal(j.providerCode,3036);assert.equal(j.reply,undefined);
});
test('embedding capacity failure still allows real chat if reserved and available',async()=>{
 let calls=0;
 const r=await handle(request('Giải thích binary search'),env,async(url)=>{calls++;return isEmbedding(url)?errorResponse({error:{code:3040}}):response('Connected response fixture')},okay);
 assert.equal(r.status,200);assert.equal(calls,2);const j=await r.json();assert.equal(j.mode,'ai');assert.equal(j.retrieval.strategy,'lexical-fallback');
});
test('multi-action failure retains provider reason and exposes no partial proposals',async()=>{
 const reservations=[];
 const r=await handle(request('Tạo task Đọc sách ngày mai 30 phút; giải thích định lý Bayes'),env,async(url)=>isEmbedding(url)?new Response(null,{status:503}):errorResponse({error:{code:3040}},'23'),async(_,opt)=>{reservations.push(units(opt));return okay()});
 assert.equal(r.status,429);assert.equal(r.headers.get('Retry-After'),'23');const j=await r.json();assert.equal(j.code,'AI_PROVIDER_CAPACITY');assert.equal(j.actions,undefined);assert.deepEqual(reservations,[1,1]);
});
test('two unresolved operations reserve their mandatory chat slots together before any call',async()=>{
 let reservations=0,calls=0;
 const r=await handle(request('Create task; add course'),env,never,async(_,opt)=>{reservations++;assert.equal(units(opt),2);return Response.json({result:2})});
 assert.equal(r.status,429);assert.equal(reservations,1);assert.equal((await r.json()).code,'PUBLIC_DAILY_LIMIT');
});
test('new failure messages have distinct Vietnamese translations without claimed daily quota on capacity/unknown',async()=>{
 const cases=await Promise.all([
  classifyProviderError(errorResponse({errors:[{code:3036}]}),now),
  classifyProviderError(errorResponse({errors:[{code:3040}]}),now),
  classifyProviderError(new Response(null,{status:429}),now)
 ]);
 const translated=cases.map(f=>translate('vi',f.body.error));
 assert.match(translated[0],/hết hạn mức AI trong ngày/);
 assert.match(translated[1],/thiếu năng lực/);
 assert.match(translated[2],/Chưa xác định/);
 assert.notEqual(translated[0],translated[1]);
});
test('explicit OpenAI-compatible request-rate code is distinct from daily allocation',async()=>{
 const f=await classifyProviderError(errorResponse({error:{code:'rate_limit_exceeded',message:'private'}},'12'),now);
 assert.equal(f.body.code,'AI_PROVIDER_RATE_LIMIT');assert.equal(f.retryAfter,12);assert.equal(f.body.providerCode,undefined);
});
test('two unresolved simple actions reserve two chats, not six, and do not re-ACK',async()=>{
 const reservations=[],calls=[];
 const r=await handle(request('Create task; add course'),env,async(url,opt)=>{
  calls.push(url);assert.ok(!isEmbedding(url));const p=JSON.parse(opt.body);
  const name=p.tools[0].function.name;
  const args=name==='create_task'?{title:'Study',date:today,courseId:'',priority:'medium',minutes:20}:{courseName:'AI testing',credits:3,grade:null};
  return Response.json({choices:[{message:{tool_calls:[{function:{name,arguments:args}}]},finish_reason:'tool_calls'}]});
 },async(_,opt)=>{reservations.push(units(opt));return okay()});
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.inference,true);assert.equal(j.actions.length,2);assert.deepEqual(reservations,[2]);assert.equal(calls.length,2);
});
test('GET exposes nonsecret accounting revision with existing caps intact',async()=>{
 const r=await handle(new Request('https://uni.test/api/agent'),env,never,never);
 const j=await r.json();assert.equal(j.public.quotaAccounting,'mandatory-chat-v2');assert.equal(j.public.dailyCallBudget,24);assert.equal(j.public.minuteCallBudget,8);
 assert.doesNotMatch(JSON.stringify(j),/synthetic-provider-token|synthetic-code/);
});

test('structured Cloudflare edge 1015 identifies rate limit, not daily neurons; respects header and body delay',async()=>{
 const f=await classifyProviderError(errorResponse({cloudflare_error:true,status:429,error_code:1015,retry_after:30,detail:'private',ray_id:'secret-ray'},'45'),now);
 assert.equal(f.body.code,'AI_PROVIDER_RATE_LIMIT');assert.equal(f.body.providerCode,1015);assert.equal(f.retryAfter,45);
 assert.doesNotMatch(JSON.stringify(f),/private|secret-ray/);
 const bodyOnly=await classifyProviderError(errorResponse({cloudflare_error:true,status:429,error_code:1015,retry_after:30}),now);
 assert.equal(bodyOnly.retryAfter,30);
 const ambiguous=await classifyProviderError(errorResponse({error_code:1015,retry_after:30}),now);
 assert.equal(ambiguous.body.code,'AI_PROVIDER_LIMIT_UNKNOWN');
});
test('documented exhausted REST rate window is evidence; unknown or malformed headers are not',async()=>{
 const withHeader=(header,body={},retry='8')=>Response.json(body,{status:429,headers:{Ratelimit:header,'Retry-After':retry}});
 const f=await classifyProviderError(withHeader('"burst";r=2;t=5, "default";r=0;t=42'),now);
 assert.equal(f.body.code,'AI_PROVIDER_RATE_LIMIT');assert.equal(f.retryAfter,42);assert.doesNotMatch(JSON.stringify(f),/burst|default/);
 for(const header of ['"default";r=1;t=42','r=0;t=60','"invalid";r=0;t=-1','x'.repeat(1025)]){
  const invalid=await classifyProviderError(withHeader(header),now);
  assert.equal(invalid.body.code,'AI_PROVIDER_LIMIT_UNKNOWN');assert.equal(invalid.retryAfter,8);
 }
 const daily=await classifyProviderError(withHeader('"default";r=0;t=22',{errors:[{code:3036}]}),now);
 assert.equal(daily.body.code,'AI_PROVIDER_DAILY_LIMIT');
});
test('real public chat propagates JSON Accept, then short-circuits repeated provider 429 before quota',async()=>{
 let calls=0,stores=0;
 const provider=async(url,opt)=>{calls++;assert.ok(!isEmbedding(url));assert.equal(new Headers(opt.headers).get('Accept'),'application/json');return errorResponse({cloudflare_error:true,status:429,error_code:1015,retry_after:30})};
 const quota=async()=>{stores++;return okay()};
 for(const prompt of ['Tạo công việc Demo revision ngày mai 30 phút ưu tiên cao','GPA hiện tại của tôi là bao nhiêu?','Giải thích binary search']){
  const r=await handle(request(prompt),env,provider,quota);
  assert.equal(r.status,429);const delay=Number(r.headers.get('Retry-After'));assert.ok(delay>0&&delay<=30);
  const out=await r.json();assert.equal(out.code,'AI_PROVIDER_RATE_LIMIT');assert.equal(out.providerCode,1015);assert.equal(out.actions,undefined);
 }
 assert.equal(calls,1);assert.equal(stores,1);
});
test('temporary embedding backoff skips optional quota only; subsequent real chat still runs',async()=>{
 const calls=[],reservations=[];
 const provider=async(url,opt)=>{
  assert.equal(new Headers(opt.headers).get('Accept'),'application/json');
  calls.push(isEmbedding(url)?'embedding':'chat');
  return isEmbedding(url)?errorResponse({errors:[{code:3040}]},'45'):response('Actual chat fixture');
 };
 const quota=async(_,opt)=>{reservations.push(units(opt));return okay()};
 for(const prompt of ['Giải thích binary search','Giải thích linear search']){
  const r=await handle(request(prompt),env,provider,quota);
  assert.equal(r.status,200);const out=await r.json();assert.equal(out.mode,'ai');assert.equal(out.retrieval.strategy,'lexical-fallback');
 }
 assert.deepEqual(calls,['embedding','chat','chat']);assert.deepEqual(reservations,[1,1,1]);
});
test('confirmed daily embedding denial blocks next public turn across models before quota',async()=>{
 let calls=0,stores=0;
 const provider=async(url)=>{calls++;assert.ok(isEmbedding(url));return errorResponse({error:{code:3036}})};
 const quota=async()=>{stores++;return okay()};
 const first=await handle(request('Giải thích binary search'),env,provider,quota);
 assert.equal(first.status,429);
 const next=await handle(request('Tạo công việc Demo revision ngày mai 30 phút ưu tiên cao'),{...env,CF_AI_MODEL:'@cf/meta/other-test-model'},provider,quota);
 assert.equal(next.status,429);assert.equal((await next.json()).code,'AI_PROVIDER_DAILY_LIMIT');
 assert.equal(calls,1);assert.equal(stores,2);
});
test('exact public task ACK has no user prompt or proposal details; actual proposal remains authoritative',async()=>{
 const prompt='Tạo công việc Demo revision ngày mai 30 phút ưu tiên cao';
 let calls=0;
 const r=await handle(request(prompt),env,async(url,opt)=>{
  calls++;assert.ok(!isEmbedding(url));const b=JSON.parse(opt.body);
  assert.deepEqual(JSON.parse(b.messages[1].content),{verifiedResult:true});
  assert.equal(b.tools,undefined);assert.doesNotMatch(opt.body,/Demo revision|ngày mai/);
  return response('ACK');
 },okay);
 assert.equal(r.status,200);const out=await r.json();assert.equal(out.inference,true);assert.equal(calls,1);
 assert.equal(out.actions.length,1);assert.equal(out.actions[0].title,'Demo revision');assert.equal(out.actions[0].minutes,30);assert.equal(out.actions[0].priority,'high');
});
