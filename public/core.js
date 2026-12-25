// Pure, deterministic academic workspace functions shared by the browser and tests.
export const COLORS=['#6853d6','#3985c7','#e29a41','#3ba389','#d36c9d','#7784a6'];
export const newId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
export function dateKey(value=new Date()){const d=new Date(value);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function addDays(date,days){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return dateKey(d)}
export function validDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(new Date(s+'T12:00:00').valueOf())&&dateKey(new Date(s+'T12:00:00'))===s}
export function daysBetween(a,b){return Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000)}
export function fmtDate(s){return validDate(s)?new Intl.DateTimeFormat('en',{month:'short',day:'numeric'}).format(new Date(s+'T12:00:00')):'No date'}
export function dueLabel(s,today=dateKey()){if(!s)return 'No date';const n=daysBetween(today,s);return n===0?'Today':n===1?'Tomorrow':n<0?Math.abs(n)+'d overdue':fmtDate(s)}
export function clean(s,n=200){return typeof s==='string'?s.trim().slice(0,n):''}
export function makeTask(v){const title=clean(v.title,140);if(!title)throw Error('A task title is required.');return {id:newId(),title,courseId:clean(v.courseId,80),date:validDate(v.date)?v.date:'',priority:['high','medium','low'].includes(v.priority)?v.priority:'medium',minutes:Math.min(480,Math.max(0,Number(v.minutes)||0)),done:false,completedAt:null}}
export function initialState(){return {version:1,sample:false,courses:[],tasks:[],docs:[],quiz:[],flashcards:[],studyLog:[],activity:[],practiceHistory:[],theme:'light'}}
export function sampleState(today=dateKey()){const s=initialState();s.sample=true;s.courses=[{id:'c1',name:'Blockchain & Applications',code:'CS401',credits:3,grade:3.5,color:COLORS[0]},{id:'c2',name:'Information Systems',code:'IS302',credits:3,grade:3.7,color:COLORS[1]},{id:'c3',name:'Data Visualization',code:'DS210',credits:2,grade:null,color:COLORS[2]}];s.tasks=[
{id:'t1',title:'Review smart contract architecture',courseId:'c1',date:today,priority:'high',minutes:60,done:false},
{id:'t2',title:'Prepare system design diagrams',courseId:'c2',date:addDays(today,1),priority:'medium',minutes:45,done:false},
{id:'t3',title:'Practice chart selection',courseId:'c3',date:addDays(today,2),priority:'low',minutes:30,done:false},
{id:'t4',title:'Complete lecture notes',courseId:'c1',date:addDays(today,-1),priority:'medium',minutes:40,done:true,completedAt:today}];
s.docs=[{id:'d1',title:'Blockchain fundamentals (sample)',courseId:'c1',text:'A blockchain is a distributed ledger that records transactions in linked blocks. A cryptographic hash connects each block to its predecessor. Smart contracts are programs deployed on a blockchain that execute rules when their conditions are met. Consensus allows network participants to agree on the state of the ledger. Ethereum uses a proof-of-stake consensus mechanism.',createdAt:today},{id:'d2',title:'Information systems (sample)',courseId:'c2',text:'An information system combines people, processes, data and technology. Functional requirements describe what a system must do. Non-functional requirements describe qualities such as reliability and performance. An entity relationship diagram represents database entities and their relationships. Use cases describe interactions between actors and the system.',createdAt:today}];
s.studyLog=[{date:addDays(today,-4),minutes:45},{date:addDays(today,-2),minutes:80},{date:addDays(today,-1),minutes:50},{date:today,minutes:40}];return s}
export function weightedGPA(courses){const graded=courses.filter(c=>c.grade!==null&&c.grade!==''&&Number.isFinite(Number(c.grade))&&Number(c.grade)>=0&&Number(c.grade)<=4&&Number(c.credits)>0);const credits=graded.reduce((a,c)=>a+Number(c.credits),0);return credits?graded.reduce((a,c)=>a+Number(c.credits)*Number(c.grade),0)/credits:null}
export function makePlan({courseId,topic,deadline,minutes=60,today=dateKey()}){if(!validDate(deadline)||deadline<today)throw Error('Choose an exam date today or later.');const days=Math.min(21,daysBetween(today,deadline)+1);const phases=['Review fundamentals','Practice key concepts','Apply knowledge to exercises','Identify weak areas','Active recall & self-test','Review mistakes','Final recap'];return Array.from({length:days},(_,i)=>makeTask({title:clean(topic||'Study',90)+' — '+(i===days-1?'Final recap':phases[i%phases.length]),courseId,date:addDays(today,i),minutes,priority:i>=days-2?'high':'medium'}))}
export function chunks(doc){
 const source=String(doc.text||''),code=/\.(?:py|js|ts|html|css|sql|java|cpp|c|php|sol|json|csv)$/i.test(doc.title||'');
 const raw=code?source.split(/(?<=\n)/):source.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-ZÀ-Ỹ])/u);
 const result=[];let buf='';
 for(const p of raw){
   const sep=code?'':' ';
   if((buf+sep+p).length>720&&buf){result.push(buf.trim());buf=''}
   buf+=(buf?sep:'')+p;
   while(buf.length>850){
     let cut=buf.lastIndexOf(code?'\n':' ',720);if(cut<430)cut=720;
     result.push(buf.slice(0,cut).trim());buf=buf.slice(cut).trimStart();
   }
 }
 if(buf.trim())result.push(buf.trim());
 return result.filter(Boolean).map((text,i)=>({id:doc.id,title:doc.title,section:i+1,text}));
}
const STOP=new Set('the a an is of to in and for with on are what how does do about this that it me you from explain please can hãy là gì của và một trong cho về có các'.split(' '));
export function tokens(s){return (String(s).toLowerCase().normalize('NFC').match(/[\p{L}\p{N}]+/gu)||[]).filter(x=>x.length>1&&!STOP.has(x))}
export function retrieve(docs,question,limit=5){const q=new Set(tokens(question));if(!q.size)return [];return docs.flatMap(chunks).map(c=>{const t=tokens(c.text+' '+c.title);const match=t.reduce((n,x)=>n+(q.has(x)?1:0),0);return {...c,score:match/Math.sqrt(Math.max(1,t.length))}}).filter(c=>c.score>0).sort((a,b)=>b.score-a.score).slice(0,Math.min(limit,8))}
export function makeFlashcards(doc,limit=8){return (doc.text.match(/[^.!?\n]+[.!?]?/g)||[]).map(s=>s.trim()).filter(s=>s.length>30).slice(0,limit).map(s=>{const words=s.match(/[\p{L}][\p{L}-]{4,}/gu)||[];const word=words.sort((a,b)=>b.length-a.length)[0];return word?{id:newId(),question:s.replace(word,'________'),answer:word,source:doc.title}:null}).filter(Boolean)}
export function makeQuiz(doc,limit=6){const cards=makeFlashcards(doc,limit);const terms=[...new Set(tokens(doc.text).filter(x=>x.length>=5))];return cards.map(c=>{const distractors=terms.filter(x=>x!==c.answer.toLowerCase()).sort((a,b)=>Math.abs(a.length-c.answer.length)-Math.abs(b.length-c.answer.length)).slice(0,3);const opts=[c.answer,...distractors];const offset=(c.question.length%opts.length);return {id:newId(),question:c.question,options:[...opts.slice(offset),...opts.slice(0,offset)],answer:c.answer,source:c.source}}).filter(q=>q.options.length>=2)}
export function completeTask(state,id,today=dateKey()){const t=state.tasks.find(t=>t.id===id);if(!t)return false;t.done=!t.done;t.completedAt=t.done?today:null;if(t.done&&t.minutes)state.studyLog.push({date:today,minutes:t.minutes,taskId:id});else state.studyLog=state.studyLog.filter(x=>x.taskId!==id);return t.done}
export function validateImport(v){if(!v||v.version!==1)throw Error('Invalid UniAgent backup.');const s=initialState();for(const k of ['courses','tasks','docs','quiz','flashcards','studyLog','activity']){if(!Array.isArray(v[k])||v[k].length>1000)throw Error('Invalid backup: '+k);s[k]=v[k].filter(x=>x&&typeof x==='object')}
if(s.courses.some(c=>typeof c.id!=='string'||typeof c.name!=='string'||!Number.isFinite(Number(c.credits)))||s.tasks.some(t=>typeof t.id!=='string'||typeof t.title!=='string'||typeof t.done!=='boolean'||(t.date&&!validDate(t.date)))||s.docs.some(d=>typeof d.id!=='string'||typeof d.title!=='string'||typeof d.text!=='string'||d.text.length>100000)||s.quiz.some(q=>!Array.isArray(q.options)||!q.options.every(o=>typeof o==='string')||typeof q.question!=='string'||typeof q.answer!=='string')||s.flashcards.some(f=>typeof f.question!=='string'||typeof f.answer!=='string')||s.studyLog.some(l=>!validDate(l.date)||!Number.isFinite(Number(l.minutes))))throw Error('Backup contains invalid entries.');s.practiceHistory=Array.isArray(v.practiceHistory)?v.practiceHistory.slice(-1000).filter(a=>a&&['quiz','flashcard'].includes(a.kind)&&typeof a.question==='string'&&typeof a.correct==='boolean'&&typeof a.date==='string').map(a=>({kind:a.kind,question:clean(a.question,350),source:clean(a.source,120),selected:clean(a.selected,180),answer:clean(a.answer,180),correct:a.correct,date:clean(a.date,30)})):[];s.theme=v.theme==='dark'?'dark':'light';s.sample=!!v.sample;return s}
