// Evaluation-only multilingual sparse ranker. No runtime imports or provider calls.
// Build postings once, preserve unrecognized query terms in the evidence denominator.
import {KNOWLEDGE,REFERENCES} from './knowledge.js';
import {candidateOutOfScope,reciprocalRanks} from './academic-retrieval.js';
import {foldText,referenceQuery} from './conversation.js';
const stop=new Set(('a an the is are was were be am of and or to for on in by with from as that this these those its it what how why when where does do can could should would which one each then if have has had use uses using not you your my me about over under at into than between explain example examples compare tell please give get find show help need want make called work works working mean means meaning difference distinguish method technique used using purpose based using given way ways thing things happen happens choose describe can explain vs versus '+
 'trong cua mot cac nhung va hoac la khi de duoc co khong noi cho tu ve thi ma nay day sang qua tren duoi theo se o can mot the tao toi minh tui may ban gi sao nao cach lam nhu the nao giai thich vi du hay bao nhieu rat nhat hon do no hoi nen ra vao lai cung nhieu khac dung giong thuong phai xem tim giup muon biet thong tin nao vay thi du su dung hoat dong nhu vay so sanh phan biet dung de'.trim()).split(/\s+/));
const rawTokens=s=>foldText(s).match(/[a-z0-9]+/g)||[];
const surface=s=>(String(s).normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).join(' ');
const unique=xs=>[...new Set(xs)];
// English spelling variants only when the proposed stem exists in the corpus.
// No stemming of Vietnamese syllables or invented translation/embedding.
const irregular={matrices:'matrix',indices:'index',vertices:'vertex',criteria:'criterion',analyses:'analysis',axes:'axis',tries:'trie',scheduler:'scheduling',schedulers:'scheduling'};
function canonicalizer(vocabulary){

 return token=>{
  if(token.length<4||!/[a-z]/.test(token)||/\d/.test(token))return token;
  if(Object.hasOwn(irregular,token)&&vocabulary.has(irregular[token]))return irregular[token];
  const options=[];
  if(token.endsWith('ies')&&token.length>4)options.push(token.slice(0,-3)+'y');
  if(/(?:ches|shes|sses|xes|zes|oes)$/.test(token))options.push(token.slice(0,-2));
  if(token.endsWith('s')&&!/(ss|us|is)$/.test(token))options.push(token.slice(0,-1));
  if(token.length>=6&&token.endsWith('ing')){const root=token.slice(0,-3);options.push(root,root+'e');if(/(.)\1$/.test(root))options.push(root.slice(0,-1));}
  if(token.length>=5&&token.endsWith('ed')){const root=token.slice(0,-2);options.push(root,root+'e');if(/(.)\1$/.test(root))options.push(root.slice(0,-1));}
  return options.find(t=>t.length>=3&&vocabulary.has(t))||token;
 };
}
// Weak, domain-general lexical bridges. Expansions help ordering, but cannot
// on their own establish evidence or override a missing literal signal.
const related=[
 ['error','exception','fault'],['look','lookup','search','retrieve'],['store','storage','save','persist'],
 ['modify','change','update','alter'],['assign','allocate'],['average','mean'],
 ['row','record','tuple'],['column','field','attribute'],['dependency','prerequisite'],
 ['connect','link','connection'],['separate','isolate'],['compute','calculate','estimate'],
 ['approximate','estimate'],['speed','fast','efficient'],['sequence','order'],
 ['probability','likelihood'],['remove','delete'],['test','verify','validate'],
 ['draw','plot','chart'],['group','cluster'],['network','mang'],['memory','ram'],
 ['file','tep'],['matrix','matran'],['database','db'],['function','ham'],['variable','bien']
];
function validReference(ref){
 if(!ref||typeof ref.name!=='string'||!ref.name.trim()||typeof ref.url!=='string')return false;
 try{const u=new URL(ref.url);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password;}catch{return false}
}
export function createAcademicRankerV4(notes=KNOWLEDGE,references=REFERENCES){
 if(!Array.isArray(notes)||!notes.length||!references||typeof references!=='object')throw Error('Missing academic catalog');
 if(notes.some(n=>!n||typeof n.id!=='string'||!n.id.trim()||[n.title,n.category,n.text].some(v=>typeof v!=='string'||!v.trim())||!Array.isArray(n.aliases)||!n.aliases.length||n.aliases.some(v=>typeof v!=='string'||!v.trim())))throw Error('Invalid academic note');
 const vocabulary=new Set(notes.flatMap(n=>rawTokens(n.title+' '+n.aliases.join(' ')+' '+n.text)));
 const canon=canonicalizer(vocabulary);
 const all=s=>rawTokens(s).map(canon);
 const terms=s=>unique(all(s).filter(t=>t.length>1&&!stop.has(t)));
 const aliasTerms=s=>terms(s);
 const count=notes.length, docs=new Map(), postings=new Map(), titleDf=new Map(),surfaceDf=new Map();
 let average=0;
 for(const note of notes){
  if(docs.has(note.id)||!Object.hasOwn(references,note.reference)||!validReference(references[note.reference]))throw Error('Invalid or duplicate catalog note/source');
  const phrases=unique([note.title,...note.title.split('/'),...note.aliases].map(a=>all(a).join(' '))).filter(Boolean);
  const title=new Set(terms(note.title+' '+note.aliases.join(' ')));
  const mainTitle=terms(note.title.split('/')[0]);
  const surfaceAliases=unique([...note.title.split('/'),...note.aliases].map(surface)).filter(Boolean);
  for(const a of surfaceAliases)surfaceDf.set(a,(surfaceDf.get(a)||0)+1);
  const body=all(note.text).filter(t=>t.length>1&&!stop.has(t)), frequency=new Map();
  for(const t of body)frequency.set(t,(frequency.get(t)||0)+1);
  average+=body.length;
  docs.set(note.id,{note,phrases:phrases.map(p=>({p,terms:aliasTerms(p)})),title,mainTitle,surfaceAliases,frequency,length:body.length});
  for(const t of new Set([...title,...frequency.keys()])){
   if(!postings.has(t))postings.set(t,[]);
   postings.get(t).push(note.id);
   if(title.has(t))titleDf.set(t,(titleDf.get(t)||0)+1);
  }
 }
 average=Math.max(1,average/count);
 const idf=t=>Math.log(1+(count-(postings.get(t)?.length||0)+.5)/((postings.get(t)?.length||0)+.5));
 const bridges=new Map();
 for(const group of related){
  const normalized=unique(group.map(canon));for(const t of normalized){
   if(!bridges.has(t))bridges.set(t,new Set());for(const v of normalized)if(v!==t&&postings.has(v))bridges.get(t).add(v);
  }
 }
 const rare=t=>(titleDf.get(t)||0)>0&&(titleDf.get(t)||0)<=Math.max(3,count*.12);
 const rareBody=t=>(postings.get(t)?.length||0)<=Math.max(3,count*.22);
 const rankOne=query=>{
  if(candidateOutOfScope(query))return [];
  const qt=terms(query),q=' '+all(query).join(' ')+' ',original=' '+surface(query)+' ';
  if(!qt.length)return [];
  const total=qt.reduce((n,t)=>n+idf(t),0), candidates=new Set();
  // Weak bridges are a reranking feature only: candidates come from real hits.
  for(const t of qt)for(const id of postings.get(t)||[])candidates.add(id);
  const expanded=unique(qt.flatMap(t=>[...(bridges.get(t)||[])])).filter(t=>!qt.includes(t));
  const sorted=[];
  for(const id of candidates){
   const d=docs.get(id),hits=qt.filter(t=>d.title.has(t)||d.frequency.has(t));
   const titleHits=hits.filter(t=>d.title.has(t)),distinct=titleHits.filter(rare);
   const matchedRare=hits.filter(rareBody),coverage=hits.reduce((s,t)=>s+idf(t),0)/total;
   const exact=d.phrases.filter(({p,terms:a})=>a.length&&q.includes(' '+p+' '));
   const multi=exact.some(x=>x.terms.length>=2&&x.terms.some(rare));
   const single=exact.some(x=>x.terms.length===1&&rare(x.terms[0]));
   const simple=single&&qt.length===1;
   const exactPrimary=d.mainTitle.length===1&&d.mainTitle[0].length>=3&&qt.includes(d.mainTitle[0])&&
    (titleDf.get(d.mainTitle[0])||0)<=3&&exact.some(a=>a.terms.length===1&&a.terms[0]===d.mainTitle[0]);
   const accentedAlias=d.surfaceAliases.some(a=>!a.includes(' ')&&a!==foldText(a)&&surfaceDf.get(a)===1&&original.includes(' '+a+' '));
   // Exact short technical names/acronyms (or an unambiguous accented alias)
   // can anchor a short question even when the rest is in the other language.
   const anchored=(exactPrimary||accentedAlias)&&qt.length<=8;
   const corroborated=single&&hits.length>=2&&(distinct.length>=2||matchedRare.length>=2||coverage>=.55);
   const titleEvidence=titleHits.length>=2&&distinct.length>=1&&(coverage>=.23||distinct.length>=2);
   const bodyEvidence=hits.length>=3&&matchedRare.length>=2&&coverage>=.34&&(titleHits.length>=1||hits.length>=4);
   if(!(multi||simple||anchored||corroborated||titleEvidence||bodyEvidence))continue;
   let bm=0;
   for(const t of hits){const tf=d.frequency.get(t)||0;if(tf)bm+=idf(t)*tf*2.2/(tf+1.2*(.25+.75*d.length/average));}
   const titleScore=titleHits.reduce((s,t)=>s+idf(t),0);
   const weak=expanded.filter(t=>d.title.has(t)||d.frequency.has(t)).reduce((s,t)=>s+Math.min(idf(t),3)*.25,0);
   const mainScore=qt.filter(t=>d.mainTitle.includes(t)).reduce((s,t)=>s+idf(t),0);
   const score=12*Number(multi)+6*Number(single)+12*Number(anchored)+titleScore*1.35+mainScore*1.2+bm*.8+8*coverage+Math.min(weak,2);
   sorted.push({id,score,strong:multi||simple||anchored||corroborated||titleEvidence});
  }
  sorted.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return sorted.filter(r=>r.score>=sorted[0].score*.5).slice(0,24);
 };
 const split=query=>{
  // Only a bounded, explicit conjunction/separator. Do not expand recursively;
  // quoted text or an oversized list is treated as one query.
  if(/["“”`]/u.test(query))return [query];
  const parts=query.split(/(?:[;\n]+|\s+(?:and also|as well as|versus|vs\.?|and|và cả|đồng thời|so với|va ca|dong thoi|so voi|và|va)\s+)/iu).map(s=>s.trim()).filter(Boolean);
  return parts.length>=2&&parts.length<=3?parts:[query];
 };
 const rows=(ranked,limit)=>ranked.slice(0,Math.max(1,Math.min(8,limit))).map((r,i)=>{
  const k=docs.get(r.id).note,ref=references[k.reference];
  return {key:'K'+(i+1),id:k.id,title:k.title,category:k.category,text:k.text,reference:{name:ref.name,url:ref.url},score:r.score,...(r.similarity===undefined?{}:{similarity:r.similarity})};
 });
 const analyze=(query,{limit=8,history=[]}={})=>{
  const effective=referenceQuery(query,history);
  if(!effective.trim()||candidateOutOfScope(effective))return {rows:[],coverage:'none',parts:[]};
  const global=rankOne(effective),segments=split(effective);
  let selected=global,partMeta=[{query:effective,evidence:global.length>0}];
  if(segments.length>1){
   const hits=segments.map(s=>rankOne(s)),anchors=hits.map(rs=>rs[0]?.strong?rs[0]:null);
   const supported=anchors.filter(Boolean);
   const explicit=/[;\n]|\b(?:versus|vs|and also|so voi|dong thoi)\b/i.test(foldText(effective));
   // Only promote independent segments with their own strong evidence. Preserve
   // the whole-query result for phrases such as "primary key and foreign key".
   if(supported.length>=2&&new Set(supported.map(r=>r.id)).size>=2||explicit&&supported.length>0){
    const distinct=unique(supported.map(r=>r.id));
    const rest=reciprocalRanks(hits.filter((_,i)=>anchors[i]).map(rs=>({rows:rs,weight:1})));
    const byId=new Map([...global,...hits.filter((_,i)=>anchors[i]).flat()].map(r=>[r.id,r]));
    selected=[...distinct.map(id=>byId.get(id)),...rest.filter(r=>!distinct.includes(r.id)).map(r=>byId.get(r.id))];
    partMeta=segments.map((s,i)=>({query:s,evidence:!!anchors[i],...(anchors[i]?{anchorId:anchors[i].id}:{})}));
   }
  }
  const evidence=partMeta.filter(p=>p.evidence).length;
  return {rows:rows(selected,limit),coverage:evidence===0?'none':evidence<partMeta.length?'partial':'supported',parts:partMeta};
 };
 return {analyze,rows,stats:Object.freeze({notes:count,terms:postings.size})};
}
let active;
export function academicAnalysisV4(query,options){
 active??=createAcademicRankerV4();
 return active.analyze(query,options);
}
