// Candidate benchmark: offline default; optional fresh public BGE-M3 via existing
// bounded evaluation transport. No workspace, no API config, no synthetic vectors.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {casesV5,HOLDOUT_VERSION_V5} from '../tests/rag-holdout-v5.mjs';
import {validateDataset,fetchLiveVectors,summarizeRankings} from './eval-rag.mjs';
import {lexicalRank,hybridRank,shouldEmbed,vectorNorm,indexMetadata} from '../lib/semantic.js';
import {lexicalAnalysisV5,hybridAnalysisV5} from '../lib/vectors/rag-v5.js';
import {lexicalAnalysisV4} from '../lib/vectors/rag-v4.js';
import {routeIntent} from '../public/workspace-agent.js';
import {KNOWLEDGE} from '../public/knowledge.js';
import shards from '../lib/vectors/index.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const summarize=rows=>({...summarizeRankings(rows),
 // Only annotated targets count here, so this is judged precision, not a
 // complete relevance assessment of other potentially useful material.
 judgedPrecisionAt8:Math.round(10000*rows.filter(r=>r.targets.length).reduce((n,r)=>n+(r.ids.length?r.targets.filter(id=>r.ids.includes(id)).length/r.ids.length:0),0)/Math.max(1,rows.filter(r=>r.targets.length).length))/10000});
export function evaluateV5(dataset=casesV5,vectors=null){
 validateDataset(dataset);
 if(vectors!==null&&!(vectors instanceof Map))throw Error('Fresh vectors required');
 const modes=['baseline','v4','v5',...(vectors?['hybrid','hybridV5']:[])];
 const rows=dataset.map(c=>{
  const enabled=shouldEmbed(c.query,routeIntent(c.query,[]));
  if(vectors&&enabled&&!vectorNorm(vectors.get(c.id)))throw Error('Missing fresh vector');
  const r=enabled?{baseline:lexicalRank(c.query,{limit:8}),v4:lexicalAnalysisV4(c.query).rows,v5:lexicalAnalysisV5(c.query).rows,
   ...(vectors?{hybrid:hybridRank(c.query,vectors.get(c.id),{limit:8}).rows,hybridV5:hybridAnalysisV5(c.query,vectors.get(c.id)).rows}:{})}:{};
  const rankings=Object.fromEntries(modes.map(mode=>{
   const ids=(r[mode]||[]).map(x=>x.id);
   if(ids.length>8||new Set(ids).size!==ids.length||ids.some(id=>!KNOWLEDGE.some(n=>n.id===id)))throw Error('Invalid rank result');
   const targetRanks=Object.fromEntries(c.targets.map(id=>[id,ids.includes(id)?ids.indexOf(id)+1:null]));
   const ranks=Object.values(targetRanks).filter(x=>x!==null);
   return [mode,{ids,targetRanks,firstRelevantRank:ranks.length?Math.min(...ranks):null,missingTargets:c.targets.filter(id=>!ids.includes(id)),strategy:ids.length?mode:'none'}];
  }));
  return {...c,rankings};
 });
 const summaries=Object.fromEntries(modes.map(mode=>{
  const flat=rows.map(({rankings,...c})=>({...c,...rankings[mode]}));
  return [mode,{overall:summarize(flat),byForm:Object.fromEntries(['vi','en','vi-plain'].map(f=>[f,summarize(flat.filter(r=>r.form===f))])),
   byNegativeKind:Object.fromEntries(['uncovered','everyday','workspace'].map(k=>[k,summarize(flat.filter(r=>r.kind===k))])),
   multi:summarize(flat.filter(r=>r.targets.length>1))}];
 }));
 const gate=(baseline,candidate)=>{
  const a=summaries[baseline],b=summaries[candidate],regressions=[];
  const check=(name,x,y,metrics)=>{for(const m of metrics)if(x[m]!==null&&y[m]!==null&&y[m]<x[m])regressions.push(name+':'+m);};
  const metrics=['hit@1','recall@3','recall@8','complete@8','mrr@8','abstention','judgedPrecisionAt8'];
  check('overall',a.overall,b.overall,metrics);
  for(const f of Object.keys(a.byForm))check(f,a.byForm[f],b.byForm[f],metrics);
  for(const k of Object.keys(a.byNegativeKind))check(k,a.byNegativeKind[k],b.byNegativeKind[k],['abstention']);
  check('multi',a.multi,b.multi,['recall@8','complete@8']);
  const improves=metrics.some(m=>a.overall[m]!==null&&b.overall[m]>a.overall[m]);
  return {baseline,candidate,status:!regressions.length&&improves?'PASS':'FAIL',regressions,improves};
 };
 const gates=[gate('baseline','v5'),...(vectors?[gate('hybrid','hybridV5')]:[])];
 return {holdout:HOLDOUT_VERSION_V5,hash:hash(dataset),corpusHash:hash(KNOWLEDGE),indexHash:hash(shards),index:indexMetadata,
  acceptance:vectors&&gates.every(g=>g.status==='PASS')?'PASS':'NOT_ACCEPTED',gates,summaries,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const flags=process.argv.slice(2);
  if(flags.some(f=>!['--live','--require-gates'].includes(f))||new Set(flags).size!==flags.length)throw Error('Usage: node scripts/eval-rag-v5.mjs [--live] [--require-gates]');
  const fresh=flags.includes('--live')?await fetchLiveVectors(casesV5,{account:process.env.CF_ACCOUNT_ID,token:process.env.CF_AI_TOKEN}):null;
  const report=evaluateV5(casesV5,fresh?.vectors??null);
  console.log(JSON.stringify({...report,embeddingSource:fresh?'fresh BGE-M3 ('+fresh.embedded+' queries)':'not measured (offline)'},null,2));
  if(flags.includes('--require-gates')&&report.acceptance!=='PASS')process.exitCode=1;
 }catch(e){console.error('V5 evaluation failed: '+e.message);process.exitCode=1;}
}
