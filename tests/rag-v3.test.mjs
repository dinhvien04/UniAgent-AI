import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cases} from './rag-holdout.mjs';
import {casesV2} from './rag-holdout-v2.mjs';
import {casesV3,HOLDOUT_VERSION_V3} from './rag-holdout-v3.mjs';
import {devV3} from './rag-dev-v3.mjs';
import oldDev from './semantic-eval-fixture.js';
import {KNOWLEDGE,CATEGORIES} from '../public/knowledge.js';
import {candidateLexicalRank,candidateHybridRank,hybridRank,lexicalRank,retrieveSemantic} from '../lib/semantic.js';
import {routeIntent} from '../public/workspace-agent.js';
import {evaluateRag,validateDataset} from '../scripts/eval-rag.mjs';
import {CANDIDATE_KNOWLEDGE,CANDIDATE_REFERENCES} from '../public/knowledge-candidate.js';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
test('V3 sealed before scoring: balanced, topic-disjoint from both previous holdouts and all dev sets',()=>{
 validateDataset(casesV3);validateDataset(devV3);
 assert.equal(digest(casesV3),'73843bd56bb7146ee102e8b8f25bccc13a27e849e15249880fd7897ee8dc9fa0');
 assert.equal(casesV3.length,56);
 const previous=[...cases,...casesV2,...devV3];
 const oldTargets=new Set([...previous.flatMap(c=>c.targets),...oldDev.queries.map(q=>q[1])]);
 const oldQueries=new Set([...previous.map(c=>c.query),...oldDev.queries.map(q=>q[0])].map(normalize));
 assert.ok(casesV3.every(c=>!oldQueries.has(normalize(c.query))&&c.targets.every(t=>!oldTargets.has(t))));
 assert.equal(new Set(casesV3.map(c=>normalize(c.query))).size,56);
 const map=new Map(KNOWLEDGE.map(n=>[n.id,n.category]));
 for(const category of CATEGORIES){
  const matching=casesV3.filter(c=>c.targets.some(t=>map.get(t)===category.name));
  assert.deepEqual(matching.map(c=>c.language),['vi','en']);
 }
 for(const lang of ['vi','en'])for(const kind of ['everyday','workspace','uncovered'])
  assert.equal(casesV3.filter(c=>c.kind===kind&&c.language===lang).length,3);
});
test('candidate dev regression: positive recall retained and explicit irrelevant cases abstain',()=>{
 const r=evaluateRag(devV3),next=r.summaries.candidateLexicalV3.overall;
 assert.equal(next.positives,16);assert.equal(next.negatives,12);
 assert.equal(next['recall@8'],1);assert.equal(next.abstention,1);
 assert.ok(candidateLexicalRank('How does a database index speed up lookups?').some(r=>r.id==='is-index'));
 // Known failure of the frozen candidate: English plural morphology. Do not tune after holdout.
 assert.ok(!candidateLexicalRank('Explain how database indexes work').some(r=>r.id==='is-index'));
 assert.deepEqual(candidateLexicalRank('Show my personal notes in my account'),[]);
});
test('offline V3 logs actual failure rather than passing aggregate or inventing hybrid data',()=>{
 const r=evaluateRag(casesV3);
 assert.equal(r.holdoutVersion,HOLDOUT_VERSION_V3);
 assert.equal(r.summaries.candidateLexicalV3.overall.falsePositives,1);
 assert.equal(r.summaries.candidateLexicalV3.overall.positives,38);
 assert.equal(r.summaries.candidateLexicalV3.byLanguage.en['recall@8'],0);
 assert.equal(r.candidateGates.find(g=>g.candidate==='candidateLexicalV3').status,'FAIL');
 assert.ok(r.candidateGates.find(g=>g.candidate==='candidateLexicalV3').regressions.includes('en:recall@8'));
 assert.equal(r.summaries.candidateHybridV3,undefined);
});
test('candidate dense fallback cannot be silently activated by runtime',async()=>{
 const q='Where can I book a bus ticket for tonight?';
 const vector=Array(1024).fill(0);vector[0]=1; // wiring test only
 assert.deepEqual(candidateHybridRank(q,vector).rows,[]);
 const prompt='Explain how database indexes work';
 assert.deepEqual(candidateHybridRank(prompt,[]).rows,candidateLexicalRank(prompt,{limit:8}).slice(0,6));
 const runtime=await retrieveSemantic(q,{history:[],sources:[]},routeIntent(q),'x','y',async()=>Response.json({result:{data:[vector]}}));
 assert.deepEqual(runtime.rows,hybridRank(q,vector,{limit:8}).rows);
 // Provider failure still returns existing lexical behavior, not the candidate.
 const fallback=await retrieveSemantic(prompt,{history:[],sources:[]},routeIntent(prompt),'x','y',async()=>{throw Error('test');});
 assert.deepEqual(fallback.rows,lexicalRank(prompt,{limit:8}));
});
test('candidate notes are sourced, unique, bilingual and excluded from active corpus',()=>{
 const active=new Set(KNOWLEDGE.map(k=>k.id));
 assert.equal(CANDIDATE_KNOWLEDGE.length,4);
 assert.equal(new Set(CANDIDATE_KNOWLEDGE.map(k=>k.id)).size,4);
 for(const k of CANDIDATE_KNOWLEDGE){
  assert.ok(!active.has(k.id));assert.ok(k.aliases.length>=4);
  assert.match(k.text,/[ăâđêôơưÀ-ỹ]/u);assert.match(k.title,/\//);
  assert.match(CANDIDATE_REFERENCES[k.reference].url,/^https:\/\//);
 }
});
