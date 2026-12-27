import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {KNOWLEDGE,REFERENCES} from '../public/knowledge.js';
import {casesV6} from './rag-holdout-v6.mjs';
import {cases} from './rag-holdout.mjs';
import {casesV2} from './rag-holdout-v2.mjs';
import {casesV3} from './rag-holdout-v3.mjs';
import {casesV4} from './rag-holdout-v4.mjs';
import {casesV5} from './rag-holdout-v5.mjs';
import {devV3} from './rag-dev-v3.mjs';
import {devV4} from './rag-dev-v4.mjs';
import fixture from './semantic-eval-fixture.js';
import {hybridRank,lexicalRank,retrieveSemantic} from '../lib/semantic.js';
import {hybridAnalysisV5} from '../lib/vectors/rag-v5.js';
import {hybridAnalysisV6,lexicalAnalysisV6} from '../lib/vectors/rag-v6.js';
import {evaluateV6} from '../scripts/eval-rag-v6.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const ids=r=>r.rows.map(x=>x.id);
test('V6 holdout frozen, topic-disjoint from all previous labels and development vectors',()=>{
 const prior=new Set([...cases,...casesV2,...casesV3,...casesV4,...casesV5,...devV3,...devV4].flatMap(x=>x.targets).concat(fixture.queries.map(x=>x[1])));
 assert.equal(hash(casesV6),'c33db0fff127998ee01e3a6b144cfcc779257d9e18c7c0e803c550df67b2f81c');
 assert.equal(casesV6.length,96);assert.ok(casesV6.every(c=>c.targets.every(id=>!prior.has(id))));
 assert.equal(new Set(KNOWLEDGE.filter(n=>casesV6.some(c=>c.targets.includes(n.id))).map(n=>n.category)).size,18);
 for(const form of ['vi','en','vi-plain']){assert.equal(casesV6.filter(c=>c.form===form&&c.targets.length).length,23);assert.equal(casesV6.filter(c=>c.form===form&&!c.targets.length).length,9);}
});
test('compound/ambiguous anchors, English paraphrases and accent-free Vietnamese improve without inventing notes',()=>{
 for(const q of ['binary search','tim kiem nhi phan','tìm kiếm nhị phân','How do you halve the search interval?'])assert.deepEqual(ids(lexicalAnalysisV6(q)),['alg-search'],q);
 assert.deepEqual(ids(lexicalAnalysisV6('binary search tree')),['alg-bst']);
 assert.ok(ids(lexicalAnalysisV6('binary search and binary search tree')).includes('alg-search'));
 assert.ok(ids(lexicalAnalysisV6('Which clustering method repeatedly assigns observations to their nearest centroid and recomputes centroids?')).includes('ml-kmeans'));
 const partial=lexicalAnalysisV6('binary search; cách làm bánh mì');
 assert.equal(partial.coverage,'partial');assert.equal(partial.rows[0].id,'alg-search');
 for(const r of partial.rows)assert.equal(r.reference.url,REFERENCES[KNOWLEDGE.find(n=>n.id===r.id).reference].url);
});
test('topic followup resolves trusted user anchor, not assistant text or unrelated commands',()=>{
 const history=[{role:'user',text:'Explain binary search'},{role:'assistant',text:'Integral is unrelated.'}];
 assert.deepEqual(ids(lexicalAnalysisV6('Give me an example',{history})),['alg-search']);
 assert.deepEqual(ids(lexicalAnalysisV6('cho vi du',{history})),['alg-search']);
 assert.equal(ids(lexicalAnalysisV6('Explain partial derivatives',{history}))[0],'math-partial');
 assert.deepEqual(ids(lexicalAnalysisV6('Give me an example',{history:[{role:'user',text:'Create task to study binary search'},{role:'assistant',text:'Binary search'}]})),[]);
 assert.deepEqual(ids(lexicalAnalysisV6('Give me an example')),[]);
});
test('genuine cached development replay recovers recall while removing binary-search unrelated sources',()=>{
 const bytes=Buffer.concat(fixture.vectors.map(s=>Buffer.from(s,'base64')));
 const score=rank=>{
  let hit1=0,hit8=0,abstention=0,mrr=0;
  for(const [i,[q,id]] of fixture.queries.entries()){
   const v=Array.from(new Int8Array(bytes.buffer,bytes.byteOffset+i*1024,1024)),rows=ids(rank(q,v,{limit:8}));
   const j=rows.indexOf(id);if(id){hit1+=j===0;hit8+=j>=0;mrr+=j<0?0:1/(j+1);}else abstention+=!rows.length;
   if(id==='alg-search'&&rank===hybridAnalysisV6)assert.deepEqual(rows,['alg-search']);
  }return {hit1,hit8,abstention,mrr};
 };
 assert.deepEqual([score(hybridRank).hit8,score(hybridAnalysisV5).hit8,score(hybridAnalysisV6).hit8],[35,15,35]);
 assert.equal(score(hybridAnalysisV6).hit1,19);assert.equal(score(hybridAnalysisV6).abstention,6);
});
test('sealed offline gate passes but fresh live gate is required; runtime remains unchanged',async()=>{
 const r=evaluateV6();assert.equal(r.gates[0].status,'PASS');assert.equal(r.acceptance,'NOT_ACCEPTED');assert.equal(r.summaries.hybrid,undefined);
 assert.equal(r.summaries.baseline.overall['recall@8'],.8333);assert.equal(r.summaries.v6.overall['recall@8'],.942);
 assert.equal(r.summaries.v6.overall['hit@1'],.8551);assert.equal(r.summaries.v6.overall.abstention,.7778);
 const q='Tìm kiếm nhị phân';
 const fallback=await retrieveSemantic(q,{history:[],sources:[]},{kind:'read',tools:[]},'x','y',async()=>{throw Error('offline')});
 assert.deepEqual(fallback.rows,lexicalRank(q,{limit:8}));
 assert.throws(()=>evaluateV6(casesV6,new Map()),/Missing fresh vector/);
 assert.deepEqual(hybridAnalysisV6(q,null).rows,lexicalAnalysisV6(q).rows);
});
test('explicit CLI gate fails closed offline and when authorized live credentials absent',()=>{
 const env={...process.env,CF_ACCOUNT_ID:'',CF_AI_TOKEN:''};
 for(const [args,live] of [[['--require-gates'],false],[['--live','--require-gates'],true]]){
  const r=spawnSync(process.execPath,['scripts/eval-rag-v6.mjs',...args],{env,encoding:'utf8',maxBuffer:8*1024*1024});
  assert.equal(r.status,1);
  if(live){assert.match(r.stderr,/authorized/);assert.equal(r.stdout,'');}else assert.equal(JSON.parse(r.stdout).acceptance,'NOT_ACCEPTED');
 }
});
