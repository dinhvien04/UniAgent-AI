import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {KNOWLEDGE} from '../public/knowledge.js';
import {CANDIDATE_KNOWLEDGE} from '../public/knowledge-candidate.js';
import shards from '../lib/vectors/index.js';
import {EMBEDDING_MODEL,DIMENSIONS,embeddingText} from '../lib/vectors/embedding.js';
import {planIndex,rebuildIndex,quantize} from '../scripts/rebuild-index.mjs';
const note=i=>({id:'test-'+i,title:'Note '+i,category:'Testing',aliases:['test'],text:'Original test data'});
const vector=()=>[1,-.5,...Array(DIMENSIONS-2).fill(0)]; // transport fixtures only
const h=n=>createHash('sha256').update(embeddingText(n)).digest('hex');
const shard=n=>({model:EMBEDDING_MODEL,dimensions:DIMENSIONS,ids:[n.id],hashes:[h(n)],base64:quantize(vector()).toString('base64')});
const creds={account:'a'.repeat(32),token:'unit-test-not-a-real-token'};
test('real index plan reuses all 304 exact hashes; staged notes need exactly four new embeddings',()=>{
 assert.deepEqual(planIndex(KNOWLEDGE,shards).summary,{total:304,reused:304,pending:0,removed:0,requests:0});
 assert.deepEqual(planIndex([...KNOWLEDGE,...CANDIDATE_KNOWLEDGE],shards).summary,{total:308,reused:304,pending:4,removed:0,requests:1});
 assert.equal(planIndex(KNOWLEDGE,shards,{full:true}).summary.pending,304);
});
test('plan invalidates modified notes, handles removed notes, rejects corrupted data',()=>{
 const n=note(1),s=shard(n);
 assert.equal(planIndex([{...n,text:'changed'}],[s]).summary.pending,1);
 assert.equal(planIndex([note(2)],[s]).summary.removed,1);
 for(const bad of [{...s,model:'different'},{...s,dimensions:2},{...s,base64:s.base64+'!'},{...s,base64:Buffer.alloc(DIMENSIONS).toString('base64')},{...s,hashes:['invalid']}])
  assert.throws(()=>planIndex([n],[bad]),/Invalid/);
 assert.throws(()=>planIndex([n],[s,s]),/duplicate/);
 assert.throws(()=>planIndex([n,n],[s]),/duplicate/);
 assert.throws(()=>planIndex([{...n,title:undefined}],[s]),/Invalid note/);
 assert.throws(()=>quantize(Array(DIMENSIONS).fill(0)),/Invalid/);
 assert.throws(()=>quantize([Infinity,...Array(DIMENSIONS-1).fill(1)]),/Invalid/);
 assert.equal(quantize(vector()).readInt8(0),127);assert.equal(quantize(vector()).readInt8(1),-63);
});
test('unchanged index does no writes or provider calls; changed entries require credentials',async()=>{
 const n=note(1);let calls=0;
 const dir=await mkdtemp(join(tmpdir(),'rag-noop-'));
 try{
  await rebuildIndex([n],[shard(n)],{destination:dir,upstream:async()=>{calls++;}});
  assert.equal(calls,0);assert.deepEqual(await readdir(dir),[]);
  await assert.rejects(()=>rebuildIndex([note(2)],[shard(n)],{destination:dir,upstream:async()=>{calls++;}}),/authorized CF_ACCOUNT_ID/);
  assert.equal(calls,0);assert.deepEqual(await readdir(dir),[]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('bounded incremental batches preserve exact reused bytes; failed second batch keeps manifest intact',async()=>{
 const n=note(0),s=shard(n),notes=[n,...Array.from({length:9},(_,i)=>note(i+1))];
 const root=await mkdtemp(join(tmpdir(),'rag-rebuild-')),destination=join(root,'vectors');
 try{
  await mkdir(destination);await writeFile(join(destination,'index.js'),'old manifest');
  let requests=[];
  const upstream=async(url,opt)=>{
   assert.match(url,/\/ai\/run\/@cf\/baai\/bge-m3$/);
   const {text}=JSON.parse(opt.body);requests.push(text);
   if(requests.length===2)return Response.json({result:{data:[[1,2]]}});
   return Response.json({success:true,result:{data:text.map(vector)}});
  };
  await assert.rejects(()=>rebuildIndex(notes,[s],{destination,...creds,upstream}),/batch 2 failed; no index published/);
  assert.deepEqual(requests.map(a=>a.length),[8,1]);
  assert.equal(await readFile(join(destination,'index.js'),'utf8'),'old manifest');
  assert.deepEqual(await readdir(destination),['index.js']);
  requests=[];
  const result=await rebuildIndex(notes,[s],{destination,...creds,upstream:async(url,opt)=>{
   const {text}=JSON.parse(opt.body);requests.push(text);return Response.json({success:true,result:{data:text.map(vector)}});
  }});
  assert.deepEqual(result,{total:10,reused:1,pending:9,removed:0,requests:2});
  assert.deepEqual(requests.flat(),notes.slice(1).map(embeddingText));
  const file=(await readdir(destination)).find(x=>x.startsWith('shard-'));
  const raw=await readFile(join(destination,file),'utf8'),generated=JSON.parse(raw.slice('export default '.length,-2));
  assert.deepEqual(generated.hashes,notes.map(h));
  assert.equal(Buffer.from(generated.base64,'base64').subarray(0,DIMENSIONS).toString('base64'),s.base64);
  assert.match(await readFile(join(destination,'index.js'),'utf8'),new RegExp(file));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('oversized provider response and transport secrets fail without publishing',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'rag-bounded-'));
 try{
  for(const upstream of [async()=>new Response('x'.repeat(530000)),async()=>{throw Error('not safe to leak');}]){
   await assert.rejects(()=>rebuildIndex([note(1)],[],{destination:dir,...creds,upstream}),
    e=>e.message==='Embedding batch 1 failed; no index published.');
   assert.deepEqual(await readdir(dir),[]);
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
