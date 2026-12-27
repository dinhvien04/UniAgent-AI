// Offline review signals; never delete/merge notes or declare a source true.
// Exact text keeps accents, case, numbers and negation; near duplicates are
// suggestions only. Claims must be supplied with explicit scope and source.
const normalize=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
const safeString=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
function sourceValid(ref){
 if(!ref||!safeString(ref.name,500)||!safeString(ref.url,2000))return false;
 try{const u=new URL(ref.url);return u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname;}catch{return false;}
}
function shingles(text){
 const words=text.match(/[\p{L}\p{N}]+|[^\s]/gu)||[],set=new Set();
 for(let i=0;i+2<words.length;i++)set.add(words.slice(i,i+3).join(' '));
 return set;
}
const similarity=(a,b)=>{
 if(!a.size||!b.size)return 0;
 let shared=0;for(const t of a)if(b.has(t))shared++;
 return shared/(a.size+b.size-shared);
};
export function auditKnowledgeQuality(notes,references,{claims=[]}={}){
 if(!Array.isArray(notes)||notes.length>512||!references||!Array.isArray(claims)||claims.length>1024)throw Error('INVALID_QUALITY_INPUT');
 const byId=new Map(),byText=new Map(),rows=[],duplicates=[],invalidSources=[];
 let total=0;
 for(const n of notes){
  if(!n||!safeString(n.id,200)||byId.has(n.id)||!safeString(n.text,20000))throw Error('INVALID_QUALITY_NOTE');
  total+=n.text.length;if(total>1000000)throw Error('QUALITY_LIMIT');
  byId.set(n.id,n);const text=normalize(n.text);
  if(byText.has(text))duplicates.push({kind:'exact-text',ids:[byText.get(text),n.id]});else byText.set(text,n.id);
  if(typeof n.reference!=='string'||!Object.hasOwn(references,n.reference)||!sourceValid(references[n.reference]))invalidSources.push(n.id);
  rows.push({id:n.id,text,shingles:shingles(text)});
 }
 // Bounded pairwise near-duplicate review. Never collapse differing facts.
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const a=rows[i],b=rows[j];
  if(a.text===b.text||Math.min(a.shingles.size,b.shingles.size)<8||Math.min(a.shingles.size,b.shingles.size)<.85*Math.max(a.shingles.size,b.shingles.size))continue;
  const score=similarity(a.shingles,b.shingles);
  if(score>=.85&&duplicates.length<2048)duplicates.push({kind:'near-text-review',ids:[a.id,b.id],similarity:Math.round(score*1000)/1000});
 }
 const grouped=new Map(),conflicts=[];
 for(const c of claims){
  // Explicitly curated subject/predicate/scope/unit + exact quote. Differing
  // units, versions or assumptions are not auto-compared. A quote must exist
  // in the source; numeric extraction and factual adjudication remain human.
  if(!c||!byId.has(c.noteId)||!['subject','predicate','scope','unit','value','quote'].every(k=>safeString(c[k],k==='quote'?1000:200))||
   !byId.get(c.noteId).text.includes(c.quote)||!c.quote.includes(c.value))throw Error('INVALID_QUALITY_CLAIM');
  const key=JSON.stringify(['subject','predicate','scope','unit'].map(k=>normalize(c[k])));
  if(!grouped.has(key))grouped.set(key,[]);
  grouped.get(key).push(c);
 }
 for(const group of grouped.values()){
  const values=new Set(group.map(c=>normalize(c.value)));
  if(values.size>1)conflicts.push({kind:'claim-conflict-review',subject:group[0].subject,predicate:group[0].predicate,scope:group[0].scope,unit:group[0].unit,
   claims:group.map(c=>({noteId:c.noteId,value:c.value,quote:c.quote,reference:byId.get(c.noteId).reference}))});
 }
 return {reviewRequired:!!(duplicates.length||invalidSources.length||conflicts.length),duplicates,invalidSources,conflicts,
  truncatedNearDuplicates:duplicates.length>=2048,limitations:'Structural source checks and curated claim comparison only; no automatic truth, license or topic verification.'};
}
// Exact binary-file duplicates are already identified by SHA-256 document.id.
// Also detect content duplicates across differently packaged files without
// exposing private digests or content to a server. Caller explicitly supplies
// a bounded set of existing private documents; no storage or network.
export function findDuplicateDocuments(documents){
 if(!Array.isArray(documents)||documents.length>32)throw Error('INVALID_DOCUMENT_SET');
 const seen=new Map(),out=[],textSeen=new Map();let total=0;
 for(const [i,d] of documents.entries()){
  if(d?.version!==1||d.private!==true||!(/^[a-f0-9]{64}$/).test(d.id)||!Array.isArray(d.chunks)||d.chunks.length>4000)throw Error('INVALID_DOCUMENT_SET');
  if(seen.has(d.id))out.push({kind:'same-file',indices:[seen.get(d.id),i]});else seen.set(d.id,i);
  // Reconstruct ordered blocks from offsets, ignoring only exact overlap.
  // If the chunks are incomplete/inconsistent, do not claim text equality.
  const loc=d.kind==='pdf'?'page':d.kind==='docx'?'paragraph':null;
  if(!loc)throw Error('INVALID_DOCUMENT_SET');
  let last=0,block='',complete=true;const blocks=[];
  for(const c of d.chunks){
   const n=c?.location?.[loc],start=c?.location?.start,end=c?.location?.end;
   if(!Number.isInteger(n)||n<1||!Number.isInteger(start)||start<0||!Number.isInteger(end)||end<=start||typeof c.text!=='string'||c.text.length!==end-start||c.text.length>2000)throw Error('INVALID_DOCUMENT_SET');
   total+=c.text.length;if(total>6400000)throw Error('QUALITY_LIMIT');
   if(n!==last){if(n<last)complete=false;if(last)blocks.push(block);last=n;block='';}
   if(start>block.length||block.slice(start,Math.min(end,block.length))!==c.text.slice(0,Math.max(0,Math.min(end,block.length)-start)))complete=false;
   if(complete&&end>block.length)block+=c.text.slice(Math.max(0,block.length-start));
  }
  if(last)blocks.push(block);
  if(!complete||!blocks.length)continue;
  const text=normalize(blocks.join(' '));if(!text)continue;
  if(textSeen.has(text)&&documents[textSeen.get(text)].id!==d.id)out.push({kind:'same-extracted-text-review',indices:[textSeen.get(text),i]});else if(!textSeen.has(text))textSeen.set(text,i);
 }
 return out;
}
