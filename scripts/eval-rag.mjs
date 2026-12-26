// AI-001: reproducible held-out academic retrieval, not chat-answer scoring.
// Default is offline, with no account, workspace, or model traffic.
// --live embeds only this public, frozen question set via the existing provider.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {KNOWLEDGE, KNOWLEDGE_VERSION, searchKnowledge} from '../public/knowledge.js';
import {routeIntent} from '../public/workspace-agent.js';
import {EMBEDDING_MODEL, indexMetadata, embedText, hybridRank, experimentalHybridRank, experimentalLexicalRank, candidateLexicalRank, candidateHybridRank, lexicalRank, semanticQuery, shouldEmbed, vectorNorm} from '../lib/semantic.js';
import shards from '../lib/vectors/index.js';
import {cases, HOLDOUT_VERSION} from '../tests/rag-holdout.mjs';
import {casesV2,HOLDOUT_VERSION_V2} from '../tests/rag-holdout-v2.mjs';
import {casesV3,HOLDOUT_VERSION_V3} from '../tests/rag-holdout-v3.mjs';
import {devV3} from '../tests/rag-dev-v3.mjs';
import {casesV4,HOLDOUT_VERSION_V4} from '../tests/rag-holdout-v4.mjs';
import {devV4} from '../tests/rag-dev-v4.mjs';
import {lexicalAnalysisV4,hybridAnalysisV4} from '../lib/vectors/rag-v4.js';

const docs = new Map(KNOWLEDGE.map(note => [note.id, note]));
const ks = [1, 3, 8];
const maxK = ks.at(-1);
const round = n => Math.round(n * 10000) / 10000;
const divide = (n, d) => d ? round(n / d) : null;
const digest = s => createHash('sha256').update(s).digest('hex');

export function validateDataset(dataset) {
  if (!Array.isArray(dataset) || !dataset.length) throw Error('Empty holdout');
  const seen = new Set(), queries = new Set();
  for (const c of dataset) {
    if (!c || typeof c.id !== 'string' || !c.id || seen.has(c.id) ||
        typeof c.pair !== 'string' || !c.pair ||
        !['vi', 'en'].includes(c.language) ||
        !['academic','everyday','workspace','uncovered'].includes(c.kind) ||
        typeof c.query !== 'string' || !c.query.trim() || c.query.length > 2500 ||
        !Array.isArray(c.targets) || new Set(c.targets).size !== c.targets.length ||
        c.targets.some(id => !docs.has(id)) || (c.kind === 'academic') !== Boolean(c.targets.length)) {
      throw Error('Invalid holdout case');
    }
    const normalized = c.query.normalize('NFC').trim().toLowerCase();
    if (queries.has(normalized)) throw Error('Duplicate holdout query');
    seen.add(c.id); queries.add(normalized);
  }
}

function gating(c) {
  // Match the production retrieval decision using an empty conversation and no private excerpts.
  const route = routeIntent(c.query, []);
  return {route: route.kind, enabled: shouldEmbed(c.query, route)};
}

// The network operation is explicit and bounded. Do not silently fall back or
// substitute cached development-set embeddings if any live batch fails.
export async function fetchLiveVectors(dataset, {account, token, upstream = fetch}) {
  validateDataset(dataset);
  if (!/^[a-f0-9]{32}$/i.test(account || '') || typeof token !== 'string' || token.length < 15 || token.length > 512)
    throw Error('Live evaluation requires authorized CF_ACCOUNT_ID and CF_AI_TOKEN in the environment.');
  const enabled = dataset.filter(c => gating(c).enabled);
  const vectors = new Map();
  for (let offset = 0; offset < enabled.length; offset += 8) {
    const batch = enabled.slice(offset, offset + 8);
    let found;
    try {
      found = await embedText(batch.map(c => semanticQuery(c.query, [])), account, token, upstream, 20000);
    } catch {
      // An upstream exception may contain an account URL; never serialize it.
      throw Error('Live embedding batch ' + (Math.floor(offset / 8) + 1) +
        ' failed (provider, quota, timeout or invalid response). No hybrid score produced.');
    }
    found.forEach((v, i) => vectors.set(batch[i].id, v));
  }
  return {vectors, requests: Math.ceil(enabled.length / 8), embedded: enabled.length};
}

function result(c, ranked, strategy) {
  const ids = ranked.map(row => row.id);
  if (ids.length > maxK || new Set(ids).size !== ids.length || ids.some(id => !docs.has(id)))
    throw Error('Invalid ranked note IDs');
  const targetRanks = Object.fromEntries(c.targets.map(id => [id, ids.includes(id) ? ids.indexOf(id) + 1 : null]));
  const ranks = Object.values(targetRanks).filter(r => r !== null);
  return {strategy, ids, targetRanks, firstRelevantRank: ranks.length ? Math.min(...ranks) : null,
    missingTargets: c.targets.filter(id => targetRanks[id] === null)};
}

// Compute macro recall (all judged relevant IDs) and hit rate (any relevant ID)
// at the same cutoffs. A null metric means that group has no applicable cases.
export function summarizeRankings(rows) {
  const positive = rows.filter(r => r.targets.length);
  const negative = rows.filter(r => !r.targets.length);
  const n = positive.length;
  const metrics = {};
  for (const k of ks) {
    metrics['hit@'+k] = divide(positive.filter(r => r.firstRelevantRank !== null && r.firstRelevantRank <= k).length, n);
    metrics['recall@'+k] = divide(positive.reduce((sum, r) => sum +
      Object.values(r.targetRanks).filter(rank => rank !== null && rank <= k).length / r.targets.length, 0), n);
    metrics['complete@'+k] = divide(positive.filter(r => Object.values(r.targetRanks).every(rank => rank !== null && rank <= k)).length,n);
  }
  metrics['mrr@8'] = divide(positive.reduce((sum, r) => sum + (r.firstRelevantRank ? 1/r.firstRelevantRank : 0), 0), n);
  const falsePositives = negative.filter(r => r.ids.length > 0);
  const strategies = {};
  for (const row of rows) strategies[row.strategy] = (strategies[row.strategy] || 0) + 1;
  return {positives:n, negatives:negative.length, ...metrics,
    abstention:divide(negative.length - falsePositives.length, negative.length),
    falsePositives:falsePositives.length,
    missedQueries:positive.filter(r => r.missingTargets.length > 0).length,
    strategies};
}

function summarizePairs(rows) {
  const pairs = new Map();
  for (const row of rows.filter(r => r.targets.length)) {
    if (!pairs.has(row.pair)) pairs.set(row.pair, {});
    pairs.get(row.pair)[row.language] = row.firstRelevantRank !== null;
  }
  const outcomes = {both:0, viOnly:0, enOnly:0, neither:0};
  for (const pair of pairs.values()) {
    if (pair.vi === undefined || pair.en === undefined) continue;
    outcomes[pair.vi ? pair.en ? 'both' : 'viOnly' : pair.en ? 'enOnly' : 'neither']++;
  }
  return outcomes;
}

export function evaluateRag(dataset = cases, vectors = null) {
  const v4=dataset===casesV4||dataset===devV4;
  const v3=dataset===casesV3||dataset===devV3||v4;
  validateDataset(dataset);
  if (vectors !== null && !(vectors instanceof Map)) throw Error('Expected fresh query vectors');
  const modes = ['lexical', 'gatedLegacyLexical', 'gatedLexical', 'experimentalLexical', ...(v3?['candidateLexicalV3']:[]),...(v4?['candidateLexicalV4']:[]), ...(vectors ? ['hybrid','experimentalHybrid',...(v3?['candidateHybridV3']:[]),...(v4?['candidateHybridV4']:[])] : [])];
  const rows = dataset.map(c => {
    const {route, enabled} = gating(c);
    const lexical = searchKnowledge(c.query, {limit:maxK,history:[]});
    const rankings = {
      lexical: result(c, lexical, 'lexical'),
      gatedLegacyLexical: result(c, enabled ? lexical : [], enabled ? 'lexical' : 'none'),
      gatedLexical: result(c, enabled ? lexicalRank(c.query,{limit:maxK}) : [], enabled ? 'lexical' : 'none'),
      experimentalLexical: result(c,enabled?experimentalLexicalRank(c.query,{limit:maxK}):[],enabled?'experimental-lexical':'none')
    };
    if(v3)rankings.candidateLexicalV3=result(c,enabled?candidateLexicalRank(c.query,{limit:maxK}):[],enabled?'candidate-lexical-v3':'none');
    if(v4){
      const next=enabled?lexicalAnalysisV4(c.query,{limit:maxK}):{rows:[],coverage:'none',parts:[]};
      rankings.candidateLexicalV4={...result(c,next.rows,enabled?'candidate-lexical-v4':'none'),coverage:next.coverage,parts:next.parts};
    }
    if (vectors) {
      if (enabled && !vectorNorm(vectors.get(c.id))) throw Error('Missing or invalid fresh vector for ' + c.id);
      const ranked = enabled ? hybridRank(c.query, vectors.get(c.id), {limit:maxK,history:[]}) : {rows:[],strategy:'none',denseTop:null};
      rankings.hybrid = {...result(c, ranked.rows, ranked.strategy), denseTop:ranked.denseTop === null ? null : round(ranked.denseTop)};
      const candidate=enabled?experimentalHybridRank(c.query,vectors.get(c.id),{limit:maxK}):{rows:[],strategy:'none',denseTop:null};
      rankings.experimentalHybrid={...result(c,candidate.rows,candidate.strategy),denseTop:candidate.denseTop===null?null:round(candidate.denseTop)};
      if(v3){
        const next=enabled?candidateHybridRank(c.query,vectors.get(c.id),{limit:maxK}):{rows:[],strategy:'none',denseTop:null};
        rankings.candidateHybridV3={...result(c,next.rows,next.strategy),denseTop:next.denseTop===null?null:round(next.denseTop)};
      }
      if(v4){
        const next=enabled?hybridAnalysisV4(c.query,vectors.get(c.id),{limit:maxK}):{rows:[],strategy:'none',denseTop:null,coverage:'none',parts:[]};
        rankings.candidateHybridV4={...result(c,next.rows,next.strategy),denseTop:next.denseTop===null?null:round(next.denseTop),coverage:next.coverage,parts:next.parts};
      }
    }
    return {...c, category:c.targets.length ? docs.get(c.targets[0]).category : null, categories:[...new Set(c.targets.map(id=>docs.get(id).category))], route, enabled, rankings};
  });
  const summaries = {};
  for (const mode of modes) {
    const flat = rows.map(({rankings, ...c}) => ({...c, ...rankings[mode]}));
    const byLanguage = Object.fromEntries(['vi','en'].map(lang => [lang, summarizeRankings(flat.filter(r => r.language === lang))]));
    const byCategory = Object.fromEntries([...new Set(flat.flatMap(r => r.categories))].map(category =>
      [category, summarizeRankings(flat.filter(r => r.categories.includes(category)))]));
    const byNegativeKind = Object.fromEntries([...new Set(flat.filter(r => !r.targets.length).map(r => r.kind))].map(kind =>
      [kind, summarizeRankings(flat.filter(r => r.kind === kind))]));
    const byTargetCount={single:summarizeRankings(flat.filter(r=>r.targets.length===1)),multi:summarizeRankings(flat.filter(r=>r.targets.length>1))};
    summaries[mode] = {overall:summarizeRankings(flat), byLanguage, byCategory, byNegativeKind, byTargetCount, pairedHitsAt8:summarizePairs(flat)};
  }
  const compare=(baseline,candidate)=>{
    const a=summaries[baseline].overall,b=summaries[candidate].overall;
    const metrics=['hit@1','recall@3','recall@8','abstention'];
    const regressions=metrics.filter(k=>a[k]!==null&&b[k]!==null&&b[k]<a[k]);
    return {baseline,candidate,status:regressions.length?'FAIL':'PASS',regressions};
  };
  const candidateGates=[compare('gatedLexical','experimentalLexical'),...(vectors?[compare('hybrid','experimentalHybrid')]:[])];
  // Check language-specific regressions and negative buckets too: an aggregate
  // improvement must not hide damage to one language or query class.
  if(v3){
    const strict=(baseline,candidate)=>{
      const a=summaries[baseline],b=summaries[candidate], regressions=[];
      const check=(prefix,x,y,metrics)=>{
        for(const k of metrics)if(x[k]!==null&&y[k]!==null&&y[k]<x[k])regressions.push(prefix+k);
      };
      const metrics=['hit@1','recall@3','recall@8','mrr@8','abstention',...(candidate.endsWith('V4')?['complete@8']:[])];
      check('overall:',a.overall,b.overall,metrics);
      for(const lang of ['vi','en'])check(lang+':',a.byLanguage[lang],b.byLanguage[lang],metrics);
      for(const kind of Object.keys(a.byNegativeKind))check(kind+':',a.byNegativeKind[kind],b.byNegativeKind[kind],['abstention']);
      if(candidate.endsWith('V4'))for(const group of ['single','multi'])check(group+':',a.byTargetCount[group],b.byTargetCount[group],['hit@1','recall@3','recall@8','complete@8']);
      return {baseline,candidate,status:regressions.length?'FAIL':'PASS',regressions};
    };
    candidateGates.push(strict('gatedLexical','candidateLexicalV3'));
    if(vectors)candidateGates.push(strict('hybrid','candidateHybridV3'));
    if(v4){candidateGates.push(strict('gatedLexical','candidateLexicalV4'));if(vectors)candidateGates.push(strict('hybrid','candidateHybridV4'));}
  }
  return {candidateGates,holdoutVersion:dataset===casesV4?HOLDOUT_VERSION_V4:dataset===devV4?'development-v4':dataset===casesV3?HOLDOUT_VERSION_V3:dataset===devV3?'development-v3':dataset===casesV2?HOLDOUT_VERSION_V2:HOLDOUT_VERSION, datasetSha256:digest(JSON.stringify(dataset)), corpusVersion:KNOWLEDGE_VERSION,
    corpusSha256:digest(JSON.stringify(KNOWLEDGE)), indexSha256:digest(JSON.stringify(shards)), index:indexMetadata, cutoffs:ks, summaries, rows};
}

const pct = x => x === null ? '—' : (x*100).toFixed(1)+'%';
export function formatReport(report) {
  const modes = Object.keys(report.summaries);
  const lines = ['# UniAgent academic retrieval holdout', '',
    '- Dataset: '+report.holdoutVersion+' ('+report.rows.length+' prompts; SHA-256 '+report.datasetSha256+')',
    '- Corpus: '+report.corpusVersion+' ('+report.index.indexed+' indexed notes; SHA-256 '+report.corpusSha256+')',
    '- Index SHA-256: '+report.indexSha256,
    '- Fresh query embeddings: '+(report.embeddingSource || 'not run'),
    '- Scoring: retrieval of hand-judged target notes, not generated-answer accuracy.', '',
    '| Method | Language | N (+/−) | Hit@1 | Recall@3 | Recall@8 | All targets@8 | MRR@8 | Negative abstention |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|'];
  for (const mode of modes) {
    const summary = report.summaries[mode];
    for (const [lang,s] of Object.entries({all:summary.overall,...summary.byLanguage})) {
      lines.push('| '+[mode,lang,s.positives+'/'+s.negatives,pct(s['hit@1']),pct(s['recall@3']),pct(s['recall@8']),pct(s['complete@8']),s['mrr@8']??'—',pct(s.abstention)].join(' | ')+' |');
    }
  }
  for (const mode of modes) {
    const s = report.summaries[mode];
    lines.push('', '## '+mode, '',
      'Paired top-8 hits (both / VI only / EN only / neither): '+Object.values(s.pairedHitsAt8).join(' / ')+'.',
      'Strategies: '+JSON.stringify(s.overall.strategies)+'.', '',
      '| Subject | N | Recall@3 | Recall@8 |', '|---|---:|---:|---:|');
    for (const [cat, m] of Object.entries(s.byCategory)) lines.push('| '+[cat,m.positives,pct(m['recall@3']),pct(m['recall@8'])].join(' | ')+' |');
    if(s.byTargetCount.multi.positives)lines.push('', 'Multi-topic queries: '+s.byTargetCount.multi.positives+'; Recall@8 '+pct(s.byTargetCount.multi['recall@8'])+'; all targets@8 '+pct(s.byTargetCount.multi['complete@8'])+'.');
    lines.push('', '| Negative group | N | Nonempty results | Abstention |','|---|---:|---:|---:|');
    for (const [kind,m] of Object.entries(s.byNegativeKind)) lines.push('| '+[kind,m.negatives,m.falsePositives,pct(m.abstention)].join(' | ')+' |');
    lines.push('', '### Misses and negative retrievals', '',
      '| Case | Retrieval strategy | Missing target IDs | Returned top 8 IDs |', '|---|---|---|---|');
    for (const row of report.rows) {
      const r = row.rankings[mode];
      if (r.missingTargets.length || (!row.targets.length && r.ids.length)) {
        lines.push('| '+[row.id,r.strategy,r.missingTargets.join(', ')||'No relevant note expected',r.ids.join(', ')||'—'].join(' | ')+' |');
      }
    }
  }
  lines.push('', '## Candidate non-regression gates', '', ...report.candidateGates.map(g=>'- '+g.candidate+': '+g.status+(g.regressions.length?' ('+g.regressions.join(', ')+')':'')));
  if (!modes.includes('hybrid')) lines.push('', 'Hybrid: NOT MEASURED. Use --live with authorized Workers AI credentials; no substitute vectors used.');
  lines.push('', 'Limitations: manually authored paired scenarios; no independent human judgements or answer-generation checks. Results are not a population estimate.', '');
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const flags = process.argv.slice(2);
    if (flags.some(x => !['--live','--json','--v2','--v3','--dev-v3','--v4','--dev-v4','--require-gates'].includes(x)) || new Set(flags).size !== flags.length || flags.filter(x=>['--v2','--v3','--dev-v3','--v4','--dev-v4'].includes(x)).length>1 || (flags.includes('--dev-v3')||flags.includes('--dev-v4'))&&flags.includes('--require-gates'))
      throw Error('Usage: npm run eval:rag -- [--live] [--json] [--v2|--v3|--dev-v3|--v4|--dev-v4] [--require-gates]');
    const live = flags.includes('--live'),dataset=flags.includes('--v4')?casesV4:flags.includes('--dev-v4')?devV4:flags.includes('--v3')?casesV3:flags.includes('--dev-v3')?devV3:flags.includes('--v2')?casesV2:cases;
    const fresh = live ? await fetchLiveVectors(dataset, {account:process.env.CF_ACCOUNT_ID,token:process.env.CF_AI_TOKEN}) : null;
    const report = evaluateRag(dataset, fresh?.vectors ?? null);
    report.embeddingSource = live ? 'Live '+EMBEDDING_MODEL+' ('+fresh.embedded+' prompts in '+fresh.requests+' bounded requests)' : 'not run (offline lexical evaluation)';
    console.log(flags.includes('--json') ? JSON.stringify(report,null,2) : formatReport(report));
    if(flags.includes('--require-gates')&&(!live||report.candidateGates.filter(g=>dataset===casesV4?g.candidate.endsWith('V4'):dataset===casesV3?g.candidate.endsWith('V3'):true).some(g=>g.status!=='PASS')))process.exitCode=1;
  } catch (e) {
    console.error('RAG evaluation failed: '+e.message);
    process.exitCode = 1;
  }
}
