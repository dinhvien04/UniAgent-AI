import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {cases, positives, negatives} from './rag-holdout.mjs';
import development from './semantic-eval-fixture.js';
import {KNOWLEDGE,CATEGORIES} from '../public/knowledge.js';
import {routeIntent} from '../public/workspace-agent.js';
import {shouldEmbed, EMBEDDING_MODEL, DIMENSIONS} from '../lib/semantic.js';
import {validateDataset, evaluateRag, fetchLiveVectors, summarizeRankings, formatReport} from '../scripts/eval-rag.mjs';

const fixtureHash = '10889763a3eb3a91e7072e84a833d641c9a6c231e7e23a0663a94ff6e2315743';
const testVector = () => Array.from({length:DIMENSIONS},(_,i)=>i===0?1:0); // synthetic transport test only
const normalized = s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const credentials = {account:'a'.repeat(32),token:'unit-test-placeholder-token-not-a-secret'};

test('frozen paired holdout covers every subject without tuning queries or target topics',()=>{
  validateDataset(cases);
  const oldQueries=new Set(development.queries.map(([q])=>normalized(q)));
  const oldTargets=new Set(development.queries.map(([,id])=>id).filter(Boolean));
  assert.equal(cases.length,92);
  assert.equal(positives.length,38);
  assert.equal(negatives.length,8);
  assert.equal(createHash('sha256').update(JSON.stringify(cases)).digest('hex'),fixtureHash);
  assert.equal(new Set(cases.map(c=>normalized(c.query))).size,cases.length);
  assert.ok(cases.every(c=>!oldQueries.has(normalized(c.query)) && c.targets.every(id=>!oldTargets.has(id))));
  const idToCategory=new Map(KNOWLEDGE.map(k=>[k.id,k.category]));
  assert.equal(new Set(positives.flatMap(p=>p.targets)).size,38);
  for(const {name:category} of CATEGORIES){
    const group=cases.filter(c=>c.targets.some(id=>idToCategory.get(id)===category));
    assert.equal(group.filter(c=>c.language==='vi').length,2);
    assert.equal(group.filter(c=>c.language==='en').length,2);
  }
  for(const pair of [...positives,...negatives]){
    const rows=cases.filter(c=>c.pair===pair.id);
    assert.deepEqual(rows.map(x=>x.language),['vi','en']);
    assert.deepEqual(rows[0].targets,rows[1].targets);
  }
});

test('invalid or duplicated relevance labels and prompts fail fast',()=>{
  for(const invalid of [
    {...cases[0],targets:['not-a-real-note']},
    {...cases[0],targets:[]},
    {...cases[0],targets:[cases[0].targets[0],cases[0].targets[0]]},
    {...cases[0],kind:'uncovered'},
    {...cases[0],language:'other'},
    {...cases[0],query:' '}
  ]) assert.throws(()=>validateDataset([invalid]),/Invalid holdout case/);
  assert.throws(()=>validateDataset([cases[0],cases[0]]),/Invalid holdout case/);
  assert.throws(()=>validateDataset([cases[0],{...cases[0],id:'duplicate-query'}]),/Duplicate holdout query/);
});

test('macro recall, hit, reciprocal rank and negative abstention count misses correctly',()=>{
  const row=(targets,targetRanks,ids,strategy='lexical')=>({targets,targetRanks,ids,strategy,
    missingTargets:targets.filter(id=>targetRanks[id]===null),
    firstRelevantRank:Object.values(targetRanks).filter(r=>r!==null).sort((a,b)=>a-b)[0]??null});
  const s=summarizeRankings([
    row(['a','b'],{a:1,b:null},['a']),
    row(['c'],{c:3},['x','y','c']),
    row(['d'],{d:null},[]),
    row([],{},[],'none'),
    row([],{},['x'])
  ]);
  assert.deepEqual([s['hit@1'],s['hit@3'],s['recall@3'],s['recall@8'],s['mrr@8']],[0.3333,0.6667,0.5,0.5,0.4444]);
  assert.equal(s.missedQueries,2);
  assert.equal(s.abstention,0.5);
  assert.equal(s.falsePositives,1);
  assert.equal(summarizeRankings([row([],{},[])] )['recall@8'],null);
  assert.equal(summarizeRankings([row(['a'],{a:1},['a'])]).abstention,null);
});

test('offline report is deterministic, separates actual gate, and never claims hybrid scores',()=>{
  const report=evaluateRag();
  assert.deepEqual(report,evaluateRag());
  assert.deepEqual(Object.keys(report.summaries),['lexical','gatedLegacyLexical','gatedLexical','experimentalLexical']);
  assert.equal(report.datasetSha256,fixtureHash);
  assert.match(report.indexSha256,/^[a-f0-9]{64}$/);
  assert.equal(report.summaries.lexical.overall.positives,76);
  assert.equal(report.summaries.lexical.overall.negatives,16);
  assert.equal(Object.keys(report.summaries.lexical.byCategory).length,19);
  assert.equal(report.rows.length,92);
  assert.equal(report.rows.filter(x=>x.language==='vi').length,46);
  for(const row of report.rows){
    assert.equal(row.enabled,shouldEmbed(row.query,routeIntent(row.query,[])));
    assert.ok(row.rankings.lexical.ids.length<=8);
    assert.deepEqual(row.rankings.gatedLegacyLexical.ids,row.enabled?row.rankings.lexical.ids:[]);
  }
  assert.match(formatReport(report),/Hybrid: NOT MEASURED/);
  assert.match(formatReport(report),/not generated-answer accuracy/);
});

test('live batch orchestration accepts only valid fresh vectors, uses gate and bounded batches (mocked transport)',async()=>{
  const enabled=cases.filter(c=>shouldEmbed(c.query,routeIntent(c.query,[]))).slice(0,9);
  const skipped=cases.find(c=>!shouldEmbed(c.query,routeIntent(c.query,[])));
  const dataset=[...enabled,skipped];
  const batches=[];
  const result=await fetchLiveVectors(dataset,{...credentials,upstream:async(url,opt)=>{
    assert.match(url,new RegExp('/ai/run/'+EMBEDDING_MODEL+'$'));
    const {text}=JSON.parse(opt.body); batches.push(text);
    return Response.json({success:true,result:{data:text.map(testVector)}});
  }});
  assert.equal(result.embedded,9); assert.equal(result.requests,2);
  assert.deepEqual(batches.map(b=>b.length),[8,1]);
  assert.deepEqual(batches.flat(),enabled.map(c=>c.query));
  assert.equal(result.vectors.has(skipped.id),false);
  const report=evaluateRag(dataset,result.vectors);
  assert.equal(report.rows.at(-1).rankings.hybrid.strategy,'none');
  assert.deepEqual(report.rows.at(-1).rankings.hybrid.ids,[]);
  // These artificial vectors exercise wiring only, not retrieval quality.
  assert.ok(report.summaries.hybrid);
  assert.throws(()=>evaluateRag(dataset,new Map()),/Missing or invalid fresh vector/);
});

test('live missing credentials, bad provider payload and transport errors fail without partial scores or secrets',async()=>{
  const dataset=[cases[0]];let calls=0;
  await assert.rejects(()=>fetchLiveVectors(dataset,{account:'',token:'',upstream:async()=>{calls++;}}),/authorized CF_ACCOUNT_ID/);
  assert.equal(calls,0);
  await assert.rejects(()=>fetchLiveVectors(dataset,{...credentials,upstream:async()=>Response.json({result:{data:[[1,2]]}})}),/No hybrid score produced/);
  await assert.rejects(()=>fetchLiveVectors(dataset,{...credentials,upstream:async()=>{throw Error('sensitive placeholder');}}),
    e=>e.message.includes('No hybrid score produced')&&!e.message.includes('sensitive placeholder'));
});

test('CLI supports JSON offline, rejects unknown flags and safely fails live without credentials',()=>{
  const cli=fileURLToPath(new URL('../scripts/eval-rag.mjs',import.meta.url));
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',env:{...process.env,CF_ACCOUNT_ID:'',CF_AI_TOKEN:''}});
  const offline=run('--json');
  assert.equal(offline.status,0,offline.stderr);
  const report=JSON.parse(offline.stdout);
  assert.match(report.embeddingSource,/not run/);
  assert.ok(!report.summaries.hybrid);
  const invalid=run('--unknown');
  assert.equal(invalid.status,1);
  assert.match(invalid.stderr,/Usage/);
  const live=run('--live','--json');
  assert.equal(live.status,1);
  assert.equal(live.stdout,'');
  assert.match(live.stderr,/authorized CF_ACCOUNT_ID/);
});
