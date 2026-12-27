// Candidate only, reuse genuine query vectors; no runtime selector.
import {denseRank,INDEX_SIZE,shouldEmbed,semanticQuery,vectorNorm} from '../semantic.js';
import {academicAnalysisV5} from '../../public/knowledge-ranking-v5.js';
import {candidateOutOfScope,reciprocalRanks,rowsFor} from '../../public/academic-retrieval.js';
export function lexicalAnalysisV5(query,{limit=8,history=[]}={}){
 if(!shouldEmbed(query,{kind:'read',tools:[]},history))return {rows:[],coverage:'none',parts:[],anchorIds:[]};
 return academicAnalysisV5(query,{limit,history});
}
export function hybridAnalysisV5(query,vector,{limit=8,history=[]}={}){
 const effective=semanticQuery(query,history);
 if(!shouldEmbed(query,{kind:'read',tools:[]},history)||candidateOutOfScope(effective))return {strategy:'none',rows:[],coverage:'none',parts:[],anchorIds:[],denseTop:null};
 const sparse=lexicalAnalysisV5(query,{limit:8,history});
 const dense=vectorNorm(vector)?denseRank(vector,INDEX_SIZE):[],top=dense[0]?.similarity??null;
 const lexical=()=>({...sparse,rows:sparse.rows.slice(0,limit),strategy:sparse.rows.length?'lexical':'none',denseTop:top});
 // Explicit specific topics constrain the evidence set, so a dense tail cannot
 // pad a binary-search question with integral notes. Unsupported clauses remain
 // explicitly partial. Do not convert cosine to a confidence probability.
 if(top===null||top<.445||sparse.anchorIds.length||sparse.coverage==='partial')return lexical();
 if(!sparse.rows.length&&top<.52)return lexical();
 const sparseIds=new Set(sparse.rows.map(r=>r.id));
 const eligible=dense.filter((r,i)=>r.similarity>=Math.max(.42,top-.09)&&(sparseIds.has(r.id)||i<2&&r.similarity>=.52)).slice(0,8);
 const fusion=reciprocalRanks([{rows:eligible,weight:2},{rows:sparse.rows,weight:2}]);
 const similarities=new Map(dense.map(r=>[r.id,r.similarity]));
 return {...sparse,strategy:fusion.length?'hybrid':'none',coverage:sparse.coverage==='none'&&fusion.length?'dense-only':sparse.coverage,
  rows:fusion.length?rowsFor(fusion.map(r=>({...r,similarity:similarities.get(r.id)})),limit):[],denseTop:top};
}
