// Public corpus only. Keep searchKnowledge as the legacy alias baseline.
import {KNOWLEDGE,REFERENCES,searchKnowledge} from './knowledge.js';
import {foldText,referenceQuery} from './conversation.js';
const stop=new Set('a an the is are was were be am of and or to for on in by with from as that this these those its it what how why when where does do can could should would which one each then if have has had use using not you your my me about over under at into than between trong cua mot cac nhung va hoac la khi de duoc co khong noi cho tu ve thi ma nay day sang qua tren duoi theo se o can mot the tao toi minh may ban gi sao nao cach lam nhu the nao giai thich vi du hay bao nhieu rat nhat hon do no hoi nen ra vao lai cung nhieu khac dung giong thuong phai explain example compare tell please'.split(' '));
const tokens=s=>(foldText(s).match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>t.length>1&&!stop.has(t));
const docs=new Map(KNOWLEDGE.map(k=>[k.id,k]));
const index=KNOWLEDGE.map(k=>{
 const title=tokens(k.title+' '+k.aliases.join(' ')),body=tokens(k.text),counts=new Map();
 for(const t of body)counts.set(t,(counts.get(t)||0)+1);
 for(const t of title)counts.set(t,(counts.get(t)||0)+2);
 return {id:k.id,counts,length:body.length+title.length};
});
const df=new Map();for(const k of index)for(const t of k.counts.keys())df.set(t,(df.get(t)||0)+1);
const avg=index.reduce((n,k)=>n+k.length,0)/index.length;
const idf=t=>Math.log(1+(index.length-(df.get(t)||0)+.5)/((df.get(t)||0)+.5));
// BM25 body/alias ranking, with minimum distinctive coverage to avoid single-word matches.
export function bodyRank(query){
 const q=[...new Set(tokens(query))].filter(t=>df.has(t));
 if(q.length<2)return [];
 const total=q.reduce((s,t)=>s+idf(t),0);
 return index.map(k=>{
  let score=0,matched=0,weight=0,rare=0;
  for(const t of q){const tf=k.counts.get(t)||0;if(!tf)continue;const w=idf(t);matched++;weight+=w;if(df.get(t)<=index.length*.22)rare++;
   score+=w*tf*2.2/(tf+1.2*(.25+.75*k.length/avg));}
  return {id:k.id,score,matched,coverage:weight/total,rare};
 }).filter(k=>k.matched>=2&&k.rare>=1&&k.coverage>=.28&&k.score>=3)
 .sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,35);
}
// Rank fusion uses ranks, not incomparable cosine/BM25 magnitude scales.
export function reciprocalRanks(lists,k=60){
 const totals=new Map();
 for(const {rows,weight=1} of lists)rows.forEach((r,i)=>totals.set(r.id,(totals.get(r.id)||0)+weight/(k+i+1)));
 return [...totals].map(([id,score])=>({id,score})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
export function rowsFor(ranked,limit=8){return ranked.slice(0,Math.min(8,Math.max(1,limit))).map((r,i)=>{
 const k=docs.get(r.id);return {key:'K'+(i+1),id:k.id,title:k.title,category:k.category,text:k.text,reference:REFERENCES[k.reference],score:r.score,...(r.similarity===undefined?{}:{similarity:r.similarity})};
});}
export function academicLexical(query,{limit=8,history=[]}={}){
 const effective=referenceQuery(query,history);
 const aliases=searchKnowledge(effective,{limit:8});
 const body=bodyRank(effective);
 // Alias matches are independently admissible; body-only results require coverage
 // and are kept near a high-confidence anchor rather than padding with arbitrary rows.
 const strongBody=body.filter(r=>r.coverage>=.42&&r.score>=5&&r.score>=(body[0]?.score||0)*.5);
 const fused=reciprocalRanks([{rows:aliases,weight:1.4},{rows:strongBody,weight:1}]);
 return rowsFor(fused,limit);
}

// V3 candidate only: preserve V2 and production baselines for repeatable comparisons.
// Short, ambiguous tokens must not become evidence just because they occur in a note.
const candidateStop=new Set([...stop,...'get find show help need want give make say right now thing things way ways question information ve xem tim giup muon biet cach nao thong tin mot so nhung thu'.split(' ')]);
const candidateTokens=s=>(foldText(s).match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>t.length>1&&!candidateStop.has(t));
const normalize=s=>foldText(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const phrase=(q,p)=>p&&(' '+q+' ').includes(' '+p+' ');
const aliasIndex=KNOWLEDGE.map((k,i)=>({id:k.id,title:normalize(k.title),aliases:k.aliases.map(normalize),bodyIndex:index[i]}));
const titleDf=new Map();
for(const k of aliasIndex)for(const t of new Set(candidateTokens(k.title+' '+k.aliases.join(' '))))titleDf.set(t,(titleDf.get(t)||0)+1);

// Intent hints are conservative and scoped to explicit current local services or
// personal-account lookups. Academic/explanatory uses of the same nouns remain eligible.
export function candidateOutOfScope(query){
 const q=normalize(query);
 const academic=/\b(?:dinh nghia|nguyen ly|co che|giai thich|thuat toan|mo hinh|explain|define|principle|algorithm|model|protocol|in computer science)\b/.test(q);
 if(academic)return false;
 const localService=/\b(?:nha hang|quan an|khach san|ve xe|ve tau|ve phim|restaurant|hotel|bus ticket|train ticket|movie ticket|showtimes|rental prices)\b/.test(q);
 const localRequest=/\b(?:tim|mua|dat|gia|gan day|toi nay|ngay mai|cuoi tuan|find|book|price|prices|nearby|tonight|tomorrow|weekend|delivers|delivery)\b/.test(q);
 const personal=/\b(?:ghi chu|lich thi|lich hoc|bai tap|mon hoc|notes|schedule|exams|courses|assignments|submissions|tasks)\b/.test(q);
 const owner=/\b(?:cua toi|cua minh|cua tao|tai khoan|my|personal|my account)\b/.test(q);
 const lookup=/\b(?:xem|liet ke|bao nhieu|con|show|list|which|how many|view)\b/.test(q);
 return localService&&localRequest||personal&&owner&&lookup;
}

export function candidateAcademicLexical(query,{limit=8,history=[]}={}){
 const effective=referenceQuery(query,history),q=normalize(effective);
 if(candidateOutOfScope(effective))return [];
 const terms=[...new Set(candidateTokens(effective))];
 if(!terms.length)return [];
 // Unknown words remain in the denominator. Dropping them made off-topic
 // Vietnamese questions with two incidental overlaps appear fully relevant.
 const total=terms.reduce((sum,t)=>sum+(df.has(t)?idf(t):Math.log(index.length+1)),0);
 const bodyById=new Map(bodyRank(effective).map(r=>[r.id,r]));
 const rows=[];
 for(const a of aliasIndex){
  const k=a.bodyIndex;
  const overlap=terms.filter(t=>k.counts.has(t));
  const coverage=overlap.reduce((sum,t)=>sum+idf(t),0)/total;
  const titleTerms=new Set(candidateTokens(a.title));
  const distinctive=terms.filter(t=>titleTerms.has(t)&&(titleDf.get(t)||0)<=index.length*.12);
  const exact=a.aliases.filter(p=>phrase(q,p)&&candidateTokens(p).some(t=>(titleDf.get(t)||0)<=index.length*.12));
  const multi=exact.some(p=>candidateTokens(p).length>=2);
  const titleHits=terms.filter(t=>titleTerms.has(t));
  const body=bodyById.get(a.id);
  // A specific exact alias can stand alone; incidental body matches need both
  // coverage of the original query and some title-level corroboration.
  if(!multi&&!(exact.length&&(distinctive.length||coverage>=.5))&&
     !(body&&body.score>=5&&coverage>=.38&&distinctive.length&&overlap.length>=2))continue;
  const score=(body?.score||0)+8*Number(multi)+4*Number(exact.length>0)+4*titleHits.length+5*coverage;
  rows.push({id:a.id,score});
 }
 rows.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 // Do not pad to k with weak, incidental matches.
 return rowsFor(rows.filter(r=>r.score>=(rows[0]?.score||0)*.55),limit);
}
