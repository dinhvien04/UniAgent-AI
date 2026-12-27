// Evaluation-only. Segment before ranking: a strong term in one clause must
// not veto evidence for another. No production selector or corpus mutation.
import {academicAnalysisV6} from './knowledge-ranking-v6.js';
import {candidateOutOfScope,rowsFor} from './academic-retrieval.js';
import {resolveTopic,dateFollowup} from './conversation.js';

export const rankLimit=n=>Number.isInteger(n)?Math.min(8,Math.max(1,n)):8;
const empty=()=>({rows:[],coverage:'none',parts:[]});
const explicit=/\s*(?:;|\n|\band also\b|\bversus\b|\bđồng thời\b|\bso với\b|\bdong thoi\b|\bso voi\b)\s*/iu;
const soft=/\s+(?:and|và|va)\s+/iu;
// Terminology variant of an existing concept, not a new note or vector. Do
// not rewrite the embedding input (the provider sees the original clause).
export const lexicalQueryV7=q=>q.replace(/(?<![\p{L}\p{N}])(?:cây tìm kiếm nhị phân|cay tim kiem nhi phan)(?![\p{L}\p{N}])/giu,'cây nhị phân tìm kiếm');
const analyze=q=>academicAnalysisV6(lexicalQueryV7(q),{limit:8});
function softSplit(text){
 const chunks=text.split(soft).map(s=>s.trim()).filter(Boolean);
 if(chunks.length<2||chunks.length>3)return [text];
 // Protect compound phrases and ordinary conjunctions: split only if all
 // fragments have distinct, explicit anchors; no split on generic weak hits.
 const full=analyze(text);
 const anchors=chunks.map(q=>analyze(q).anchorIds);
 if(anchors.some(a=>a.length!==1)||new Set(anchors.flat()).size!==chunks.length)return [text];
 if(full.anchorIds.some(id=>!anchors.flat().includes(id)))return [text];
 return chunks;
}
export function planV7(query,history=[]){
 if(typeof query!=='string'||query.length>2500)return [];
 const resolved=resolveTopic(query,history);
 if(!resolved.query.trim()||resolved.kind==='unresolved'||dateFollowup(query))return [];
 const effective=resolved.query;
 if(resolved.kind==='topic-followup')return [{query:effective,embeddingQuery:effective+'\n'+resolved.followup,eligible:!candidateOutOfScope(effective)}];
 const hard=effective.split(explicit).map(s=>s.trim()).filter(Boolean);
 const parts=hard.flatMap(softSplit);
 // Do not silently drop additional clauses; use the unsplit query instead.
 const bounded=parts.length>3?[effective]:parts;
 return bounded.map(q=>({query:q,embeddingQuery:q,eligible:!candidateOutOfScope(q)}));
}
// Deterministic round-robin with stable IDs. Reserve one unique slot for each
// supported independent clause where capacity allows; never compare raw scores
// across independently embedded queries.
export function interleaveV7(lists,limit=8){
 const result=[],seen=new Set(),cap=rankLimit(limit);
 const offsets=lists.map(()=>0);
 while(result.length<cap){
  let advanced=false;
  for(let i=0;i<lists.length&&result.length<cap;i++){
   const rows=lists[i];
   while(offsets[i]<rows.length&&seen.has(rows[offsets[i]].id))offsets[i]++;
   if(offsets[i]>=rows.length)continue;
   const row=rows[offsets[i]++];result.push(row);seen.add(row.id);advanced=true;
  }
  if(!advanced)break;
 }
 return result;
}
export function combineV7(plan,analyses,limit){
 if(!plan.length)return empty();
 const ranked=interleaveV7(analyses.map(a=>a.rows),limit);
 const rows=rowsFor(ranked,rankLimit(limit));
 const parts=plan.map((p,i)=>{
  const ids=analyses[i].rows.map(r=>r.id);
  const selected=rows.filter(r=>ids.includes(r.id)).map(r=>r.id);
  return {query:p.query,eligible:p.eligible,evidence:!!selected.length,sourceIds:selected};
 });
 const supported=parts.filter(p=>p.evidence).length;
 return {rows,parts,coverage:!supported?'none':supported<parts.length?'partial':'supported'};
}
export function academicAnalysisV7(query,{limit=8,history=[]}={}){
 const plan=planV7(query,history);
 return combineV7(plan,plan.map(p=>p.eligible?analyze(p.query):empty()),limit);
}
