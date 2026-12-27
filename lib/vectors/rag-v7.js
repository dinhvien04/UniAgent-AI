// Experimental only. The whole-query vector and independently embedded
// clauses must come from the caller; never substitute a whole vector for a
// clause, or combine artificial embeddings.
import {hybridRank,vectorNorm,shouldEmbed} from '../semantic.js';
import {hybridAnalysisV6,lexicalAnalysisV6} from './rag-v6.js';
import {academicAnalysisV7,combineV7,planV7,rankLimit,lexicalQueryV7} from '../../public/knowledge-ranking-v7.js';

export function lexicalAnalysisV7(query,{limit=8,history=[]}={}){
 if(!shouldEmbed(query,{kind:'read',tools:[]},history))return {rows:[],parts:[],coverage:'none'};
 return academicAnalysisV7(query,{limit,history});
}
function rankSegment(query,vector,history=[]){
 const baseline=hybridRank(query,vector,{history,limit:8});
 const v6=hybridAnalysisV6(lexicalQueryV7(query),vector,{history,limit:8});
 const lexical=lexicalAnalysisV6(lexicalQueryV7(query),{history,limit:8});
 // Keep V6's precise single-topic filter only when that exact anchor agrees
 // with the leading baseline hit. Otherwise preserve dense-only paraphrases.
 if(lexical.anchorIds.length===1&&baseline.rows[0]?.id===lexical.anchorIds[0]&&v6.rows[0]?.id===lexical.anchorIds[0])return v6;
 // A vague/unsupported clause remains uncertain; keep baseline candidates
 // only when V6 admits them, and recover the original leader if it was lost.
 if(!v6.rows.length)return v6;
 const rows=[...v6.rows];
 const leader=baseline.rows[0];
 if(leader&&!rows.some(r=>r.id===leader.id))rows.unshift(leader);
 return {...v6,rows:rows.slice(0,8)};
}
export function rankIndependentClausesV7(plan,clauseVectors,{limit=8}={}){
 if(!Array.isArray(plan)||plan.length<2||plan.length>3||!Array.isArray(clauseVectors)||clauseVectors.length!==plan.length||
  plan.some((p,i)=>p.eligible&&!vectorNorm(clauseVectors[i])))throw Error('Missing independent clause vector');
 return combineV7(plan,plan.map((p,i)=>p.eligible?rankSegment(p.query,clauseVectors[i]):{rows:[]}),limit);
}
export function hybridAnalysisV7(query,vector,{limit=8,history=[],clauseVectors}={}){
 const plan=planV7(query,history),lexical=()=>({...lexicalAnalysisV7(query,{limit,history}),strategy:'lexical',denseTop:null});
 if(!plan.some(p=>p.eligible)||!shouldEmbed(query,{kind:'read',tools:[]},history))return {strategy:'none',rows:[],parts:[],coverage:'none',denseTop:null};
 if(!vectorNorm(vector))return lexical();
 if(plan.length===1){
  const segment=rankSegment(query,vector,history);
  return {...combineV7(plan,[segment],limit),strategy:segment.strategy,denseTop:segment.denseTop};
 }
 if(clauseVectors!==undefined)return {...rankIndependentClausesV7(plan,clauseVectors,{limit}),strategy:'clause-hybrid',denseTop:hybridRank(query,vector,{history,limit:1}).denseTop};
 // Whole-vector replay: use independent lexical evidence plus original
 // baseline candidates that are supported by each clause. Never assign an
 // unsupported dense-only hit to a clause without independently embedding it.
 const base=hybridRank(query,vector,{history,limit:8});
 const segments=plan.map(p=>{
  if(!p.eligible)return {rows:[]};
  const sparse=lexicalAnalysisV6(lexicalQueryV7(p.query),{limit:8});
  const ids=new Set(sparse.rows.map(r=>r.id));
  const corroborating=base.rows.filter(r=>ids.has(r.id));
  return {rows:[...corroborating,...sparse.rows.filter(r=>!corroborating.some(x=>x.id===r.id))]};
 });
 return {...combineV7(plan,segments,rankLimit(limit)),strategy:'whole-vector-replay',denseTop:base.denseTop};
}
