import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {KNOWLEDGE,REFERENCES,CATEGORIES} from '../public/knowledge.js';
import {EXPANSION_V5_KNOWLEDGE,EXPANSION_V5_REFERENCES} from '../public/knowledge-expansion-v5.js';
import {CANDIDATE_KNOWLEDGE} from '../public/knowledge-candidate.js';
import {EXPANSION_KNOWLEDGE} from '../public/knowledge-expansion.js';
import {academicAnalysisV5} from '../public/knowledge-ranking-v5.js';
import {createAcademicRankerV4} from '../public/knowledge-ranking-v4.js';
import {hybridAnalysisV5,lexicalAnalysisV5} from '../lib/vectors/rag-v5.js';
import {hybridRank,retrieveSemantic,lexicalRank} from '../lib/semantic.js';
import {casesV5} from './rag-holdout-v5.mjs';
import {cases} from './rag-holdout.mjs';
import {casesV2} from './rag-holdout-v2.mjs';
import {casesV3} from './rag-holdout-v3.mjs';
import {casesV4} from './rag-holdout-v4.mjs';
import {devV3} from './rag-dev-v3.mjs';
import {devV4} from './rag-dev-v4.mjs';
import fixture from './semantic-eval-fixture.js';
import {evaluateV5} from '../scripts/eval-rag-v5.mjs';
import {planIndex} from '../scripts/rebuild-index.mjs';
import shards from '../lib/vectors/index.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const ids=r=>r.rows.map(x=>x.id);

test('V5 held-out topics disjoint from V1–V4, dev fixtures and reported binary-search dev topic',()=>{
 assert.equal(hash(casesV5),'48d8145324baf7143a6efe9cda76adcc6dcd53fa0e06c96c414621ee36a0a51e');
 assert.equal(casesV5.length,87);
 const old=new Set([...cases,...casesV2,...casesV3,...casesV4,...devV3,...devV4].flatMap(c=>c.targets).concat(fixture.queries.map(([,id])=>id)));
 assert.ok(casesV5.every(c=>c.targets.every(id=>!old.has(id))));
 assert.equal(new Set(KNOWLEDGE.filter(n=>casesV5.some(c=>c.targets.includes(n.id))).map(n=>n.category)).size,CATEGORIES.length);
 for(const form of ['vi','en','vi-plain']){
  assert.equal(casesV5.filter(c=>c.form===form&&c.targets.length).length,21);
  assert.equal(casesV5.filter(c=>c.form===form&&!c.targets.length).length,8);
 }
});
test('V5 explicit and paraphrased binary search only retrieve the known topic; compound names distinct',()=>{
 for(const q of ['Tìm kiếm nhị phân','tim kiem nhi phan','binary search','thuật toán chia đôi mảng đã sắp xếp','How do you halve the search interval?'])
  assert.deepEqual(ids(academicAnalysisV5(q)),['alg-search'],q);
 assert.deepEqual(ids(academicAnalysisV5('binary search tree')),['alg-bst']);
 const multi=academicAnalysisV5('binary search; tích phân');
 assert.deepEqual(ids(multi),['alg-search','math-integral']);
 const partial=academicAnalysisV5('binary search; cách làm bánh mì');
 assert.deepEqual(ids(partial),['alg-search']);assert.equal(partial.coverage,'partial');
 for(const r of multi.rows)assert.equal(r.reference.url,REFERENCES[KNOWLEDGE.find(n=>n.id===r.id).reference].url);
});
test('cached real dev embedding reproduces irrelevant calculus source and V5 removes it (not independent acceptance)',()=>{
 const i=fixture.queries.findIndex(([,id])=>id==='alg-search'),[query]=fixture.queries[i];
 const buf=Buffer.concat(fixture.vectors.map(x=>Buffer.from(x,'base64')));
 const vector=Array.from(new Int8Array(buf.buffer,buf.byteOffset+i*1024,1024));
 assert.ok(ids(hybridRank(query,vector,{limit:8})).includes('math-parts'));
 const result=hybridAnalysisV5(query,vector);
 assert.equal(ids(result)[0],'alg-search');
 assert.ok(!ids(result).includes('math-parts'));
 assert.deepEqual(hybridAnalysisV5(query,null).rows,lexicalAnalysisV5(query).rows);
});
test('independent offline V5 gate deliberately remains failed; no runtime selection or fake dense scores',async()=>{
 const r=evaluateV5();
 assert.equal(r.acceptance,'NOT_ACCEPTED');assert.equal(r.gates[0].status,'FAIL');assert.ok(r.gates[0].regressions.includes('en:recall@8'));
 assert.equal(r.summaries.baseline.overall['recall@8'],.9206);
 assert.equal(r.summaries.v5.overall.abstention,.75);
 assert.equal(r.summaries.v5.overall['recall@8'],.9048);
 assert.equal(r.summaries.hybrid,undefined);
 const q='Giải thích tìm kiếm nhị phân';
 const fallback=await retrieveSemantic(q,{history:[],sources:[]},{kind:'read',tools:[]},'x','y',async()=>{throw Error('offline')});
 assert.deepEqual(fallback.rows,lexicalRank(q,{limit:8}));
 assert.throws(()=>evaluateV5(casesV5,new Map()),/Missing fresh vector/);
});
test('new sourced university notes only staged, real-index plan includes all 15 pending embeddings',()=>{
 assert.equal(KNOWLEDGE.length,304);
 const all=[...KNOWLEDGE,...CANDIDATE_KNOWLEDGE,...EXPANSION_KNOWLEDGE,...EXPANSION_V5_KNOWLEDGE];
 const rank=createAcademicRankerV4(EXPANSION_V5_KNOWLEDGE,EXPANSION_V5_REFERENCES);
 for(const n of EXPANSION_V5_KNOWLEDGE){
  assert.ok(!KNOWLEDGE.some(k=>k.id===n.id));assert.ok(!shards.some(s=>s.ids.includes(n.id)));
  assert.equal(rank.analyze(n.title).rows[0].id,n.id);
  assert.equal(new URL(EXPANSION_V5_REFERENCES[n.reference].url).hostname,'openstax.org');
 }
 assert.deepEqual(planIndex(all,shards).summary,{total:319,reused:304,pending:15,removed:0,requests:2});
});
test('candidate export fails closed without authorized environment; offline gate cannot claim activation',()=>{
 const env={...process.env,CF_ACCOUNT_ID:'',CF_AI_TOKEN:''};
 const cmd=(file,...args)=>spawnSync(process.execPath,[file,...args],{env,encoding:'utf8',maxBuffer:8*1024*1024});
 const result=cmd('scripts/rebuild-index.mjs','--candidate-export');
 assert.equal(result.status,1);assert.match(result.stderr,/authorized/);
 const live=cmd('scripts/eval-rag-v5.mjs','--live','--require-gates');
 assert.equal(live.status,1);assert.match(live.stderr,/authorized/);assert.equal(live.stdout,'');
 const offline=cmd('scripts/eval-rag-v5.mjs','--require-gates');
 assert.equal(offline.status,1);assert.equal(JSON.parse(offline.stdout).acceptance,'NOT_ACCEPTED');
});
