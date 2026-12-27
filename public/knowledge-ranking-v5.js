// Evaluation/opt-in only. Never imported by production searchKnowledge.
import {KNOWLEDGE,REFERENCES,searchKnowledge} from './knowledge.js';
import {academicAnalysisV4} from './knowledge-ranking-v4.js';
import {candidateOutOfScope} from './academic-retrieval.js';
import {foldText,referenceQuery} from './conversation.js';
const norm=s=>(foldText(s).match(/[\p{L}\p{N}]+/gu)||[]).join(' ');
const unique=xs=>[...new Set(xs)];
// Original bilingual development paraphrases for the reported failure.
// These are lexical topic descriptors, not embeddings or extra factual claims.
const descriptions={
 'alg-search':['chia đôi mảng đã sắp xếp','chia đôi khoảng tìm kiếm','loại một nửa khoảng tìm kiếm','halve the search interval','halve a sorted array','halving the search space']
};
const stop=new Set('what how why explain example give compare describe define the a an is of for to in on with and or this that when does can use do from about using giai thich cho vi du ve la gi nao nhu the cach lam trong cua mot cac nhung va hay khong co duoc giup'.split(' '));
const meaningful=p=>p.split(' ').filter(t=>t.length>1&&!stop.has(t));
const docs=new Map(KNOWLEDGE.map(n=>[n.id,n]));
const phrases=new Map();
for(const note of KNOWLEDGE){
 for(const p of unique([...note.title.split('/'),...note.aliases,...(descriptions[note.id]||[])].map(norm)).filter(p=>p.split(' ').length>=2&&meaningful(p).length>=1)){
  if(!phrases.has(p))phrases.set(p,[]);phrases.get(p).push(note.id);
 }
}
const anchors=query=>{
 const q=' '+norm(query)+' ',matches=[];
 for(const [p,ids] of phrases){
  // Shared or very generic one-content-word phrases cannot authorize a topic.
  if(ids.length!==1||meaningful(p).length<2&&!descriptions[ids[0]]?.some(a=>norm(a)===p)&&p.split(' ').length<3)continue;
  let i=q.indexOf(' '+p+' ');
  while(i>=0){matches.push({id:ids[0],start:i,end:i+p.length+1,length:p.length});i=q.indexOf(' '+p+' ',i+1);}
 }
 // Longest overlapping phrase wins (binary search tree != binary search).
 return matches.filter(a=>!matches.some(b=>b.start<=a.start&&b.end>=a.end&&b.length>a.length))
  .sort((a,b)=>a.start-b.start||b.length-a.length||a.id.localeCompare(b.id));
};
const row=(id,i,score)=>{const n=docs.get(id);return {key:'K'+(i+1),id,title:n.title,category:n.category,text:n.text,reference:REFERENCES[n.reference],score};};
const bounded=(n)=>Number.isInteger(n)?Math.max(1,Math.min(8,n)):8;
export function academicAnalysisV5(query,{limit=8,history=[]}={}){
 const effective=referenceQuery(query,history);
 if(!effective.trim()||candidateOutOfScope(effective))return {rows:[],coverage:'none',parts:[],anchorIds:[]};
 const parts=effective.split(/\s*(?:;|\n|\band also\b|\bversus\b|\bđồng thời\b|\bso với\b|\bdong thoi\b|\bso voi\b)\s*/iu).filter(s=>s.trim());
 const segments=parts.length<=3?parts:[effective];
 const found=segments.map(segment=>{
  if(candidateOutOfScope(segment))return {query:segment,ids:[],anchorIds:[]};
  const exact=unique(anchors(segment).map(x=>x.id));
  if(exact.length)return {query:segment,ids:exact,anchorIds:exact};
  const v4=academicAnalysisV4(segment,{limit:8}),legacy=searchKnowledge(segment,{limit:8});
  // Paraphrases retain corroborating retrieval; a broad legacy category by
  // itself is insufficient. V4 is still a candidate, not semantic proof.
  const agreed=legacy.filter(r=>v4.rows.some(v=>v.id===r.id));
  const ids=unique([...v4.rows.slice(0,1),...agreed,...v4.rows.slice(1)].map(r=>r.id));
  return {query:segment,ids,anchorIds:[]};
 });
 const selected=unique([...found.flatMap(p=>p.ids.slice(0,1)),...found.flatMap(p=>p.ids)]);
 const supported=found.filter(p=>p.ids.length).length;
 return {rows:selected.slice(0,bounded(limit)).map((id,i)=>row(id,i,1/(i+1))),
  coverage:supported===0?'none':supported<found.length?'partial':'supported',
  parts:found.map(p=>({query:p.query,evidence:!!p.ids.length,...(p.ids.length?{anchorId:p.ids[0]}:{})})),
  anchorIds:unique(found.flatMap(p=>p.anchorIds))};
}
