// Evaluation-only fusion. It deliberately reuses a single actual BGE-M3 query
// vector and the immutable corpus vectors. Runtime retrieveSemantic is unchanged.
import {denseRank,INDEX_SIZE,shouldEmbed,semanticQuery,vectorNorm} from '../semantic.js';
import {academicAnalysisV4} from '../../public/knowledge-ranking-v4.js';
import {candidateOutOfScope,reciprocalRanks,rowsFor} from '../../public/academic-retrieval.js';
export function lexicalAnalysisV4(query,{limit=8,history=[]}={}){
 if(!shouldEmbed(query,{kind:'read',tools:[]},history))return {rows:[],coverage:'none',parts:[]};
 return academicAnalysisV4(query,{limit,history});
}
export function hybridAnalysisV4(query,vector,{limit=8,history=[]}={}){
 const effective=semanticQuery(query,history);
 if(!shouldEmbed(query,{kind:'read',tools:[]},history)||candidateOutOfScope(effective))return {strategy:'none',rows:[],denseTop:null,coverage:'none',parts:[]};
 const sparse=lexicalAnalysisV4(query,{limit:8,history});
 const dense=vectorNorm(vector)?denseRank(vector,INDEX_SIZE):[];
 const top=dense[0]?.similarity??null;
 const lexical=()=>({...sparse,rows:sparse.rows.slice(0,limit),strategy:sparse.rows.length?'lexical':'none',denseTop:top});
 if(top===null||top<.445||sparse.coverage==='partial')return lexical();
 // Dense-only candidates need stronger similarity than the previous baseline;
 // cosine is NOT a probability. This cutoff is a candidate awaiting live gates.
 if(!sparse.rows.length&&top<.50)return {strategy:'none',rows:[],denseTop:top,coverage:'none',parts:sparse.parts};
 const accepted=dense.filter(d=>d.similarity>=Math.max(.38,top-.13)).slice(0,24);
 const sparseIds=new Set(sparse.rows.map(r=>r.id));
 const consistent=accepted.filter(d=>sparseIds.has(d.id));
 const fusion=reciprocalRanks([{rows:accepted,weight:3},{rows:sparse.rows,weight:2},{rows:consistent,weight:1}]);
 const byId=new Map(fusion.map(r=>[r.id,r])),similarity=new Map(dense.map(r=>[r.id,r.similarity]));
 // Reserve evidence for each independently supported topic before filling from
 // the fused ranking. Do not generate a separate embedding per topic.
 const anchors=[...new Set(sparse.parts.filter(p=>p.evidence&&p.anchorId).map(p=>p.anchorId))];
 const ranked=[...(anchors.length>=2?anchors.map(id=>byId.get(id)).filter(Boolean):[]),...fusion.filter(r=>anchors.length<2||!anchors.includes(r.id))];
 return {strategy:'hybrid',rows:rowsFor(ranked.map(r=>({...r,similarity:similarity.get(r.id)})),limit),
  denseTop:top,coverage:sparse.coverage==='none'?'dense-only':sparse.coverage,parts:sparse.parts};
}
