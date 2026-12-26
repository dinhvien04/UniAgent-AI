import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {cases} from './rag-holdout.mjs';
import {casesV2} from './rag-holdout-v2.mjs';
import {casesV3} from './rag-holdout-v3.mjs';
import {casesV4,HOLDOUT_VERSION_V4} from './rag-holdout-v4.mjs';
import {devV3} from './rag-dev-v3.mjs';
import {devV4} from './rag-dev-v4.mjs';
import fixture from './semantic-eval-fixture.js';
import {KNOWLEDGE,REFERENCES,CATEGORIES} from '../public/knowledge.js';
import {CANDIDATE_KNOWLEDGE,CANDIDATE_REFERENCES} from '../public/knowledge-candidate.js';
import {EXPANSION_KNOWLEDGE,EXPANSION_REFERENCES} from '../public/knowledge-expansion.js';
import {createAcademicRankerV4} from '../public/knowledge-ranking-v4.js';
import {hybridAnalysisV4,lexicalAnalysisV4} from '../lib/vectors/rag-v4.js';
import {hybridRank,legacyBodyRank,retrieveSemantic,lexicalRank} from '../lib/semantic.js';
import {referenceBodyRank} from './rag-reference-sparse.mjs';
import {evaluateRag,validateDataset} from '../scripts/eval-rag.mjs';
import {planIndex,quantize} from '../scripts/rebuild-index.mjs';
import {embeddingText,EMBEDDING_MODEL,DIMENSIONS} from '../lib/vectors/embedding.js';
import shards from '../lib/vectors/index.js';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

test('V4 is sealed, bilingual, multi-target and disjoint from every prior target and dev set',()=>{
 validateDataset(casesV4);validateDataset(devV4);
 assert.equal(digest(casesV4),'b112fd56712dc5873336375782e3147d0487891b85573207325895309df86ba0');
 assert.equal(casesV4.length,60);
 const old=[...cases,...casesV2,...casesV3,...devV3,...devV4];
 const targets=new Set([...old.flatMap(c=>c.targets),...fixture.queries.map(([,id])=>id)]);
 const queries=new Set([...old.map(c=>c.query),...fixture.queries.map(([q])=>q)].map(normalize));
 assert.ok(casesV4.every(c=>!queries.has(normalize(c.query))&&c.targets.every(id=>!targets.has(id))));
 const ids=new Set(casesV4.flatMap(c=>c.targets));
 assert.equal(new Set(KNOWLEDGE.filter(k=>ids.has(k.id)).map(k=>k.category)).size,CATEGORIES.length);
 for(const lang of ['vi','en']){
  assert.equal(casesV4.filter(c=>c.language===lang&&c.targets.length).length,20);
  assert.equal(casesV4.filter(c=>c.language===lang&&c.targets.length>1).length,6);
  assert.equal(casesV4.filter(c=>c.language===lang&&!c.targets.length).length,10);
 }
});

test('V4 developmental spelling, bilingual and multi-topic contracts retain full judged coverage',()=>{
 const report=evaluateRag(devV4),s=report.summaries.candidateLexicalV4;
 assert.equal(s.overall['recall@8'],1);assert.equal(s.byLanguage.en['recall@8'],1);
 assert.equal(s.byTargetCount.multi['complete@8'],1);assert.equal(s.overall.abstention,1);
 assert.ok(lexicalAnalysisV4('How does database indexing work?').rows.some(r=>r.id==='is-index'));
 assert.ok(lexicalAnalysisV4('How can inverse matrices solve simultaneous equations?').rows.some(r=>r.id==='lin-inverse'));
 assert.deepEqual(lexicalAnalysisV4('Compare linked lists and arrays for inserting elements').rows.slice(0,2).map(r=>r.id),['alg-list','alg-array']);
 const partial=lexicalAnalysisV4('Giải thích hồi quy tuyến tính; cách làm bánh mì kẹp');
 assert.equal(partial.coverage,'partial');assert.deepEqual(partial.parts.map(p=>p.evidence),[true,false]);
 assert.equal(partial.rows[0].id,'stat-reg');assert.ok(partial.rows.every(r=>REFERENCES[KNOWLEDGE.find(n=>n.id===r.id).reference].url===r.reference.url));
 assert.deepEqual(lexicalAnalysisV4('Show my personal notes in my account').rows,[]);
});

test('sealed V4 results record actual regression, not acceptance or fake hybrid accuracy',()=>{
 const report=evaluateRag(casesV4),baseline=report.summaries.gatedLexical,next=report.summaries.candidateLexicalV4;
 assert.equal(report.holdoutVersion,HOLDOUT_VERSION_V4);
 assert.equal(baseline.overall['recall@8'],.7625);assert.equal(next.overall['recall@8'],.725);
 assert.equal(baseline.byTargetCount.multi['complete@8'],.9167);assert.equal(next.byTargetCount.multi['complete@8'],1);
 assert.equal(next.overall.abstention,.7);assert.equal(next.byLanguage.en['recall@8'],.65);
 const gate=report.candidateGates.find(g=>g.candidate==='candidateLexicalV4');
 assert.equal(gate.status,'FAIL');assert.ok(gate.regressions.includes('en:recall@8'));
 assert.ok(!report.summaries.hybrid&&!report.summaries.candidateHybridV4);
});

test('invalid provider vector does not manufacture dense evidence; runtime fallback unchanged',async()=>{
 const q='Explain logistic regression; explain ROC curves';
 const r=hybridAnalysisV4(q,null);
 assert.equal(r.denseTop,null);assert.equal(r.strategy,'lexical');assert.deepEqual(r.rows,lexicalAnalysisV4(q).rows);
 const fallback=await retrieveSemantic(q,{history:[],sources:[]},{kind:'read',tools:[]},'x','y',async()=>{throw Error('offline')});
 assert.deepEqual(fallback.rows,lexicalRank(q,{limit:8}));
});

test('nine new sourced original notes stay outside active corpus and index, pass isolated title smoke',()=>{
 const notes=[...KNOWLEDGE,...CANDIDATE_KNOWLEDGE,...EXPANSION_KNOWLEDGE];
 const references={...REFERENCES,...CANDIDATE_REFERENCES,...EXPANSION_REFERENCES};
 const ranker=createAcademicRankerV4(notes,references);
 assert.equal(EXPANSION_KNOWLEDGE.length,9);assert.equal(notes.length,317);assert.equal(new Set(notes.map(n=>n.id)).size,317);
 assert.equal(KNOWLEDGE.length,304);
 for(const note of EXPANSION_KNOWLEDGE){
  assert.ok(!KNOWLEDGE.some(n=>n.id===note.id));assert.ok(!shards.some(s=>s.ids.includes(note.id)));
  assert.match(note.title,/\//);assert.match(note.text,/[ăâđêôơưÀ-ỹ]/u);assert.ok(note.aliases.length>=6);
  assert.equal(new URL(references[note.reference].url).hostname,'openstax.org');
  assert.equal(ranker.analyze(note.title).rows[0].id,note.id);
  assert.equal(ranker.analyze(note.title).rows[0].reference.url,references[note.reference].url);
 }
 assert.deepEqual(planIndex(notes,shards).summary,{total:317,reused:304,pending:13,removed:0,requests:2});
});

test('candidate citation registry refuses unregistered or insecure references and duplicate note IDs',()=>{
 const n=EXPANSION_KNOWLEDGE[0],valid=EXPANSION_REFERENCES[n.reference];
 for(const ref of [undefined,{...valid,url:'http://example.test'},{...valid,url:'https://name:pass@example.test'},{...valid,url:'javascript:alert(1)'}])
  assert.throws(()=>createAcademicRankerV4([n],{[n.reference]:ref}),/catalog note\/source/);
 assert.throws(()=>createAcademicRankerV4([n,n],EXPANSION_REFERENCES),/duplicate/);
});

test('incremental exact hash reuse on ID rename preserves bytes; changed input and full rebuild do not reuse',()=>{
 const n=KNOWLEDGE[0],old=shards.find(s=>s.ids.includes(n.id)),offset=old.ids.indexOf(n.id)*DIMENSIONS;
 const existing=Buffer.from(old.base64,'base64').subarray(offset,offset+DIMENSIONS);
 const renamed={...n,id:'renamed-only'};
 const plan=planIndex([renamed],shards);
 assert.equal(plan.summary.reused,1);assert.equal(plan.summary.pending,0);assert.deepEqual(plan.entries[0].vector,existing);
 assert.equal(planIndex([{...renamed,text:n.text+' changed'}],shards).summary.pending,1);
 assert.equal(planIndex([renamed],shards,{full:true}).summary.pending,1);
});

test('runtime inverted postings are numerically identical to the original BM25 scan',()=>{
 const queries=[...cases,...casesV2,...casesV3,...casesV4,...devV3,...devV4].map(c=>c.query);
 queries.push(...KNOWLEDGE.map(n=>n.title),'','qzxzyy unknown','database index index indexes','Tích phân; tích phân');
 for(const q of queries)assert.deepEqual(legacyBodyRank(q),referenceBodyRank(q),q);
});

test('full production hybrid result digest unchanged on all 46 existing genuine development vectors',()=>{
 // Existing committed development fixture, not fresh inference or a holdout score.
 const bytes=Buffer.concat(fixture.vectors.map(s=>Buffer.from(s,'base64')));
 const results=fixture.queries.map(([q],i)=>hybridRank(q,Array.from(new Int8Array(bytes.buffer,bytes.byteOffset+i*DIMENSIONS,DIMENSIONS)),{limit:8}));
 assert.equal(digest(results),'a87d31130dc7b0a56bf2466e587f2b1a5257cabbbdb51b4ecbe16c86ec024372');
});

test('V4 requires live authorization and refuses candidate activation on offline gates',()=>{
 const env={...process.env,CF_ACCOUNT_ID:'',CF_AI_TOKEN:''};
 const offline=spawnSync(process.execPath,['scripts/eval-rag.mjs','--v4','--json','--require-gates'],{env,encoding:'utf8'});
 assert.equal(offline.status,1);assert.equal(JSON.parse(offline.stdout).holdoutVersion,HOLDOUT_VERSION_V4);
 const live=spawnSync(process.execPath,['scripts/eval-rag.mjs','--v4','--live','--json'],{env,encoding:'utf8'});
 assert.equal(live.status,1);assert.equal(live.stdout,'');assert.match(live.stderr,/authorized CF_ACCOUNT_ID/);
});
