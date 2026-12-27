// Pure browser-compatible contract: text in, provenance-preserving chunks out.
// This module never fetches, stores, interprets markup or executes document text.
const LIMIT=200000, MAX_BLOCKS=4000, MAX_CHUNKS=4000;
const invalid=()=>{throw Error('INVALID_DOCUMENT_BLOCKS');};
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const terms=s=>[...new Set(fold(s).match(/[\p{L}\p{N}]+/gu)||[])].filter(t=>t.length>1&&!/^(the|and|for|with|what|how|why|explain|giai|thich|cua|trong|nhung|cac|mot|cho|ve|nao|la|gi|duoc|nhu)$/.test(t));
const clean=s=>s.normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,' ').trim();
const sectionLabel=s=>typeof s==='string'&&s.length<=160&&s.trim()===s&&!!s&&!/[\x00-\x1f\x7f]/u.test(s);
function sectionValid(section,locKey,n){
 return section&&sectionLabel(section.title)&&Number.isInteger(section[locKey])&&section[locKey]>0&&section[locKey]<=n&&
  (section.kind==='docx-heading'&&locKey==='paragraph'||section.kind==='pdf-explicit-heading'&&locKey==='page');
}
// Recognize explicit textual headings, not typography guesses or arbitrary
// numbered sentences. Preserve page-relative offsets and do not join pages.
function pdfSections(text){
 return [...text.matchAll(/^(?:chapter|section|chương|mục|phần)[ \t]+(?:\d+(?:\.\d+)*|[IVXLCDM]+)(?:[.:–—-]?[ \t]+)[^\n]{1,120}$/gimu)]
  .map(m=>({start:m.index,title:m[0].trim()})).filter(x=>sectionLabel(x.title));
}
export function chunkDocument({id,name,kind,blocks},{size=1000,overlap=120}={}){
 if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id)||typeof name!=='string'||!name||name.length>200||/[\\/\x00-\x1f\x7f]/u.test(name)||!['pdf','docx'].includes(kind)||
  !Array.isArray(blocks)||!blocks.length||blocks.length>MAX_BLOCKS||!Number.isInteger(size)||size<200||size>2000||!Number.isInteger(overlap)||overlap<0||overlap>size/3)invalid();
 const locKey=kind==='pdf'?'page':'paragraph',chunks=[];
 let last=0,total=0,section=null;
 for(const block of blocks){
  const n=block?.location?.[locKey],raw=block?.text;
  if(!Number.isInteger(n)||n<=last||n>(kind==='pdf'?100:MAX_BLOCKS)||typeof raw!=='string'||!raw.trim())invalid();
  last=n;total+=raw.length;if(total>LIMIT)invalid();
  // Preserve UTF-16 offsets against the normalized block. Never split a surrogate pair.
  const text=clean(raw);
  if(block.heading!==undefined){
   if(kind!=='docx'||block.heading!==true||!sectionLabel(text))invalid();
   section={title:text,paragraph:n,kind:'docx-heading'};
  }
  const headings=kind==='pdf'?pdfSections(text):[];
  const boundaries=[0,...headings.map(h=>h.start).filter(i=>i>0),text.length];
  for(let b=0;b<boundaries.length-1;b++){
   const segmentStart=boundaries[b],segmentEnd=boundaries[b+1];
   const heading=headings.find(h=>h.start===segmentStart);
   if(heading)section={title:heading.title,page:n,kind:'pdf-explicit-heading'};
   let start=segmentStart;
   while(start<segmentEnd){
   let end=Math.min(start+size,segmentEnd);
   if(end<segmentEnd){
    const window=text.slice(start,end),matches=[...window.matchAll(/(?:\n\s*\n|[.!?。！？]\s+|\n|\s+)/gu)];
    const preferred=matches.filter(m=>m.index+m[0].length>=size*.65);
    const sentence=preferred.filter(m=>/[.!?。！？\n]/u.test(m[0])).at(-1)||preferred.at(-1);
    if(sentence)end=start+sentence.index+sentence[0].length;
    if(/[\uD800-\uDBFF]/u.test(text[end-1])&&/[\uDC00-\uDFFF]/u.test(text[end]))end--;
   }
   const excerpt=text.slice(start,end);
   if(excerpt.trim())chunks.push({id:id+':'+locKey+':'+n+':'+start,documentId:id,location:{[locKey]:n,start,end,...(section?{section:{...section}}:{})},text:excerpt});
   if(chunks.length>MAX_CHUNKS)invalid();
   if(end===segmentEnd)break;
   let next=end-overlap;
   if(/[\uDC00-\uDFFF]/u.test(text[next]))next--;
   start=Math.max(start+1,next);
   }
  }
 }
 if(!chunks.length)invalid();
 return {version:1,id,name,kind,private:true,characters:total,chunks};
}
function validateDocument(document){
 if(document?.version!==1||document.private!==true||!['pdf','docx'].includes(document.kind)||
  typeof document.id!=='string'||!/^[a-f0-9]{64}$/.test(document.id)||typeof document.name!=='string'||!document.name||document.name.length>200||/[\\/\x00-\x1f\x7f]/u.test(document.name)||
  !Array.isArray(document.chunks)||!document.chunks.length||document.chunks.length>MAX_CHUNKS||
  !Number.isInteger(document.characters)||document.characters<1||document.characters>LIMIT)invalid();
 const locKey=document.kind==='pdf'?'page':'paragraph',seen=new Set();
 let total=0;
 for(const c of document.chunks){
  const loc=c?.location,n=loc?.[locKey],start=loc?.start,end=loc?.end;
  if(!Number.isInteger(n)||n<1||n>(locKey==='page'?100:MAX_BLOCKS)||
   loc.section!==undefined&&!sectionValid(loc.section,locKey,n)||
   !Number.isInteger(start)||!Number.isInteger(end)||start<0||end>LIMIT||end<=start||
   typeof c.text!=='string'||c.text.length!==end-start||c.text.length>2000||!c.text.trim()||
   c.documentId!==document.id||c.id!==document.id+':'+locKey+':'+n+':'+start||seen.has(c.id))invalid();
  seen.add(c.id);total+=c.text.length;
  if(total>LIMIT*2)invalid();
 }
}
// Local lexical search over private excerpts. Unknown query terms remain in
// denominator; no claim of embeddings or answer generation.
export function retrieveDocumentChunks(document,query,{limit=5}={}){
 validateDocument(document);
 if(typeof query!=='string'||query.length>2500||!Number.isInteger(limit)||limit<1||limit>8)invalid();
 const parts=query.split(/\s*(?:;|\n|\band also\b|\bđồng thời\b|\bdong thoi\b)\s*/iu).map(q=>q.trim()).filter(Boolean);
 const queries=parts.length>3?[query]:parts;
 const indexed=document.chunks.map(c=>({c,t:new Set(terms(c.text)),heading:new Set(terms(c.location.section?.title||''))}));
 const ranks=queries.map(part=>{
  const q=terms(part);if(!q.length)return [];
  const weights=new Map(q.map(t=>[t,Math.log(1+(indexed.length+.5)/(indexed.filter(x=>x.t.has(t)).length+.5))]));
  const total=q.reduce((n,t)=>n+weights.get(t),0);
  return indexed.map(({c,t,heading})=>{
   const hits=q.filter(x=>t.has(x)),coverage=hits.reduce((n,x)=>n+weights.get(x),0)/total;
   // Heading is a small corroboration boost, not evidence on its own.
   const score=.92*coverage+.08*hits.filter(x=>heading.has(x)).length/q.length;
   return {chunk:c,score,hits:hits.length,coverage};
  }).filter(r=>r.hits>=Math.min(2,q.length)&&r.coverage>=.6)
   .sort((a,b)=>b.score-a.score||b.coverage-a.coverage||a.chunk.id.localeCompare(b.chunk.id));
 });
 const selected=[],seen=new Set(),offsets=ranks.map(()=>0);
 const duplicate=(a,b)=>{
  if(clean(a.text).replace(/\s+/gu,' ')===clean(b.text).replace(/\s+/gu,' '))return true;
  const x=a.location,y=b.location;
  const same=document.kind==='pdf'?x.page===y.page:x.paragraph===y.paragraph;
  return same&&Math.max(0,Math.min(x.end,y.end)-Math.max(x.start,y.start))/Math.min(a.text.length,b.text.length)>=.5;
 };
 while(selected.length<limit){
  let progress=false;
  for(let i=0;i<ranks.length&&selected.length<limit;i++){
   const list=ranks[i];
   while(offsets[i]<list.length&&(seen.has(list[offsets[i]].chunk.id)||selected.some(r=>duplicate(r.chunk,list[offsets[i]].chunk))))offsets[i]++;
   if(offsets[i]>=list.length)continue;
   const row=list[offsets[i]++];selected.push(row);seen.add(row.chunk.id);progress=true;
  }
  if(!progress)break;
 }
 const coverageParts=queries.map((q,i)=>({query:q,evidence:selected.some(s=>ranks[i].some(r=>r.chunk.id===s.chunk.id))}));
 const supported=coverageParts.filter(p=>p.evidence).length;
 return {status:selected.length?'supported':'insufficient-evidence',coverage:!supported?'none':supported<queries.length?'partial':'supported',parts:coverageParts,
  rows:selected.map(({chunk,score},i)=>({key:'D'+(i+1),...chunk,score,source:{name:document.name,kind:'document',location:chunk.location}}))};
}
// Source-backed, extractive study input. No fabricated MCQs, distractors,
// answers or summaries. The UI may let the learner review/author from excerpts.
export function documentStudyEvidence(document,{query='',limit=8}={}){
 validateDocument(document);
 if(typeof query!=='string'||query.length>2500||!Number.isInteger(limit)||limit<1||limit>8)invalid();
 const retrieval=query?retrieveDocumentChunks(document,query,{limit}):null;
 const rows=retrieval?retrieval.rows:document.chunks.slice(0,limit).map((c,i)=>({key:'D'+(i+1),...c,source:{name:document.name,kind:'document',location:c.location}}));
 return {status:rows.length?'supported':'insufficient-evidence',mode:'extractive-evidence',...(retrieval?{coverage:retrieval.coverage,parts:retrieval.parts}:{}),untrusted:true,requiresConsentForExternalAI:true,
  excerpts:rows.map(r=>({key:r.key,text:r.text,source:r.source,chunkId:r.id}))};
}

// Deterministic extractive summary and cloze practice. Every answer is a
// literal span in its cited source; no invented facts or distractors. Review
// before importing into study history. The text remains untrusted/plain text.
export function createDocumentStudyPack(document,{query='',limit=6}={}){
 const evidence=documentStudyEvidence(document,{query,limit});
 const summary=[],questions=[],seen=new Set();
 for(const e of evidence.excerpts){
  // Select complete sentences only (never silently complete a clipped chunk).
  const sentences=[...e.text.matchAll(/(?:^|(?<=[.!?。！？]\s)|\n)\s*([^\n.!?。！？]{24,360}[.!?。！？])(?=\s|$)/gu)];
  const candidate=sentences.find(m=>!(m.index===0&&e.source.location.start>0)&&!seen.has(m[1].trim()));
  if(!candidate)continue;
  const text=candidate[1].trim();seen.add(text);
  const source={...e.source,chunkId:e.chunkId,key:e.key};
  summary.push({text,source});
  // Prefer an explicit definition's subject, otherwise a meaningful long word.
  const definition=text.match(/^(.{3,65}?)\s+(?:is defined as|is|are|là|được định nghĩa là)\s+/iu);
  const word=definition?.[1]||text.match(/\p{L}{6,}/u)?.[0];
  if(!word||!text.includes(word))continue;
  const at=text.indexOf(word),question=text.slice(0,at)+'____'+text.slice(at+word.length);
  if(!question.trim()||question.includes(word))continue;
  questions.push({type:'cloze',question,answer:word,source,quote:text});
 }
 return {status:summary.length?'supported':'insufficient-evidence',mode:'extractive-cloze',...(evidence.coverage?{coverage:evidence.coverage}:{}),untrusted:true,requiresReview:true,
  summary,questions,flashcards:questions.map(q=>({front:q.question,back:q.answer,source:q.source})),
  review:questions.map(q=>({...q})),requiresConsentForExternalAI:true};
}
