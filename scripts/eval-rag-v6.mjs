// Frozen multilingual/continuation holdout. No automatic network or production
// activation; fresh BGE-M3 only under explicit --live with existing credentials.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {casesV6,HOLDOUT_VERSION_V6} from '../tests/rag-holdout-v6.mjs';
import {summarizeRankings,validateDataset} from './eval-rag.mjs';
import {lexicalRank,hybridRank,semanticQuery,shouldEmbed,vectorNorm,indexMetadata,embedText} from '../lib/semantic.js';
import {lexicalAnalysisV5,hybridAnalysisV5} from '../lib/vectors/rag-v5.js';
import {lexicalAnalysisV6,hybridAnalysisV6} from '../lib/vectors/rag-v6.js';
import {routeIntent} from '../public/workspace-agent.js';
import {KNOWLEDGE} from '../public/knowledge.js';
import shards from '../lib/vectors/index.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const enabled=c=>shouldEmbed(c.query,routeIntent(c.query,c.history),c.history);
function validate(cases){
 if(!Array.isArray(cases)||!cases.length)throw Error('Invalid dataset');
 const ids=new Set();
 for(const c of cases){
  // Validate each case (same query text may intentionally have different history).
  validateDataset([c]);
  if(ids.has(c.id)||!['vi','en','vi-plain'].includes(c.form)||!Array.isArray(c.history)||c.history.length>8||c.history.some(h=>!['user','assistant'].includes(h.role)||typeof h.text!=='string'||h.text.length>600))throw Error('Invalid V6 case');
  ids.add(c.id);
 }
}
export async function fetchLiveV6(cases,{account,token}={}){
 validate(cases);
 if(!/^[a-f0-9]{32}$/i.test(account||'')||typeof token!=='string'||token.length<15||token.length>512)throw Error('Live evaluation requires authorized CF_ACCOUNT_ID and CF_AI_TOKEN.');
 const active=cases.filter(enabled),vectors=new Map();
 for(let i=0;i<active.length;i+=8){
  const batch=active.slice(i,i+8);
  try{
   const answers=await embedText(batch.map(c=>semanticQuery(c.query,c.history)),account,token,fetch,20000);
   answers.forEach((v,j)=>vectors.set(batch[j].id,v));
  }catch{throw Error('Live embedding batch '+(Math.floor(i/8)+1)+' failed; no hybrid score produced.');}
 }
 return {vectors,embedded:active.length,requests:Math.ceil(active.length/8)};
}
function summarize(rows){
 const positive=rows.filter(r=>r.targets.length);
 return {...summarizeRankings(rows),judgedPrecisionAt8:positive.length?Math.round(10000*positive.reduce((n,r)=>n+(r.ids.length?r.targets.filter(id=>r.ids.includes(id)).length/r.ids.length:0),0)/positive.length)/10000:null};
}
export function evaluateV6(cases=casesV6,vectors=null){
 validate(cases);
 if(vectors!==null&&!(vectors instanceof Map))throw Error('Fresh vectors required');
 const modes=['baseline','v5','v6',...(vectors?['hybrid','hybridV5','hybridV6']:[])];
 const rows=cases.map(c=>{
  const opts={limit:8,history:c.history},active=enabled(c);
  if(active&&vectors&&!vectorNorm(vectors.get(c.id)))throw Error('Missing fresh vector');
  const results=active?{baseline:lexicalRank(c.query,opts),v5:lexicalAnalysisV5(c.query,opts).rows,v6:lexicalAnalysisV6(c.query,opts).rows,
   ...(vectors?{hybrid:hybridRank(c.query,vectors.get(c.id),opts).rows,hybridV5:hybridAnalysisV5(c.query,vectors.get(c.id),opts).rows,hybridV6:hybridAnalysisV6(c.query,vectors.get(c.id),opts).rows}:{})}:{};
  return {...c,rankings:Object.fromEntries(modes.map(mode=>{
   const ids=(results[mode]||[]).map(r=>r.id);
   if(ids.length>8||new Set(ids).size!==ids.length||ids.some(id=>!KNOWLEDGE.some(n=>n.id===id)))throw Error('Invalid rank result');
   const targetRanks=Object.fromEntries(c.targets.map(id=>[id,ids.includes(id)?ids.indexOf(id)+1:null]));
   const ranks=Object.values(targetRanks).filter(x=>x!==null);
   return [mode,{ids,targetRanks,firstRelevantRank:ranks.length?Math.min(...ranks):null,missingTargets:c.targets.filter(id=>!ids.includes(id)),strategy:ids.length?mode:'none'}];
  }))};
 });
 const summaries=Object.fromEntries(modes.map(mode=>{
  const flat=rows.map(({rankings,...c})=>({...c,...rankings[mode]}));
  return [mode,{overall:summarize(flat),byForm:Object.fromEntries(['vi','en','vi-plain'].map(f=>[f,summarize(flat.filter(r=>r.form===f))])),
   byNegativeKind:Object.fromEntries(['uncovered','everyday','workspace'].map(k=>[k,summarize(flat.filter(r=>r.kind===k))])),
   multi:summarize(flat.filter(r=>r.targets.length>1)),followup:summarize(flat.filter(r=>r.history.length))}];
 }));
 const metrics=['hit@1','recall@8','mrr@8','abstention','complete@8','judgedPrecisionAt8'];
 function gate(b,c){
  const a=summaries[b],n=summaries[c],regressions=[];
  const check=(name,x,y,ms)=>{for(const m of ms)if(x[m]!==null&&(y[m]===null||y[m]<x[m]))regressions.push(name+':'+m);};
  check('overall',a.overall,n.overall,metrics);for(const f of Object.keys(a.byForm))check(f,a.byForm[f],n.byForm[f],metrics);
  for(const k of Object.keys(a.byNegativeKind))check(k,a.byNegativeKind[k],n.byNegativeKind[k],['abstention']);
  check('multi',a.multi,n.multi,['recall@8','complete@8']);check('followup',a.followup,n.followup,metrics);
  const improves=metrics.some(m=>a.overall[m]!==null&&n.overall[m]>a.overall[m]);
  return {baseline:b,candidate:c,status:!regressions.length&&improves?'PASS':'FAIL',regressions,improves};
 }
 const gates=[gate('baseline','v6'),...(vectors?[gate('hybrid','hybridV6')]:[])];
 return {holdout:HOLDOUT_VERSION_V6,hash:hash(cases),corpusHash:hash(KNOWLEDGE),indexHash:hash(shards),index:indexMetadata,acceptance:vectors&&gates.every(g=>g.status==='PASS')?'PASS':'NOT_ACCEPTED',gates,summaries,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const flags=process.argv.slice(2);
  if(flags.some(f=>!['--live','--require-gates'].includes(f))||new Set(flags).size!==flags.length)throw Error('Usage: node scripts/eval-rag-v6.mjs [--live] [--require-gates]');
  const live=flags.includes('--live')?await fetchLiveV6(casesV6,{account:process.env.CF_ACCOUNT_ID,token:process.env.CF_AI_TOKEN}):null;
  const report=evaluateV6(casesV6,live?.vectors??null);
  console.log(JSON.stringify({...report,embeddingSource:live?'fresh BGE-M3 ('+live.embedded+' queries in '+live.requests+' requests)':'not measured (offline)'},null,2));
  if(flags.includes('--require-gates')&&report.acceptance!=='PASS')process.exitCode=1;
 }catch(e){console.error('V6 evaluation failed: '+e.message);process.exitCode=1;}
}
