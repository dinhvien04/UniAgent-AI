import {KNOWLEDGE,REFERENCES,CATEGORIES,KNOWLEDGE_VERSION} from './knowledge-data.js';
export {KNOWLEDGE,REFERENCES,CATEGORIES,KNOWLEDGE_VERSION};
const normalize=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const stop=new Set('tao toi minh may ban hay giai thich cho biet ve la gi nao the nao nhu the co cac nhung cua trong mot va voi tiet hon them bao nhieu vi sao tai sao khac gi explain what how why give tell me about a an the and or of in with for from to do does is are it my your please difference between compare definition meaning example example examples vi du'.split(' '));
const tokens=s=>normalize(s).split(/\s+/).filter(x=>x.length>1&&!stop.has(x));
const phrase=(q,p)=>p&&(' '+q+' ').includes(' '+p+' ');
const categories={
 'Blockchain':['blockchain','chuỗi khối','block chain'],
 'Information systems':['information systems','hệ thống thông tin','phân tích thiết kế hệ thống','uml','database','cơ sở dữ liệu','sql'],
 'Web development':['web development','lập trình web','phát triển web'],
 'Algorithms':['algorithms','algorithm','thuật toán','cấu trúc dữ liệu','data structures'],
 'Python':['python','lập trình python'],
 'Statistics':['statistics','thống kê','xác suất thống kê'],
 'Data visualization':['data visualization','trực quan hóa dữ liệu','trực quan dữ liệu','data visualisation'],
 'Machine learning':['machine learning','học máy','ml'],
 'Calculus':['calculus','giải tích'],
 'Study skills':['study skills','phương pháp học','ôn thi hiệu quả','cách học hiệu quả'],
 'Operating systems':['operating system','hệ điều hành'],
 'Computer networks':['computer network','mạng máy tính'],
 'Software engineering':['software engineering','công nghệ phần mềm','kỹ nghệ phần mềm'],
 'Linear algebra':['linear algebra','đại số tuyến tính'],
 'Discrete mathematics':['discrete math','toán rời rạc'],
 'Java & OOP':['java oop','lập trình java'],
 'Research & academic writing':['academic writing','research methods','nghiên cứu khoa học','viết học thuật'],
 'Economics':['economics','kinh tế học'],
 'Physics':['physics','vật lý']
};
const index=KNOWLEDGE.map(k=>({...k,terms:[...new Set(tokens(k.title+' '+k.aliases.join(' ')+' '+k.category))],normalizedAliases:k.aliases.map(normalize),normalizedTitle:normalize(k.title),categories:(categories[k.category]||[k.category]).map(normalize)}));
const idf=new Map();for(const k of index)for(const t of k.terms)idf.set(t,(idf.get(t)||0)+1);
const weight=t=>Math.log(1+(index.length-(idf.get(t)||0)+0.5)/((idf.get(t)||0)+0.5));
function direct(query){
 const q=normalize(query),terms=[...new Set(tokens(query))];
 if(!terms.length)return [];
 return index.map(k=>{
  const alias=k.normalizedAliases.reduce((best,a)=>phrase(q,a)?Math.max(best,5+Math.min(a.split(' ').length,5)*3+Math.min(a.length,20)/20):best,0);
  const cat=k.categories.some(a=>phrase(q,a))?3:0;
  const overlap=terms.filter(t=>k.terms.includes(t));
  const lexical=overlap.length>=2?overlap.reduce((sum,t)=>sum+weight(t),0)*0.75:0;
  const exactTitle=phrase(q,k.normalizedTitle)?12:0;
  // A category, exact alias, or at least two distinctive title/keyword matches is required.
  const score=alias+cat+Math.min(lexical,12)+exactTitle;
  return {k,score,eligible:alias>0||cat>0||overlap.length>=2&&lexical>=4};
 }).filter(x=>x.eligible).sort((a,b)=>b.score-a.score||a.k.id.localeCompare(b.k.id));
}
export function searchKnowledge(query,{limit=5,history=[]}={}){
 const q=String(query??'').slice(0,3000);
 let rows=direct(q);
 // Only inherit topic for a short explicit follow-up; unrelated new questions never inherit.
 if(!rows.length&&q.length<=140&&/\b(vi du|cho vi du|noi ro|giai thich them|tom tat lai|noi them|cai do|no hoat dong|example|explain further|tell me more|how does it work|summarize that)\b/.test(normalize(q))){
  const prev=[...history].reverse().find(h=>h.role==='user'&&typeof h.text==='string');
  if(prev)rows=direct(prev.text.slice(0,1000));
 }
 if(!rows.length)return [];
 // Broad category matches are useful only when there isn't a specific term.
 const threshold=rows[0].score>=10?Math.max(7,rows[0].score*0.42):3;
 return rows.filter(x=>x.score>=threshold).slice(0,Math.min(8,Math.max(1,limit))).map(({k,score},i)=>({key:'K'+(i+1),id:k.id,title:k.title,category:k.category,text:k.text,reference:REFERENCES[k.reference],score}));
}
export function knowledgeSources(rows){return rows.map(r=>({key:r.key,title:r.title,category:r.category,section:'Study note',url:r.reference.url,reference:r.reference.name,kind:'knowledge'}))}
export function knowledgeFallback(rows,query){
 if(!rows.length)return null;
 const vietnamese=/[ăâđêôơưÀ-ỹ]/u.test(query)||/\b(tao|toi|minh|la gi|giai thich|vi du|cho biet)\b/.test(normalize(query));
 // The original study cards are Vietnamese; never present them as an English translation.
 return (vietnamese?'Ghi chú từ kho kiến thức (không phải phản hồi của LLM):':'Related reference notes (Vietnamese, not an LLM answer):')+'\n\n'+rows.slice(0,4).map(r=>'['+r.key+'] '+r.title+'\n'+r.text).join('\n\n');
}
export function citedSources(reply,rows,workspace){
 const k=knowledgeSources(rows),w=workspace.map((s,i)=>({key:'W'+(i+1),title:s.title,section:s.section,kind:'workspace'}));
 const refs=[...k,...w];
 return refs.filter(s=>new RegExp('\\['+s.key+'\\]','i').test(reply)||s.kind==='workspace'&&reply.includes(s.title));
}
