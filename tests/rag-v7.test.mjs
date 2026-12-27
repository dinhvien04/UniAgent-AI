import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {devV7} from './rag-dev-v7.mjs';
import {casesV6} from './rag-holdout-v6.mjs';
import {planV7,interleaveV7} from '../public/knowledge-ranking-v7.js';
import {hybridAnalysisV7,lexicalAnalysisV7,rankIndependentClausesV7} from '../lib/vectors/rag-v7.js';
import {hybridRank} from '../lib/semantic.js';
import {hybridAnalysisV6} from '../lib/vectors/rag-v6.js';
import {evaluateV7,embeddingPlanV7} from '../scripts/eval-rag-v7.mjs';
import fixture from './semantic-eval-fixture.js';
const ids=r=>r.rows.map(x=>x.id);
test('V7 compound variants and multi-topic reservations in all query forms',()=>{
 for(const q of ['Compare binary search and binary search tree','Phân biệt tìm kiếm nhị phân và cây tìm kiếm nhị phân','phan biet tim kiem nhi phan va cay tim kiem nhi phan']){
  assert.deepEqual(ids(lexicalAnalysisV7(q)).slice(0,2),['alg-search','alg-bst']);
  assert.equal(planV7(q).length,2);
 }
 assert.deepEqual(ids(lexicalAnalysisV7('cây tìm kiếm nhị phân')),['alg-bst']);
 assert.deepEqual(planV7('binary search tree').map(p=>p.query),['binary search tree']);
 assert.equal(planV7('a; b; c; d').length,1);
 const q='Trie prefix lookup; CPU scheduling; TCP protocol';
 assert.deepEqual(ids(lexicalAnalysisV7(q,{limit:3})),['alg-trie','os-scheduler','net-tcp']);
 assert.equal(lexicalAnalysisV7(q,{limit:2}).coverage,'partial');
 assert.deepEqual(interleaveV7([[{id:'a'},{id:'c'}],[{id:'a'},{id:'b'}]],3).map(x=>x.id),['a','b','c']);
});
test('V7 partial evidence, explicit topic switch, unresolved and unrelated queries',()=>{
 const p=lexicalAnalysisV7('binary search; how to bake bread');
 assert.equal(p.coverage,'partial');assert.equal(p.parts[1].evidence,false);assert.deepEqual(ids(p),['alg-search']);
 const h=[{role:'user',text:'Explain binary search'},{role:'assistant',text:'Integral is unrelated'}];
 assert.deepEqual(ids(lexicalAnalysisV7('Give an example',{history:h})),['alg-search']);
 assert.equal(ids(lexicalAnalysisV7('Explain logistic regression',{history:h}))[0],'ml-logistic');
 assert.deepEqual(ids(lexicalAnalysisV7('Give an example')),[]);
 assert.deepEqual(ids(lexicalAnalysisV7('Find a restaurant nearby tonight')),[]);
});
test('existing genuine BGE-M3 development vectors replay, not fresh inference',()=>{
 const bytes=Buffer.concat(fixture.vectors.map(s=>Buffer.from(s,'base64')));
 const replay=rank=>{
  let hit1=0,hit8=0,abstained=0,mrr=0,precision=0;
  for(const [i,[q,id]] of fixture.queries.entries()){
   const v=Array.from(new Int8Array(bytes.buffer,bytes.byteOffset+i*1024,1024)),rows=ids(rank(q,v,{limit:8})),j=rows.indexOf(id);
   if(id){hit1+=j===0;hit8+=j>=0;mrr+=j>=0?1/(j+1):0;precision+=j>=0?1/rows.length:0;}else abstained+=!rows.length;
   if(id==='alg-search'&&rank===hybridAnalysisV7)assert.deepEqual(rows,['alg-search']);
  }
  return {hit1,hit8,abstained,mrr,precision};
 };
 const b=replay(hybridRank),v6=replay(hybridAnalysisV6),v7=replay(hybridAnalysisV7);
 assert.equal(v7.hit8,35);assert.deepEqual(v7,v6);assert.ok(v7.precision>b.precision);
});
test('V7 multi-vector wiring rejects incomplete vectors and plan preserves distinct embeddings',()=>{
 const c=devV7.find(c=>c.id==='dev7-5-en'),jobs=embeddingPlanV7([c]);
 assert.equal(jobs.size,4);
 assert.equal([...jobs.keys()].filter(s=>s.includes(';')).length,1);
 // Genuine old vector used only to verify validation, not as clause evidence.
 const bytes=Buffer.from(fixture.vectors[0],'base64'),v=Array.from(new Int8Array(bytes.buffer,bytes.byteOffset,1024));
 assert.throws(()=>hybridAnalysisV7(c.query,v,{clauseVectors:[v]}),/Missing independent clause vector/);
 assert.throws(()=>evaluateV7([c],new Map([[c.id,v]])),/Missing independent clause vector/);
});
test('independent clause interleaving executes with two exact cached query vectors',()=>{
 const bytes=Buffer.concat(fixture.vectors.map(s=>Buffer.from(s,'base64')));
 const indices=[13,29],query=indices.map(i=>fixture.queries[i][0]).join('; ');
 const plan=planV7(query),vectors=indices.map(i=>Array.from(new Int8Array(bytes.buffer,bytes.byteOffset+i*1024,1024)));
 assert.equal(plan.length,2);
 plan.forEach((p,i)=>assert.equal(p.embeddingQuery,fixture.queries[indices[i]][0]));
 const result=rankIndependentClausesV7(plan,vectors,{limit:8});
 assert.ok(ids(result).includes('alg-search'));assert.ok(ids(result).includes('net-dns'));
 assert.ok(result.parts.every(p=>p.evidence));
});
test('dev evaluation reports precision denominators, source integrity and sealed historical hash',()=>{
 const r=evaluateV7();
 assert.equal(r.dataset,'development-v7');assert.equal(r.rows.length,57);assert.equal(r.acceptance,'NOT_ACCEPTED');
 assert.equal(r.summaries.v7.overall['recall@8'],1);
 assert.equal(r.summaries.v7.multi['complete@8'],1);
 assert.equal(r.summaries.v7.overall.sourceIntegrity,1);
 assert.ok(r.summaries.v7.overall['precision@8']<r.summaries.v7.overall['judgedReturnedPrecision@8']);
 assert.equal(createHash('sha256').update(JSON.stringify(casesV6)).digest('hex'),'c33db0fff127998ee01e3a6b144cfcc779257d9e18c7c0e803c550df67b2f81c');
 const status=spawnSync(process.execPath,['scripts/eval-rag-v7.mjs','--live','--require-gates'],{env:{...process.env,CF_ACCOUNT_ID:'',CF_AI_TOKEN:''},encoding:'utf8'});
 assert.equal(status.status,1);assert.match(status.stderr,/authorized/);assert.equal(status.stdout,'');
});
