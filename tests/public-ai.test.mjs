import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../api/agent.js';
import {publicQuotaConfig,publicClient,reservePublicQuota,RESERVE_SCRIPT} from '../lib/public-quota.js';
import fixture from './semantic-eval-fixture.js';
import {sampleState} from '../public/core.js';
import {workspaceContext,prepareAction,applyWorkspaceAction} from '../public/workspace-agent.js';
const env={VERCEL:'1',CF_ACCOUNT_ID:'f'.repeat(32),CF_AI_TOKEN:'synthetic-server-token',UNIAGENT_ACCESS_CODE:'synthetic-managed-code',UPSTASH_REDIS_REST_URL:'https://example.upstash.io',UPSTASH_REDIS_REST_TOKEN:'synthetic-redis-token'};
const day='2026-12-26',state=sampleState(day);
let requestNumber=0;
const req=(prompt,config,extra={})=>new Request('https://uni.test/api/agent',{method:'POST',headers:{'content-type':'application/json','x-vercel-forwarded-for':'192.0.2.'+(++requestNumber),...extra},body:JSON.stringify({prompt,config,context:workspaceContext(state,prompt,{today:day,mode:'public'})})});
const noProvider=()=>assert.fail('Unexpected upstream');
const ok=()=>Response.json({result:0});
const message=content=>Response.json({choices:[{message:{content},finish_reason:'stop'}]});
const cf=async(url,opts)=>{
 assert.ok(url.startsWith('https://api.cloudflare.com/client/v4/accounts/'+env.CF_ACCOUNT_ID+'/ai/'));
 assert.equal(opts.headers.Authorization,'Bearer '+env.CF_AI_TOKEN);
 if(url.includes('/ai/run/'))return new Response(null,{status:503});
 return message('Cloudflare synthetic transport response.');
};
const metadata=async(e=env)=>(await handle(new Request('https://uni.test/api/agent'),e)).json();

test('public metadata exposes only capabilities; public does not depend on access code',async()=>{
 const m=await metadata({...env,UNIAGENT_ACCESS_CODE:undefined});
 assert.equal(m.public.available,true);assert.equal(m.managed,false);
 assert.equal(m.tools,19);assert.equal(m.knowledge.topics,304);
 for(const secret of [env.CF_ACCOUNT_ID,env.CF_AI_TOKEN,env.UPSTASH_REDIS_REST_TOKEN,env.UPSTASH_REDIS_REST_URL,env.UNIAGENT_ACCESS_CODE])assert.ok(!JSON.stringify(m).includes(secret));
 assert.equal((await metadata({...env,UPSTASH_REDIS_REST_TOKEN:undefined})).public.available,false);
 assert.equal((await metadata({...env,UNIAGENT_PUBLIC_AI:'0'})).public.reason,'disabled');
});
test('no default public traffic with missing provider or distributed quota or explicit kill switch',async()=>{
 for(const e of [{...env,CF_AI_TOKEN:undefined},{...env,UPSTASH_REDIS_REST_URL:undefined},{...env,UNIAGENT_PUBLIC_AI:'0'}]){
  const r=await handle(req('giai thich binary search'),e,noProvider,noProvider);assert.equal(r.status,503);assert.equal((await r.json()).code,'PUBLIC_UNAVAILABLE');
 }
});
test('default public chat sends server credentials, ignores supplied tokens and model selection',async()=>{
 for(const config of [undefined,{mode:'public',token:'ignored',accountId:'0'.repeat(32),model:'@cf/fake/expensive',accessCode:'ignored'}]){
  let calls=0,reservations=0;
  const r=await handle(req('giai thich binary search',config),env,async(url,opts)=>{
   calls++;if(!url.includes('/ai/run/'))assert.notEqual(JSON.parse(opts.body).model,'@cf/fake/expensive');return cf(url,opts);
  },async(url,opts)=>{reservations++;assert.equal(url,env.UPSTASH_REDIS_REST_URL+'/');assert.equal(opts.redirect,'error');const cmd=JSON.parse(opts.body);assert.equal(cmd[0],'EVAL');assert.equal(cmd[1],RESERVE_SCRIPT);assert.equal(cmd[6],1);return ok()});
  assert.equal(r.status,200);const j=await r.json();assert.equal(j.mode,'ai');assert.equal(calls,2);assert.equal(reservations,2);assert.equal(j.retrieval.strategy,'lexical-fallback');
 }
});
test('exact public GPA and task proposal must pass real transport gate, canonical results cannot be rewritten',async()=>{
 for(const prompt of ['GPA hiện tại của tôi là bao nhiêu?','tao cv Public revision ngay mai 45p uu tien cao']){
  let calls=0;const before=JSON.stringify(state);
  const r=await handle(req(prompt),env,async(url,opts)=>{calls++;const b=JSON.parse(opts.body);assert.equal(b.tools,undefined);assert.ok(b.messages[1].content.includes('verifiedResult'));return message('GPA 900, task already created!')},ok);
  const j=await r.json();assert.equal(r.status,200);assert.equal(j.inference,true);assert.equal(j.mode,'workspace');assert.equal(calls,1);assert.doesNotMatch(j.reply,/900|already created/);assert.equal(JSON.stringify(state),before);
  if(j.actions.length){const proposal=prepareAction(j.actions[0],state,day);assert.equal(state.tasks.length,4);const result=applyWorkspaceAction(proposal.action,state,proposal.signature,day);assert.equal(result.state.tasks.length,5);assert.equal(j.actions[0].title,'Public revision')}
  else assert.match(j.reply,/3\.60/);
 }
});
test('public deterministic result is NOT returned when provider fails or is incomplete',async()=>{
 for(const [status,provider] of [[429,()=>new Response(null,{status:429})],[502,()=>new Response(null,{status:503})],[502,()=>{throw Error('network')}],[502,()=>Response.json({choices:[{message:{content:''}}]})]]){
  const r=await handle(req('GPA hiện tại của tôi là bao nhiêu?'),env,provider,ok);assert.equal(r.status,status);const j=await r.json();assert.equal(j.reply,undefined);assert.equal(j.actions,undefined);
 }
});
test('public read model error never returns knowledge fallback',async()=>{
 for(const [status,provider] of [[429,()=>new Response(null,{status:429})],[502,()=>new Response(null,{status:503})],[502,()=>{throw Error('network')}]]){const r=await handle(req('Giải thích Bayes'),env,provider,ok);assert.equal(r.status,status);assert.equal((await r.json()).reply,undefined)}
});
test('quota denial, invalid response, or store timeout prevents any provider call',async()=>{
 for(const [status,store] of [[429,()=>Response.json({result:1})],[429,()=>Response.json({result:3})],[503,()=>Response.json({result:'0'})],[503,()=>new Response(null,{status:503})],[503,()=>{throw Error('offline')}]]){const r=await handle(req('hi'),env,noProvider,store);assert.equal(r.status,status);if(status===429)assert.ok(Number(r.headers.get('retry-after'))>0);assert.equal((await r.json()).reply,undefined)}
});
test('managed access code remains mandatory; no quota-store dependency on explicit managed',async()=>{
 const e={...env,UPSTASH_REDIS_REST_URL:undefined};
 const bad=await handle(req('hi',{mode:'managed',accessCode:'bad'}),e,noProvider,noProvider);assert.equal(bad.status,403);
 const good=await handle(req('hi',{mode:'managed',accessCode:env.UNIAGENT_ACCESS_CODE}),e,cf,noProvider);assert.equal(good.status,200);
});
test('cross-origin, invalid mode, or invalid body denied before Redis or Cloudflare',async()=>{
 for(const [status,request] of [[403,req('hi',undefined,{origin:'https://evil.test'})],[403,req('hi',undefined,{'sec-fetch-site':'cross-site'})],[400,req('hi',{mode:'local'})],[400,req('hi',null)],[400,req('')]])assert.equal((await handle(request,env,noProvider,noProvider)).status,status);
});
test('trusted Vercel header only, IPv6 /64 and mapped IP canonicalization, no raw client ID',()=>{
 const quota=publicQuotaConfig(env),make=(ip,other='1.2.3.4')=>new Request('https://uni.test',{headers:{'x-vercel-forwarded-for':ip,'x-forwarded-for':other}});
 const id=ip=>publicClient(make(ip),env,quota);
 assert.equal(id('2001:db8::12'),id('2001:0db8:0:0:abcd:0:0:1'));
 assert.notEqual(id('2001:db8::12'),id('2001:db8:1::12'));
 assert.equal(id('::ffff:192.0.2.1'),id('192.0.2.1'));
 assert.equal(id('192.0.2.1'),publicClient(make('192.0.2.1','9.9.9.9'),env,quota));
 assert.equal(publicClient(make('192.0.2.1'),{},quota),publicClient(make('192.0.2.2'),{},quota));assert.match(id('192.0.2.1'),/^[0-9a-f]{32}$/);
});
test('shared quota command carries atomic keys, bounded limits, and resets in UTC; no raw IP',async()=>{
 // Simulator verifies the REST command and attempted reservations; not a production Redis test.
 const quota=publicQuotaConfig({...env,UNIAGENT_PUBLIC_IP_MINUTE_CALLS:'4',UNIAGENT_PUBLIC_IP_DAILY_CALLS:'6',UNIAGENT_PUBLIC_DAILY_CALLS:'8'});
 const counts=new Map(),store=async(_,opt)=>{
  const [command,lua,n,...args]=JSON.parse(opt.body);assert.equal(command,'EVAL');assert.equal(lua,RESERVE_SCRIPT);assert.equal(n,3);
  const keys=args.slice(0,3),[units,...limits]=args.slice(3);assert.ok(keys.every(k=>!k.includes('192.0.2.')));
  assert.equal(limits.length,6);assert.ok(limits.slice(3).every(ttl=>ttl>0));
  for(let i=0;i<3;i++)if((counts.get(keys[i])||0)+units>limits[i])return Response.json({result:i+1});
  for(const k of keys)counts.set(k,(counts.get(k)||0)+units);
  return ok();
 };
 const now=Date.UTC(2026,11,26,5,0),reserve=(client,time=now)=>reservePublicQuota(quota,env.CF_ACCOUNT_ID,client,2,store,time);
 assert.deepEqual((await Promise.all([reserve('a'),reserve('a'),reserve('a')])).map(x=>x.status),[200,200,429]);
 assert.equal((await reserve('a',now+60000)).status,200);
 assert.equal((await reserve('a',now+60000)).status,429);
 assert.equal((await reserve('b')).status,200);assert.equal((await reserve('c')).status,429);
 assert.equal((await reserve('a',now+86400000)).status,200);
});
test('public multi-clause reserves mandatory chats and actual optional embedding, preserves approval and propagates real errors',async()=>{
 const prompt='Tạo task đọc sách ngày mai 30 phút; giải thích định lý Bayes';
 let reservations=0,calls=0;
 const r=await handle(req(prompt),env,async(url,opts)=>{calls++;return cf(url,opts)},async(_,opt)=>{reservations++;assert.equal(JSON.parse(opt.body)[6],1);return ok()});
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.mode,'ai');assert.equal(j.actions.length,1);assert.equal(reservations,2);assert.equal(calls,2);
 const failed=await handle(req(prompt),env,()=>new Response(null,{status:429}),ok);assert.equal(failed.status,429);assert.equal((await failed.json()).actions,undefined);
});
test('quota URL validation rejects redirects, origins other than Upstash and incomplete config',()=>{
 for(const url of ['http://example.upstash.io','https://example.upstash.io.evil.test','https://example.upstash.io/path','https://example.upstash.io?x=1','https://u:p@example.upstash.io'])assert.equal(publicQuotaConfig({...env,UPSTASH_REDIS_REST_URL:url}),null);
 assert.equal(publicQuotaConfig({...env,UPSTASH_REDIS_REST_URL:undefined,UPSTASH_REDIS_REST_TOKEN:undefined,KV_REST_API_URL:'https://example.upstash.io',KV_REST_API_TOKEN:'synthetic-test-legacy-token'}).day,24);
});
test('public AI maintains function calling scope, rejects unrequested deletion and validates proposal',async()=>{
 const r=await handle(req('Tạo task'),env,async(url,opts)=>{
  const payload=JSON.parse(opts.body);assert.deepEqual(payload.tools.map(t=>t.function.name),['create_task']);
  return Response.json({choices:[{message:{tool_calls:[
   {function:{name:'remove_task',arguments:JSON.stringify({taskId:state.tasks[0].id})}},
   {function:{name:'create_task',arguments:JSON.stringify({title:'Provider revision',courseId:'',date:day,priority:'medium',minutes:30})}}
  ]}}]});
 },ok);
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.mode,'ai');assert.deepEqual(j.actions.map(a=>a.name),['create_task']);assert.equal(state.tasks.length,4);
});

test('public assistant supports hybrid retrieval with cached genuine embedding fixture (not live)',async()=>{
 const [prompt]=fixture.queries[0],vector=Array.from(new Int8Array(Buffer.from(fixture.vectors[0],'base64').subarray(0,1024)));
 let embedded=0,answered=0;
 const r=await handle(req(prompt),env,async(url,opts)=>{
  if(url.includes('/ai/run/')){embedded++;const input=JSON.parse(opts.body).text;return Response.json({success:true,result:{data:input.map(()=>vector)}})}
  answered++;const b=JSON.parse(opts.body);assert.equal(b.tools,undefined);assert.match(b.messages[1].content,/Academic reference notes/);return message('Grounded synthetic answer [K1].');
 },ok);
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.retrieval.strategy,'hybrid');assert.equal(j.retrieval.dimensions,1024);assert.equal(j.mode,'ai');assert.equal(embedded,1);assert.equal(answered,1);assert.equal(j.actions.length,0);
});

test('public exact title-only material rename keeps comma-delimited patch in one proposal',async()=>{
 const q='Sửa tài liệu Blockchain fundamentals (sample), đổi tiêu đề thành Blockchain recap.';
 let calls=0;
 const r=await handle(req(q),env,async(url,opts)=>{
  calls++;assert.ok(url.includes('/ai/v1/chat/completions'));const b=JSON.parse(opts.body);assert.equal(b.tools,undefined);assert.deepEqual(JSON.parse(b.messages[1].content),{verifiedResult:true});assert.doesNotMatch(opts.body,/Blockchain recap/);return message('Acknowledged.');
 },ok);
 const result=await r.json();
 assert.equal(r.status,200);assert.equal(calls,1);assert.equal(result.inference,true);
 assert.deepEqual(result.actions,[{name:'edit_material',materialId:'d1',title:'Blockchain recap'}]);
 const before=JSON.stringify(state);const proposal=prepareAction(result.actions[0],state,day);
 assert.equal(JSON.stringify(state),before);
 assert.throws(()=>applyWorkspaceAction(proposal.action,state,'not-approved',day));
 const after=applyWorkspaceAction(proposal.action,state,proposal.signature,day).state;
 assert.equal(after.docs.find(d=>d.id==='d1').title,'Blockchain recap');
 assert.equal(after.docs.find(d=>d.id==='d1').text,state.docs.find(d=>d.id==='d1').text);
});
