// Frozen implementation of the pre-optimization runtime BM25 scan for equivalence
// checks; not a candidate quality benchmark or production code.
import {KNOWLEDGE} from '../public/knowledge.js';
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const stop=new Set('a an the is are was were be am of and or to for on in by with from as that this these those its it what how why when where does do can could should would which one each then if have has had use using not you your my me about over under at into than between trong cua mot cac nhung va hoac la khi de duoc co khong noi cho tu ve thi ma nay day sang qua tren duoi theo se o can mot the tao toi minh may ban gi sao nao cach lam nhu the nao giai thich vi du hay bao nhieu rat nhat hon do no hoi nen ra vao lai cung nhieu'.split(' '));
const terms=s=>(fold(s).match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>t.length>1&&!stop.has(t));
const index=KNOWLEDGE.map(k=>{
 const title=terms(k.title+' '+k.aliases.join(' ')),body=terms(k.text),counts=new Map();
 for(const t of body)counts.set(t,(counts.get(t)||0)+1);
 for(const t of title)counts.set(t,(counts.get(t)||0)+1.5);
 return {id:k.id,counts,length:body.length+title.length};
});
const df=new Map();for(const k of index)for(const t of k.counts.keys())df.set(t,(df.get(t)||0)+1);
const avg=index.reduce((n,k)=>n+k.length,0)/index.length;
export function referenceBodyRank(query){
 const q=[...new Set(terms(query))].filter(t=>df.has(t));if(!q.length)return [];
 return index.map(k=>{
  let score=0,matched=0;for(const t of q){const tf=k.counts.get(t)||0;if(!tf)continue;matched++;const count=df.get(t);score+=Math.log(1+(index.length-count+.5)/(count+.5))*tf*2.2/(tf+1.2*(.25+.75*k.length/avg))}
  return {id:k.id,score,matched};
 }).filter(k=>k.matched>=2&&k.score>1).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,35);
}
