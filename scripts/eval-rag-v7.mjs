// V7 development and immutable historical holdout comparison. Fresh live
// vectors only on explicit opt-in; development data cannot authorize release.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readFile,stat} from 'node:fs/promises';
import {devV7} from '../tests/rag-dev-v7.mjs';
import {cases as casesV1} from '../tests/rag-holdout.mjs';
import {casesV2} from '../tests/rag-holdout-v2.mjs';
import {casesV3} from '../tests/rag-holdout-v3.mjs';
import {casesV4} from '../tests/rag-holdout-v4.mjs';
import {casesV5} from '../tests/rag-holdout-v5.mjs';
import {devV3} from '../tests/rag-dev-v3.mjs';
import {devV4} from '../tests/rag-dev-v4.mjs';
import fixture from '../tests/semantic-eval-fixture.js';
import {casesV6} from '../tests/rag-holdout-v6.mjs';
import {summarizeRankings,validateDataset} from './eval-rag.mjs';
import {lexicalRank,hybridRank,semanticQuery,shouldEmbed,vectorNorm,indexMetadata,embedText} from '../lib/semantic.js';
import {lexicalAnalysisV6,hybridAnalysisV6} from '../lib/vectors/rag-v6.js';
import {lexicalAnalysisV7,hybridAnalysisV7} from '../lib/vectors/rag-v7.js';
import {planV7} from '../public/knowledge-ranking-v7.js';
import {routeIntent} from '../public/workspace-agent.js';
import {KNOWLEDGE,REFERENCES} from '../public/knowledge.js';
import shards from '../lib/vectors/index.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const docs=new Map(KNOWLEDGE.map(n=>[n.id,n]));
const enabled=c=>shouldEmbed(c.query,routeIntent(c.query,c.history),c.history);
const round=x=>Math.round(x*10000)/10000;
function validateCases(cases){
 if(!Array.isArray(cases)||!cases.length||cases.length>300)throw Error('Invalid evaluation dataset');
 const ids=new Set();
 for(const c of cases){
  validateDataset([c]);
  if(ids.has(c.id)||!Array.isArray(c.history)||c.history.length>8||c.history.some(h=>!['user','assistant'].includes(h?.role)||typeof h.text!=='string'||h.text.length>600)||
   !['vi','en','vi-plain'].includes(c.form))throw Error('Invalid case');
  ids.add(c.id);
 }
}
export function embeddingPlanV7(cases){
 validateCases(cases);
 const jobs=new Map();
 const add=(key,text)=>{if(!jobs.has(text))jobs.set(text,[]);jobs.get(text).push(key);};
 for(const c of cases){
  if(!enabled(c))continue;
  add(c.id,semanticQuery(c.query,c.history));
  const plan=planV7(c.query,c.history);
  if(plan.length>1)plan.forEach((p,i)=>{if(p.eligible)add(c.id+':'+i,p.embeddingQuery);});
 }
 return jobs;
}
export async function fetchV7(cases,{account,token}={}){
 if(!/^[a-f0-9]{32}$/i.test(account||'')||typeof token!=='string'||token.length<15||token.length>512)throw Error('Live evaluation requires authorized CF_ACCOUNT_ID and CF_AI_TOKEN.');
 const jobs=[...embeddingPlanV7(cases)],vectors=new Map();
 for(let i=0;i<jobs.length;i+=8){
  const batch=jobs.slice(i,i+8);
  try{
   const vs=await embedText(batch.map(x=>x[0]),account,token,fetch,20000);
   batch.forEach(([,keys],j)=>keys.forEach(k=>vectors.set(k,vs[j])));
  }catch{throw Error('Live batch '+(Math.floor(i/8)+1)+' failed; no hybrid report.');}
 }
 return {vectors,embedded:jobs.length,requests:Math.ceil(jobs.length/8)};
}
function metrics(rows){
 const pos=rows.filter(r=>r.targets.length),n=pos.length,all=rows.flatMap(r=>r.ids);
 return {...summarizeRankings(rows),
  ...Object.fromEntries([1,3,8].flatMap(k=>[
   ['precision@'+k,n?round(pos.reduce((s,r)=>s+r.ids.slice(0,k).filter(id=>r.targets.includes(id)).length/k,0)/n):null],
   ['judgedReturnedPrecision@'+k,n?round(pos.reduce((s,r)=>{const ids=r.ids.slice(0,k);return s+(ids.length?ids.filter(id=>r.targets.includes(id)).length/ids.length:0);},0)/n):null]
  ])),
  sourceIntegrity:all.length?rows.reduce((s,r)=>s+r.validSources,0)/all.length:null,
  irrelevantOrUnjudged:rows.reduce((s,r)=>s+r.ids.filter(id=>!r.targets.includes(id)).length,0)};
}
export function evaluateV7(cases=devV7,vectors=null){
 validateCases(cases);
 if(vectors!==null&&!(vectors instanceof Map))throw Error('Expected real vectors');
 const modes=['baseline','v6','v7',...(vectors?['hybrid','hybridV6','hybridV7']:[])];
 const rows=cases.map(c=>{
  const opts={limit:8,history:c.history},active=enabled(c),v=vectors?.get(c.id);
  let results={};
  if(active){
   results={baseline:lexicalRank(c.query,opts),v6:lexicalAnalysisV6(c.query,opts).rows,v7:lexicalAnalysisV7(c.query,opts).rows};
   if(vectors){
    if(!vectorNorm(v))throw Error('Missing whole-query vector');
    const plan=planV7(c.query,c.history);
    const clauseVectors=plan.length>1?plan.map((p,i)=>p.eligible?vectors.get(c.id+':'+i):null):undefined;
    results={...results,hybrid:hybridRank(c.query,v,opts).rows,hybridV6:hybridAnalysisV6(c.query,v,opts).rows,hybridV7:hybridAnalysisV7(c.query,v,{...opts,clauseVectors}).rows};
   }
  }
  return {...c,rankings:Object.fromEntries(modes.map(mode=>{
   const ranked=results[mode]||[];
   const ids=ranked.map(r=>r.id);
   const validSources=ranked.filter(r=>{
    const ref=REFERENCES[docs.get(r.id)?.reference];
    return ref&&r.reference?.url===ref.url&&r.reference?.name===ref.name&&ref.url.startsWith('https://');
   }).length;
   if(ids.length>8||new Set(ids).size!==ids.length||ids.some(id=>!docs.has(id)))throw Error('Invalid ranking');
   const targetRanks=Object.fromEntries(c.targets.map(id=>[id,ids.includes(id)?ids.indexOf(id)+1:null]));
   const ranks=Object.values(targetRanks).filter(x=>x!==null);
   return [mode,{ids,validSources,targetRanks,firstRelevantRank:ranks.length?Math.min(...ranks):null,missingTargets:c.targets.filter(id=>!ids.includes(id)),strategy:ids.length?mode:'none'}];
  }))};
 });
 const summaries=Object.fromEntries(modes.map(mode=>{
  const flat=rows.map(({rankings,...c})=>({...c,...rankings[mode]}));
  return [mode,{overall:metrics(flat),multi:metrics(flat.filter(r=>r.targets.length>1)),followup:metrics(flat.filter(r=>r.history.length)),
   byForm:Object.fromEntries(['vi','en','vi-plain'].map(f=>[f,metrics(flat.filter(r=>r.form===f))])),
   byNegativeKind:Object.fromEntries(['uncovered','everyday','workspace'].map(k=>[k,metrics(flat.filter(r=>r.kind===k))]))}];
 }));
 function gate(b,c){
  const a=summaries[b],n=summaries[c],regressions=[];
  const m=['hit@1','recall@3','recall@8','complete@8','mrr@8','abstention','judgedReturnedPrecision@8','precision@8','sourceIntegrity'];
  const check=(key,x,y,ms)=>ms.forEach(k=>{if(x[k]!==null&&(y[k]===null||y[k]<x[k]))regressions.push(key+':'+k);});
  for(const g of ['overall','multi','followup'])check(g,a[g],n[g],m);
  for(const f of Object.keys(a.byForm))check(f,a.byForm[f],n.byForm[f],m);
  for(const k of Object.keys(a.byNegativeKind))check(k,a.byNegativeKind[k],n.byNegativeKind[k],['abstention']);
  const improves=m.some(k=>a.overall[k]!==null&&n.overall[k]>a.overall[k]);
  return {baseline:b,candidate:c,status:!regressions.length&&improves?'PASS':'FAIL',regressions,improves};
 }
 const gates=[gate('baseline','v7'),...(vectors?[gate('hybrid','hybridV7')]:[])];
 return {dataset:cases===devV7?'development-v7':cases===casesV6?'historical-sealed-v6':'custom',hash:hash(cases),corpusHash:hash(KNOWLEDGE),indexHash:hash(shards),index:indexMetadata,
  acceptance:'NOT_ACCEPTED',reason:'Development and previously scored historical holdout are not new independent acceptance; Tech Lead needs fresh blind evaluation.',gates,summaries,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const flags=process.argv.slice(2);
  const blind=flags.indexOf('--blind-json');
  let blindFile=null;
  if(blind>=0){blindFile=flags[blind+1];if(!blindFile||blindFile.startsWith('--'))throw Error('Expected JSON file');flags.splice(blind,2);}
  if(flags.some(f=>!['--live','--historical-v6','--require-gates'].includes(f))||new Set(flags).size!==flags.length||blindFile&&flags.includes('--historical-v6'))throw Error('Usage: node scripts/eval-rag-v7.mjs [--live] [--historical-v6 | --blind-json path] [--require-gates]');
  let cases=flags.includes('--historical-v6')?casesV6:devV7;
  if(blindFile){
   // Only explicitly provided public evaluation JSON, never arbitrary modules.
   if((await stat(blindFile)).size>512*1024)throw Error('Evaluation dataset too large');
   cases=JSON.parse(await readFile(blindFile,'utf8'));validateCases(cases);
   const fingerprint=c=>hash([c.query.normalize('NFC').trim().toLowerCase(),c.history||[]]);
   const known=new Set([...devV7,...devV3,...devV4,...casesV1,...casesV2,...casesV3,...casesV4,...casesV5,...casesV6,...fixture.queries.map(([query])=>({query,history:[]}))].map(fingerprint));
   if(cases.some(c=>known.has(fingerprint(c))))throw Error('Blind dataset repeats development or historical cases');
   const unique=new Set(cases.map(c=>c.form+':'+fingerprint(c)));
   if(unique.size!==cases.length)throw Error('Blind dataset has duplicate cases within a form');
   for(const f of ['vi','en','vi-plain']){
    const group=cases.filter(c=>c.form===f);
    if(group.filter(c=>c.targets.length).length<20||group.filter(c=>!c.targets.length).length<8||group.filter(c=>c.targets.length>1).length<2)throw Error('Blind dataset lacks minimum coverage per form');
   }
   if(cases.filter(c=>c.history.length&&c.targets.length).length<6)throw Error('Blind dataset lacks continuation coverage');
  }
  const live=flags.includes('--live')?await fetchV7(cases,{account:process.env.CF_ACCOUNT_ID,token:process.env.CF_AI_TOKEN}):null;
  const report=evaluateV7(cases,live?.vectors??null);
  const eligible=!!(blindFile&&live&&report.gates.every(g=>g.status==='PASS'));
  console.log(JSON.stringify({...report,reviewEligibility:eligible?'GATES_PASS_REVIEW_REQUIRED':'NOT_ELIGIBLE',embeddingSource:live?'fresh BGE-M3 ('+live.embedded+' unique inputs in '+live.requests+' requests)':'not measured (offline)',plannedUniqueInputs:embeddingPlanV7(cases).size},null,2));
  if(flags.includes('--require-gates')&&!eligible)process.exitCode=1;
 }catch(e){console.error('V7 evaluation failed: '+e.message);process.exitCode=1;}
}
