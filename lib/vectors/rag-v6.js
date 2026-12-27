// Opt-in evaluation only. Preserve existing real dense evidence; never embed
// a new query here or invent vectors. No changes to production retrieveSemantic.
import {denseRank,INDEX_SIZE,shouldEmbed,semanticQuery,vectorNorm,hybridRank} from '../semantic.js';
import {academicAnalysisV6} from '../../public/knowledge-ranking-v6.js';
import {candidateOutOfScope,rowsFor} from '../../public/academic-retrieval.js';
const bound=n=>Number.isInteger(n)?Math.max(1,Math.min(8,n)):8;
export function lexicalAnalysisV6(query,{limit=8,history=[]}={}){
 if(!shouldEmbed(query,{kind:'read',tools:[]},history))return {rows:[],coverage:'none',parts:[],anchorIds:[],evidenceIds:[]};
 return academicAnalysisV6(query,{limit,history});
}
export function hybridAnalysisV6(query,vector,{limit=8,history=[]}={}){
 const effective=semanticQuery(query,history);
 if(!shouldEmbed(query,{kind:'read',tools:[]},history)||candidateOutOfScope(effective))return {strategy:'none',rows:[],coverage:'none',parts:[],anchorIds:[],evidenceIds:[],denseTop:null};
 const sparse=lexicalAnalysisV6(query,{limit:8,history});
 const dense=vectorNorm(vector)?denseRank(vector,INDEX_SIZE):[],top=dense[0]?.similarity??null;
 const lexical=()=>({...sparse,rows:sparse.rows.slice(0,bound(limit)),strategy:sparse.rows.length?'lexical':'none',denseTop:top});
 if(top===null||top<.445)return lexical();
 const baseline=hybridRank(query,vector,{limit:8,history});
 const sparseMap=new Map(sparse.rows.map((r,i)=>[r.id,{r,i}]));
 const denseMap=new Map(dense.map(r=>[r.id,r.similarity]));
 const baseMap=new Map(baseline.rows.map(r=>[r.id,r]));
 const anchorSet=new Set(sparse.anchorIds),evidence=new Set(sparse.evidenceIds);
 const anchorCategories=new Set(sparse.rows.filter(r=>anchorSet.has(r.id)).map(r=>r.category));
 const isSpecific=sparse.anchorIds.length>0&&sparse.coverage==='supported';
 const corroborated=isSpecific&&sparse.anchorIds.every(id=>denseMap.get(id)>=top-.05);
 const candidates=[...new Set([...baseline.rows.map(r=>r.id),...sparse.rows.filter(r=>denseMap.get(r.id)>=Math.max(.36,top-.19)).map(r=>r.id)])]
  .map(id=>{
   const base=baseMap.get(id),sp=sparseMap.get(id),sim=denseMap.get(id);
   return {id,similarity:sim,category:base?.category||sp?.r.category,score:(base?.score??sim)+(sp? .025/(1+sp.i*.5):0)+(anchorSet.has(id)?.055:0)};
  })
  // Retain dense-only paraphrases unless explicit, independently supported
  // topic evidence contradicts a weak cross-category tail. Partial coverage
  // does not discard dense candidates merely because lexical failed.
  .filter(r=>!isSpecific||anchorSet.has(r.id)||evidence.has(r.id)&&anchorCategories.has(r.category)||!corroborated&&r.similarity>=top-.045||!anchorCategories.size)
  .sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 return {...sparse,strategy:candidates.length?'hybrid':'none',coverage:sparse.coverage==='none'&&candidates.length?'dense-only':sparse.coverage,
  denseTop:top,rows:candidates.length?rowsFor(candidates,bound(limit)):[]};
}
