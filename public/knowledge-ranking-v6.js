// Evaluation-only multilingual candidate. No production selector or corpus edits.
import {KNOWLEDGE,searchKnowledge} from './knowledge.js';
import {academicAnalysisV4} from './knowledge-ranking-v4.js';
import {candidateOutOfScope,rowsFor} from './academic-retrieval.js';
import {resolveTopic,foldText,dateFollowup} from './conversation.js';
const norm=s=>(foldText(s).match(/[\p{L}\p{N}]+/gu)||[]).join(' ');
const stop=new Set('what how why explain example give compare describe define the a an is are of for to in on with and or this that when does can use do from about using giai thich cho vi du ve la gi nao nhu the cach lam trong cua mot cac nhung va hay khong co duoc giup'.split(' '));
const terms=s=>new Set(norm(s).split(' ').filter(x=>x.length>1&&!stop.has(x)));
const unique=xs=>[...new Set(xs)];
const contains=(q,p)=>(' '+q+' ').includes(' '+p+' ');
// Original lexical concept descriptions for development failures only. These
// are not index entries or embeddings, and do not rewrite the original query.
const bridges={
 'alg-search':['loai mot nua pham vi','chia doi khoang tim kiem','chia doi mang da sap xep','halve the search interval','halving the search space','halve a sorted array'],
 'ml-kmeans':['nearest centroid','recomputes centroids','cluster centers','tam cum gan nhat'],
 'bc-pos':['validators lock funds','validator stake','tai san dat coc'],
 'stat-z':['number of standard deviations','standardized measurement','diem chuan hoa'],
 'math-product':['differentiate a product','derivative of a product','dao ham tich'],
 'res-method':['research methods section','methodology section','phuong phap nghien cuu'],
 'os-process':['executing process','running program','chuong trinh dang chay']
};
const phrases=new Map();
for(const n of KNOWLEDGE){
 for(const phrase of unique([...n.title.split('/'),...n.aliases,...(bridges[n.id]||[])].map(norm))){
  if(terms(phrase).size<2)continue;
  if(!phrases.has(phrase))phrases.set(phrase,[]);
  phrases.get(phrase).push(n.id);
 }
}
const termFreq=new Map();
for(const n of KNOWLEDGE)for(const t of terms(n.title+' '+n.aliases.join(' ')))termFreq.set(t,(termFreq.get(t)||0)+1);
const weight=t=>Math.log(1+KNOWLEDGE.length/(1+(termFreq.get(t)||0)));
const category=new Map(KNOWLEDGE.map(n=>[n.id,n.category]));
const limitOf=n=>Number.isInteger(n)?Math.max(1,Math.min(8,n)):8;
function anchorCandidates(query){
 const q=norm(query),qt=terms(q),total=[...qt].reduce((s,t)=>s+weight(t),0)||1;
 const matches=[];
 for(const [p,ids] of phrases){
  if(ids.length!==1||!contains(q,p))continue;
  const pt=terms(p),coverage=[...pt].reduce((s,t)=>s+weight(t),0)/total;
  const padded=' '+q+' ';
  for(let i=padded.indexOf(' '+p+' ');i>=0;i=padded.indexOf(' '+p+' ',i+1))matches.push({id:ids[0],p,start:i,end:i+p.length+1,coverage,bridge:(bridges[ids[0]]||[]).includes(p)});
 }
 // Compound names dominate the shorter contained match, but neither can by
 // itself erase a separate topic. Weak incidental phrase matches only boost.
 const anchors=matches.filter(a=>!matches.some(b=>b.start<=a.start&&b.end>=a.end&&b.p.length>a.p.length))
  .sort((a,b)=>b.coverage-a.coverage||b.p.length-a.p.length||a.id.localeCompare(b.id));
 return {anchors,shadowed:new Set(matches.filter(x=>!anchors.some(a=>a.id===x.id)).map(x=>x.id))};
}
function analyzeSegment(query){
 if(candidateOutOfScope(query))return {query,rows:[],strongIds:[],candidates:[]};
 const legacy=searchKnowledge(query,{limit:8}),v4=academicAnalysisV4(query,{limit:8}).rows;
 const lmap=new Map(legacy.map((r,i)=>[r.id,{r,i}])),vmap=new Map(v4.map((r,i)=>[r.id,{r,i}]));
 const {anchors:anchor,shadowed}=anchorCandidates(query),amap=new Map(anchor.map(a=>[a.id,a]));
 const strongIds=unique(anchor.filter(a=>a.coverage>=.62||a.bridge&&a.coverage>=.28).map(a=>a.id));
 const candidateIds=unique([...v4.map(r=>r.id),...legacy.filter(r=>r.score>=8).map(r=>r.id),...anchor.map(a=>a.id)]);
 const candidates=candidateIds.map(id=>{
  const l=lmap.get(id),v=vmap.get(id),a=amap.get(id);
  // Recover from V5 overanchoring: a short ambiguous phrase cannot hard-lock
  // the query; rank agreement and whole-query evidence remain admissible.
  const score=(l?1.1/(3+l.i):0)+(v?1.25/(3+v.i):0)+(a?.coverage||0)*.45+(strongIds.includes(id)?.32:0);
  return {id,score,legacy:!!l,body:!!v,anchor:!!a};
 }).filter(r=>!shadowed.has(r.id)&&(r.body||r.anchor||r.legacy&&legacy.find(x=>x.id===r.id).score>=10))
 .sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 // Only filter an unrelated category on a single very specific anchor when
 // it lacks corroboration. Never require exact matches for paraphrases.
 const only=strongIds.length===1?strongIds[0]:null;
 const rows=candidates.filter(r=>!only||r.id===only||category.get(r.id)===category.get(only)&&r.body&&r.legacy||r.anchor&&r.body&&r.legacy);
 return {query,rows,strongIds,candidates};
}
export function academicAnalysisV6(query,{limit=8,history=[]}={}){
 const resolved=resolveTopic(query,history),effective=resolved.query;
 // Resolve topic once; follow-up modifiers are not independent topics.
 if(!effective.trim()||resolved.kind==='unresolved'||dateFollowup(query)||candidateOutOfScope(effective))return {rows:[],coverage:'none',parts:[],anchorIds:[],evidenceIds:[]};
 const pieces=effective.split(/\s*(?:;|\n|\band also\b|\bversus\b|\bđồng thời\b|\bso với\b|\bdong thoi\b|\bso voi\b)\s*/iu).filter(s=>s.trim());
 const parts=(pieces.length<=3?pieces:[effective]).map(analyzeSegment);
 const ids=unique([...parts.flatMap(p=>p.rows.slice(0,1).map(r=>r.id)),...parts.flatMap(p=>p.rows.map(r=>r.id))]);
 const all=parts.flatMap(p=>p.rows),supported=parts.filter(p=>p.rows.length).length;
 const rows=rowsFor(ids.map(id=>({id,score:Math.max(...all.filter(x=>x.id===id).map(x=>x.score))})),limitOf(limit));
 return {rows,coverage:supported===0?'none':supported<parts.length?'partial':'supported',
  parts:parts.map(p=>({query:p.query,evidence:!!p.rows.length,...(p.rows.length?{anchorId:p.rows[0].id}:{})})),
  anchorIds:unique(parts.flatMap(p=>p.strongIds)),evidenceIds:unique(parts.flatMap(p=>p.candidates.filter(x=>x.body||x.anchor).map(x=>x.id)))};
}
