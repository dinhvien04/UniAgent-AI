// Shared, deterministic workspace data and action layer. Never evaluate model code.
import {searchKnowledge,KNOWLEDGE} from './knowledge.js';
import {normalizeCommand,unsafeActionText,commandClauses,priorClarification,resolveTopic,dateFollowup,previousAnchor,boundedHistory} from './conversation.js';
import {addDays,daysBetween,validDate,dateKey,clean,weightedGPA,makeTask,makeQuiz,makeFlashcards,completeTask,newId,COLORS,chunks} from './core.js';
export const PAGES={dashboard:'Overview — deadlines, progress, GPA and study time',tasks:'Tasks — add, edit, complete, reopen, prioritize, delete and filter deadlines',calendar:'Study planner — weekly calendar, daily study plan and scheduled tasks',courses:'Courses & grades — course name, code, credits, 4.0 grade and weighted GPA',library:'Study materials — paste or import supported UTF-8 text/code files, search, edit, remove; browse the independent academic knowledge base',review:'Practice & review — quiz, flashcards, answers and review history',assistant:'AI Assistant — chat, document evidence and approval cards',settings:'Settings & data — connection mode, access code, themes, JSON export/import and reset'};
export const SYSTEM_GUIDE='UniAgent is a local-first academic workspace. Pages: '+Object.entries(PAGES).map(([k,v])=>k+': '+v).join('; ')+'. Data is browser-local, not synced to school or calendar accounts. Dates are local YYYY-MM-DD; grades are 0–4, credits 1–30. A course can have no grade. Weighted GPA excludes ungraded courses. Completing a task logs its planned minutes once; reopening removes its linked log. Manual study logs are independent. Removing a course unlinks its tasks/materials, not deletes them. Practice is source-based and creating a set replaces that type of practice; historical attempts are retained. Never invent grades, exam schedules, user records, file contents or school policies. The academic knowledge base contains original topical notes with further-reading references; it is separate from personal materials. PDF/DOCX text extraction is browser-local, previewed and saved only with user confirmation; scanned PDFs without selectable text need pasted text. No external notifications, school integration, or automatic backups. Settings credentials, imports, resets and permanent bulk deletion are manual-only. Model proposals never execute until the user approves. Read-only answers need no tools. If scope or target is unclear, ask.';
export const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
const STOP=new Set('a an the is are in on at to for of and or with how what when where which i my me you can please help tra toi tao minh hay gi nao cua va trong cho ve co mot cac nhung nay do day lam nhu the'.split(' '));
const words=s=>fold(s).match(/[\p{L}\p{N}]+/gu)?.filter(x=>x.length>1&&!STOP.has(x))||[];
const list=(v,n=1000)=>Array.isArray(v)?v.slice(0,n).filter(x=>x&&typeof x==='object'):[];
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const text=(v,n)=>typeof v==='string'?clean(v,n):'';
const id=v=>text(v,80);
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max?v:null;
const valDate=v=>typeof v==='string'&&validDate(v)?v:'';
const iso=v=>typeof v==='string'&&v.length<=30&&!Number.isNaN(Date.parse(v))?v:'';
const priority=v=>['low','medium','high'].includes(v)?v:null;
const uniqueRows=(rows)=>Array.from(new Map(rows.filter(r=>r.id).map(r=>[r.id,r])).values());
const matchScore=(value,query)=>{const q=new Set(words(query)),w=words(value);return w.reduce((n,x)=>n+(q.has(x)?1:0),0)/Math.sqrt(Math.max(1,w.length))};
const rank=(rows,q,get,n)=>[...rows].map((v,i)=>({v,i,s:matchScore(get(v),q)})).sort((a,b)=>b.s-a.s||a.i-b.i).slice(0,n).map(x=>x.v);
const countBy=(arr,key)=>arr.reduce((o,x)=>{const k=key(x);o[k]=(o[k]||0)+1;return o},Object.create(null));
const DATE_WORDS=/\b(day after tomorrow|hom nay|hnay|ngay mai|ng mai|nmai|hom sau|toi mai|han mai|ngay kia|hom kia|hom qua|today|tomorrow|yesterday|\d{4}-\d{2}-\d{2})\b/g;
const dateOffset={'day after tomorrow':2,'ngay kia':2,'hom kia':2,'ngay mai':1,'hom sau':1,tomorrow:1,'hom nay':0,hnay:0,'ng mai':1,nmai:1,'toi mai':1,'han mai':1,today:0,'hom qua':-1,yesterday:-1};
export function queryDates(q,today){
 return [...new Set([...fold(q).matchAll(DATE_WORDS)].map(([date])=>Object.hasOwn(dateOffset,date)?addDays(today,dateOffset[date]):date).filter(validDate))];
}

const unfilteredTaskCount=q=>/^(?:(?:toi |tao |minh |tui |t |mk )?co bao nhieu (?:task(?:s)?|bai tap|cong viec|nhiem vu)(?: chua hoan thanh)?|bao nhieu (?:task(?:s)?|bai tap|cong viec|nhiem vu)(?: chua hoan thanh)?|how many (?:unfinished |pending )?tasks(?: are due| do i have| are due for me)?)$/.test(q.replace(/\bco bn (?=tasks?\b|bai tap\b|cong viec\b|nhiem vu\b)/,'co bao nhieu '));
// Resolve a date-only read follow-up against a recent explicit workspace question.
// Never infer a different operation, course or date from assistant text.
function workspaceDateQuestion(prompt,history,today){
 const replacement=dateFollowup(prompt);
 if(!replacement||routeIntent(prompt,history).kind!=='read')return null;
 const date=queryDates(replacement,today)[0],anchor=previousAnchor(history,h=>!!dateFollowup(h));
 if(!date||!anchor||routeIntent(anchor).kind!=='read')return null;
 const q=fold(anchor).replace(/[?!.,;:]+$/,'').trim(),matches=[...q.matchAll(DATE_WORDS)];
 if(matches.length!==1||queryDates(q,today).length!==1)return null;
 // The only deterministic counts below are unfiltered due tasks and recorded study time.
 // Remove the date before testing a narrow allowlist of question structures.
 const withoutDate=q.replace(DATE_WORDS,' ').replace(/\s+/g,' ').trim();
 const taskCount=unfilteredTaskCount(withoutDate);
 const studyTime=/^(?:(?:toi |tao |minh )?(?:da )?hoc bao (?:lau|nhieu (?:gio|phut))|how (?:long|many (?:hours|minutes)) (?:did i study|have i studied))$/.test(withoutDate);
 const taskList=/\b(?:liet ke|danh sach|xem tat ca|show (?:me )?all|list|what tasks)\b/.test(q)&&/\b(task|tasks|bai tap|cong viec|nhiem vu)\b/.test(q)&&!/\b(neu|gia su|if|nen|can|should|why|bao nhieu|how many|phan tich|overdue|qua han)\b/.test(q);
 if(!taskCount&&!studyTime&&!taskList)return null;
 return {kind:taskCount?'task-count':studyTime?'study-time':'task-list',date,query:q.replace(DATE_WORDS,date)};
}
export function readConversationFocus(prompt,history=[],today=dateKey()){
 if(routeIntent(prompt,history).kind!=='read')return null;
 const date=workspaceDateQuestion(prompt,history,today);
 if(date)return {kind:date.kind,query:date.query};
 const topic=resolveTopic(prompt,history);
 return topic.kind==='topic-followup'?{kind:'topic',query:topic.query}:null;
}
function contextQuery(prompt,history,today){
 const focus=readConversationFocus(prompt,history,today);
 if(focus)return focus.query;
 const route=analyzeIntent(prompt,history);
 if(route.kind==='action')return route.resolvedPrompt;
 return resolveTopic(prompt,history).query;
}
export function materialSearch(docs,query,limit=5,courses=[]){
  const q=fold(query),courseIds=new Set(courses.filter(c=>fold(c.name).length>2&&q.includes(fold(c.name))||c.code&&q.includes(fold(c.code))).map(c=>c.id));
  const direct=new Set(words(query)),expanded=new Set();
  // Topic aliases bridge Vietnamese/English terminology without a remote embedding request.
  for(const hit of searchKnowledge(query,{limit:3})){
    const k=KNOWLEDGE.find(x=>x.id===hit.id);
    if(k)for(const t of words(k.title+' '+k.aliases.join(' ')))if(!direct.has(t))expanded.add(t);
  }
  const all=docs.flatMap(d=>chunks(d).map(c=>({...c,courseId:d.courseId||'',titleWords:words(c.title),bodyWords:words(c.text)})));
  if(!all.length)return [];
  const df=new Map();
  for(const r of all)for(const t of new Set([...r.titleWords,...r.bodyWords]))if(direct.has(t)||expanded.has(t))df.set(t,(df.get(t)||0)+1);
  const weight=t=>Math.log(1+(all.length-(df.get(t)||0)+.5)/((df.get(t)||0)+.5));
  const avg=all.reduce((n,r)=>n+r.bodyWords.length,0)/Math.max(1,all.length)||1;
  const scored=all.map(r=>{
    const body=countBy(r.bodyWords,t=>t),title=countBy(r.titleWords,t=>t);let score=0,matched=0;
    for(const t of new Set([...direct,...expanded])){
      const tf=body[t]||0,tt=title[t]||0;
      if(!tf&&!tt)continue;
      matched++;
      const relevance=direct.has(t)?1:.45;
      score+=weight(t)*relevance*(tf*2.2/(tf+1.2*(.25+.75*r.bodyWords.length/avg))+(tt?2.4:0));
    }
    if(q.includes(fold(r.title))&&fold(r.title).length>2)score+=6;
    if(courseIds.has(r.courseId))score+=2;
    return {id:r.id,title:r.title,section:r.section,text:r.text,courseId:r.courseId,score,matched};
  }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score);
  // Prefer a varied set, then fill remaining slots with other chunks from a matching document.
  const chosen=[],seen=new Set(),max=Math.min(8,Math.max(1,limit));
  for(const r of scored)if(!seen.has(r.id)&&chosen.length<max){chosen.push(r);seen.add(r.id)}
  for(const r of scored)if(!chosen.includes(r)&&chosen.length<max)chosen.push(r);
  return chosen.sort((a,b)=>b.score-a.score).map(({matched,...r})=>r);
}
const recent=(rows,n)=>rows.slice(-n);
export function workspaceContext(state,query,{today=dateKey(),page='assistant',history=[],mode='local'}={}){
  history=boundedHistory(history);
  query=contextQuery(query,history,today);
  const courses=list(state.courses),tasks=list(state.tasks),docs=list(state.docs),logs=list(state.studyLog),attempts=list(state.practiceHistory,5000);
  const names=new Map(courses.map(c=>[c.id,c.name]));
  const open=tasks.filter(t=>!t.done);
  const requestedDates=queryDates(query,today);
  const sorted=[...tasks].sort((a,b)=>Number(a.done)-Number(b.done)||(a.date||'9999').localeCompare(b.date||'9999'));
  const taskRows=rank(sorted,query,t=>[t.title,names.get(t.courseId),t.date].join(' '),60);
  const selected=new Map([...new Map([...sorted.filter(t=>requestedDates.includes(t.date)),...taskRows].map(t=>[t.id,t])).values()].slice(0,80).map(t=>[t.id,t]));
  const allDates=[...new Set([...requestedDates,...Array.from({length:14},(_,i)=>addDays(today,i))])];
  const studyByDate=Array.from({length:30},(_,i)=>addDays(today,i-29)).map(date=>({date,minutes:logs.filter(l=>l.date===date).reduce((sum,l)=>sum+(Number(l.minutes)||0),0)}));
  const courseRows=rank(courses,query,c=>c.name+' '+(c.code||''),40).map(c=>{const ts=tasks.filter(t=>t.courseId===c.id);return {...c,taskCount:ts.length,completed:ts.filter(t=>t.done).length,materialCount:docs.filter(d=>d.courseId===c.id).length,pendingMinutes:ts.filter(t=>!t.done).reduce((n,t)=>n+(Number(t.minutes)||0),0)}});
  const freshAttempts=recent(attempts,30);
  const quizAttempts=attempts.filter(a=>a.kind==='quiz');
  const wrongSources=countBy(quizAttempts.filter(a=>!a.correct),a=>a.source||'General');
  const summary={sample:!!state.sample,courseCount:courses.length,taskCount:tasks.length,pending:open.length,completed:tasks.length-open.length,overdue:open.filter(t=>t.date&&t.date<today).length,dueToday:open.filter(t=>t.date===today).length,credits:courses.reduce((n,c)=>n+(Number(c.credits)||0),0),gpa:weightedGPA(courses),documentCount:docs.length,quizCount:list(state.quiz).length,flashcardCount:list(state.flashcards).length,quizAttempts:quizAttempts.length,quizCorrect:quizAttempts.filter(a=>a.correct).length,flashcardReviews:attempts.filter(a=>a.kind==='flashcard').length,studyMinutesToday:studyByDate.at(-1).minutes,studyMinutes7:studyByDate.slice(-7).reduce((n,d)=>n+d.minutes,0),studyMinutes30:studyByDate.reduce((n,d)=>n+d.minutes,0)};
  return {today,page,mode,theme:state.theme,summary,courses:courseRows,tasks:[...selected.values()].map(t=>({id:t.id,title:t.title,courseId:t.courseId,date:t.date,priority:t.priority,minutes:t.minutes,done:t.done,completedAt:t.completedAt||''})),materials:rank(docs,query,d=>d.title+' '+names.get(d.courseId),40).map(d=>({id:d.id,title:d.title,courseId:d.courseId,characters:d.text.length})),sources:materialSearch(docs,query,5,courses),calendar:allDates.slice(0,20).map(date=>({date,open:open.filter(t=>t.date===date).length,minutes:open.filter(t=>t.date===date).reduce((n,t)=>n+(Number(t.minutes)||0),0)})),studyByDate,practice:{recent:freshAttempts,weakSources:Object.entries(wrongSources).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([source,wrong])=>({source,wrong}))},coverage:{courses:courseRows.length,tasks:selected.size,materials:Math.min(docs.length,40)},history:history.slice(-8)};
}
export function sanitizedContext(v){
 const o=v&&typeof v==='object'?v:{},s=o.summary||{},numericKeys=['courseCount','taskCount','pending','completed','overdue','dueToday','credits','documentCount','quizCount','flashcardCount','quizAttempts','quizCorrect','flashcardReviews','studyMinutesToday','studyMinutes7','studyMinutes30'];
 const summary=Object.fromEntries(numericKeys.map(k=>[k,num(s[k],0,10000000)??0]));summary.gpa=num(s.gpa,0,4);summary.sample=s.sample===true;
 const courses=uniqueRows(list(o.courses,40).map(c=>({id:id(c.id),name:text(c.name,100),code:text(c.code,16),credits:num(c.credits,1,30),grade:num(c.grade,0,4),taskCount:num(c.taskCount,0,1000),completed:num(c.completed,0,1000),materialCount:num(c.materialCount,0,1000),pendingMinutes:num(c.pendingMinutes,0,480000)}))).filter(c=>c.name);
 const courseId=v=>id(v); // Course records might be outside the bounded display; retain task associations.
 const tasks=uniqueRows(list(o.tasks,80).map(t=>({id:id(t.id),title:text(t.title,140),courseId:courseId(t.courseId),date:valDate(t.date),priority:priority(t.priority)||'medium',minutes:num(t.minutes,0,480)??0,done:t.done===true,completedAt:valDate(t.completedAt)}))).filter(t=>t.title);
 const materials=uniqueRows(list(o.materials,40).map(d=>({id:id(d.id),title:text(d.title,120),courseId:courseId(d.courseId),characters:int(d.characters,0,100000)??0}))).filter(d=>d.title);
 const sources=list(o.sources,5).map(s=>({id:id(s.id),title:text(s.title,120),section:int(s.section,1,100000)??1,text:text(s.text,850)})).filter(s=>s.title&&s.text);
 const history=boundedHistory(o.history);
 const dates=(v,n)=>list(v,n).map(d=>({date:valDate(d.date),minutes:num(d.minutes,0,480000),...(d.open!==undefined?{open:int(d.open,0,1000)}:{})})).filter(d=>d.date);
 const attempts=list(o.practice?.recent,30).filter(a=>['quiz','flashcard'].includes(a.kind)).map(a=>({kind:a.kind,question:text(a.question,350),source:text(a.source,120),correct:a.correct===true,date:iso(a.date),selected:text(a.selected,180),answer:text(a.answer,180)}));
 return {today:valDate(o.today)||dateKey(),page:Object.hasOwn(PAGES,o.page)?o.page:'assistant',mode:['local','public','managed','byok'].includes(o.mode)?o.mode:'local',theme:o.theme==='dark'?'dark':'light',summary,courses,tasks,materials,sources,calendar:dates(o.calendar,20),studyByDate:dates(o.studyByDate,30),practice:{recent:attempts,weakSources:list(o.practice?.weakSources,10).map(x=>({source:text(x.source,120),wrong:int(x.wrong,0,5000)??0}))},coverage:{courses:courses.length,tasks:tasks.length,materials:materials.length},history};
}
export const GROUPS={
 task:['create_task','edit_task','set_task_status','remove_task','reschedule_day'],
 course:['create_course','edit_course','remove_course'],
 plan:['create_study_plan'],
 material:['add_material','edit_material','remove_material'],
 practice:['create_practice','create_flashcards','generate_from_material'],
 log:['log_study_time'],
 interface:['open_page','set_theme','export_backup']
};
const actionWords=/\b(tao|them|lap|len|dat|doi|sua|cap nhat|chinh|xoa|bo|huy|hoan thanh|danh dau|mo lai|hoc xong|lam xong|chuyen|doi lich|dich|ghi|luu|mo|bat|tat|xuat|generate|create|add|edit|update|delete|remove|complete|reopen|mark|move|reschedule|log|set|open|switch|export|make|schedule|build|change|record|go to|plan|finish)\b/;
const guideWords=/\b(explain|why|describe|define|compare|huong dan|cach (?:tao|them|xoa|sua|do|lam|mo|doi|ghi|xuat)|lam sao de|the nao|how (?:do|can|to)|what is|giai thich|dinh nghia|tai sao|vi sao|la gi|co nghia gi|phan biet)\b/;
// Source-based practice with a focus, language or format constraint needs a
// generated set, not the extractive whole-document shortcut.
export function qualifiedPracticePrompt(prompt){
 const raw=fold(prompt), q=raw.replace(/["“][^"”]*["”]/g,' ');
 const source=q.match(/\b(?:tu|theo|dua tren|trong|from|based on|using)\s+(?:(?:toan bo|whole|entire|the)\s+)?(?:tai lieu|ghi chu|material|document|notes?|source)\b/);
 if(!source)return false;
 const before=q.slice(0,source.index);
 return /\b(?:ve|chu de|tap trung|lien quan den|about|on|covering|focused on|regarding|topic|difficult|nang cao|sang tao|creative|tu luan)\b/.test(before)
   ||/\b(?:bang tieng|tieng viet|tieng anh|in vietnamese|in english|multiple choice|lua chon|dap an|distractors?|ai.generated)\b/.test(q)
   ||/\b(?:tap trung vao|chu de|lien quan den|ve|about|focused on|only about)\b/.test(q.slice(source.index+source[0].length));
}
function routeSingle(prompt){
 if(unsafeActionText(prompt))return {kind:'read',tools:[]};
 let q=normalizeCommand(prompt);
 const explicitTao=/tạo/iu.test(prompt)||/^tao\s+(?:(?:cho|giup)\s+)?(?:[1-9]\d*|mot|task|quiz|flashcard|ke hoach|mon|lich|tai lieu|cong viec|bai tap|nhiem vu|viec)/.test(q);
 if(!explicitTao)q=q.replace(/\btao\b/g,' toi ');
 if(!actionWords.test(q)||!/^(?:tao|them|lap|len|dat|doi|sua|cap nhat|chinh|xoa|bo|huy|hoan thanh|danh dau|mo lai|hoc xong|lam xong|chuyen|dich|ghi|luu|mo|bat|tat|xuat|generate|create|add|edit|update|delete|remove|complete|reopen|mark|move|reschedule|log|set|open|switch|export|make|schedule|build|change|record|go to|plan|finish)\b/.test(q))return {kind:'read',tools:[]};
 const groups=[];
 if(/\b(task|tasks|deadline|bai tap|cong viec|nhiem vu|han nop|viec)\b/.test(q)||/\b(doi lich|reschedule|move|chuyen)\b/.test(q)&&/\b(ngay|mai|kia|today|tomorrow|day)\b/.test(q))groups.push('task');
 if(/\b(ke hoach|lich on|lich hoc|lich thi|plan|study schedule)\b/.test(q)&&/\b(lap|tao|len|plan|make|create|schedule|build|generate)\b/.test(q))groups.push('plan');
 if(/\b(mon hoc|mon|course|subject|tin chi|credits|diem|grade|gpa)\b/.test(q)&&!groups.includes('plan')&&!groups.includes('task'))groups.push('course');
 if(/\b(quiz|questions?|flashcard|flashcards|cau hoi|de thi|de on|trac nghiem|practice|bai kiem tra|the ghi nho)\b/.test(q))groups.push('practice');
 if(/\b(tai lieu|ghi chu|material|document|note|notes)\b/.test(q)&&!groups.includes('practice'))groups.push('material');
 if(/\b((?:ghi|log|record|luu)\b.*\b(?:phut|gio|time|minutes|hours)|study time|nhat ky hoc)\b/.test(q)||/^(?:ghi|log|record)\b.*\b\d+(?:[.,]\d+)?\s*(?:p|h)\b/.test(q)&&/\b(?:hnay|hom nay|hom qua|ngay mai|today|yesterday|tomorrow|da hoc)\b/.test(q))groups.push('log');
 if(/\b(trang|giao dien|menu|theme|dark|light|che do|backup|sao luu|dashboard|settings|xuat du lieu|export|mo lich hoc|mo lich|open calendar|mo tai lieu|open library|mo quiz|open quiz|go to (?:tasks|courses|library|review|calendar|assistant|settings|dashboard))\b/.test(q))groups.push('interface');
 if(!groups.length)return {kind:'read',tools:[]};
 // The direct object of a command takes precedence over other words in its title.
 const object=q.match(/^(?:tao|them|sua|xoa|doi|cap nhat|huy|bo|delete|remove|create|add|edit|update|change|finish|complete|hoan thanh|danh dau|mo lai|reopen|mark|luu|ghi)\s+(?:(?:cho|giup)\s+(?:toi|tao|minh|tui|em|t|mk)\s+)?(?:(?:[1-9]\d*|mot|a|new|moi|the)\s+)?(task[s]?|cong viec|bai tap|nhiem vu|viec|mon hoc|mon|course|subject|tai lieu|ghi chu|material|document|notes?|quiz|questions?|flashcards?|cau hoi|trac nghiem|the ghi nho)\b/)?.[1];
 const target=object&&(/^(?:task|cong viec|bai tap|nhiem vu|viec)/.test(object)?'task':/^(?:mon|course|subject)/.test(object)?'course':/^(?:tai lieu|ghi chu|material|document|note)/.test(object)?'material':'practice');
 if(guideWords.test(q)&&(!target||/\b(?:la gi|co nghia gi|the nao)\s*\??$/.test(q)))return {kind:'read',tools:[]};
 if(target){groups.splice(0,groups.length,target)}
 else if(/^ghi chu\b/.test(q))groups.splice(0,groups.length,'material');
 const verbScope=target?q.split(/\s+(?:(?:cho|giup)\s+(?:toi|tao|minh|tui|em|t|mk)\s+)?(?:(?:[1-9]\d*|mot|a|new|moi|the)\s+)?(?:task[s]?|cong viec|bai tap|nhiem vu|viec|mon hoc|mon|course|subject|tai lieu|ghi chu|material|document|notes?|quiz|questions?|flashcards?|cau hoi|trac nghiem|the ghi nho)\b/)[0]:q;
 const remove=/\b(xoa|bo|huy|delete|remove)\b/.test(verbScope);
 const create=/\b(tao|them|lap|len|dat|generate|create|add|make|build|plan|schedule)\b/.test(verbScope);
 const edit=/\b(doi|sua|cap nhat|chinh|chuyen|dich|edit|update|move|reschedule|change|set)\b/.test(verbScope);
 const status=/\b(hoan thanh|danh dau|mo lai|hoc xong|lam xong|complete|reopen|mark|done|finish)\b/.test(verbScope);
 const bulk=/\b(tat ca|toan bo|all|every|(?:nhung|cac) (?:task|bai tap|cong viec|nhiem vu))\b/.test(q);
 const navigation=/\b(mo trang|mo lich|mo menu|open (?:the )?(?:page|calendar|dashboard|settings|library|quiz|courses|tasks)|go to|chuyen den)\b/.test(q);
 const tools=[];
 for(const g of groups){
  if(g==='task'){
   if(create)tools.push('create_task');
   if(status)tools.push('set_task_status');
   if(edit&&!navigation)tools.push(bulk?'reschedule_day':'edit_task');
   if(remove)tools.push('remove_task');
  }
  if(g==='course'&&!navigation){
   if(create)tools.push('create_course');
   if(edit||/\b(ghi|luu)\b/.test(q))tools.push('edit_course');
   if(remove)tools.push('remove_course');
  }
  if(g==='plan')tools.push('create_study_plan');
  if(g==='material'&&!navigation){
   if(create||/\b(luu|ghi)\b/.test(q)&&!edit&&!remove)tools.push('add_material');
   if(edit)tools.push('edit_material');
   if(remove)tools.push('remove_material');
  }
  if(g==='practice'&&!navigation&&create){
   if(/\b(flashcard|flashcards|the ghi nho)\b/.test(q))tools.push('create_flashcards');
   if(/\b(quiz|questions?|cau hoi|de thi|de on|trac nghiem|practice|bai kiem tra)\b/.test(q))tools.push('create_practice');
   if(/\b(tai lieu|ghi chu|material|document|notes|source)\b/.test(q)&&!qualifiedPracticePrompt(prompt))tools.push('generate_from_material');
  }
  if(g==='log')tools.push('log_study_time');
  if(g==='interface'){
   if(navigation||/\b(mo|open)\b/.test(q))tools.push('open_page');
   if(/\b(theme|dark|light|che do toi|che do sang|giao dien toi|giao dien sang)\b/.test(q))tools.push('set_theme');
   if(/\b(backup|sao luu|xuat|export)\b/.test(q))tools.push('export_backup');
  }
 }
 const selected=[...new Set(tools)];return selected.length?{kind:'action',tools:selected}:{kind:'read',tools:[]};
}
// Route independent clauses separately to avoid a Cartesian product of verbs and targets.
export function analyzeIntent(prompt,history=[]){
 const raw=String(prompt??'').trim(),read={kind:'read',tools:[],clauses:[],resolvedPrompt:raw};
 if(unsafeActionText(raw)||resolveTopic(raw,[]).kind==='unresolved')return read;
 const parts=commandClauses(raw);
 if(parts.length>8)return {...read,overflow:true};
 const clauses=parts.map(text=>({text,tools:routeSingle(text).tools}));
 const tools=[...new Set(clauses.flatMap(c=>c.tools))];
 if(tools.length)return {kind:'action',tools,clauses,resolvedPrompt:raw};
 const isSlot=(text,question)=>{
  const q=normalizeCommand(text);
  if(!q||q.length>120||/\?/.test(q)||guideWords.test(q)||unsafeActionText(text)||actionWords.test(q))return false;
  return /\b(ngay mai|hom nay|ngay kia|tuan sau|tomorrow|today|mon|course|phut|gio|minutes|hours|tin chi|credits|cao|thap|high|medium|low)\b/.test(q)||/\d/.test(q)||
   /\b(?:ten gi|mon nao|task nao|viec nao|tai lieu nao|which (?:course|task|material)|what (?:name|title|course))\b/.test(fold(question))&&q.split(/\s+/).length<=8;
 };
 const tail=boundedHistory(history),prior=priorClarification(tail);
 const confirmation=/^(?:lam di|lam luon|tao di|tiep tuc|do it|go ahead|yes please|ok lam|dong y)\W*$/.test(normalizeCommand(raw));
 if(prior&&(confirmation||isSlot(raw,tail.at(-1).text))){
  const answers=confirmation?[]:[raw];
  for(let end=tail.length;end>=2;end-=2){
   const pair=tail.slice(0,end),previousUser=priorClarification(pair);
   if(!previousUser)break;
   const previous=analyzeIntent(previousUser.text,[]);
   if(previous.tools.length&&previous.clauses.filter(c=>c.tools.length).length===1){
    const resolved=[previousUser.text,...answers].join(' ');
    return {...previous,resolvedPrompt:resolved,clauses:[{text:resolved,tools:previous.tools}]};
   }
   // A prior short answer is not a new instruction. Follow at most four adjacent pairs.
   if(end<4||!isSlot(previousUser.text,pair.at(-3)?.text||''))break;
   answers.unshift(previousUser.text);
  }
 }
 return read;
}
export function routeIntent(prompt,history=[]){const {kind,tools}=analyzeIntent(prompt,history);return {kind,tools};}
export function deterministicAnswer(prompt,c){
 const q=fold(prompt),vi=/[ăâđêôơưÀ-ỹ]/u.test(prompt)||/\b(toi|tao|minh|bao nhieu|bn|hnay|hom nay|diem|tin chi|ngay mai|hom qua|ngay kia|thi sao)\b/.test(q),s=c.summary;
 // Unresolved references must not trigger fabricated evidence or a provider request.
 if(resolveTopic(prompt,c.history||[]).kind==='unresolved'&&routeIntent(prompt,c.history||[]).kind==='read')
  return vi?'Bạn muốn tôi giải thích chủ đề nào? Hãy nêu tên khái niệm hoặc tài liệu.':'Which topic should I explain? Please name the concept or material.';
 // For a recognized date-only follow-up, use the current snapshot, never the old reply.
 const follow=workspaceDateQuestion(prompt,c.history||[],c.today);
 if(follow?.kind==='task-count'){
  const row=c.calendar?.find(d=>d.date===follow.date);
  if(!row||!Number.isInteger(row.open))return null;
  return vi?'Ngày '+follow.date+' có '+row.open+' task chưa hoàn thành đến hạn.':'There are '+row.open+' unfinished tasks due on '+follow.date+'.';
 }
 if(follow?.kind==='study-time'){
  const row=c.studyByDate?.find(d=>d.date===follow.date);
  if(!row||!Number.isFinite(row.minutes))return null;
  return vi?'Thời gian học đã ghi nhận ngày '+follow.date+': '+row.minutes+' phút.':'Recorded study time on '+follow.date+': '+row.minutes+' minutes.';
 }
 // Only answer exact fact queries locally; hypothetical and policy questions go to the model.
 if(!/\b(neu|gia su|muc tieu|du kien|tot nghiep|xep loai|if|target|predict|should|how|cach|the nao|can dat)\b/.test(q)&&/\bgpa\b/.test(q)&&/\b(bao nhieu|hien tai|current|what is|calculate|tinh|my|cua)\b/.test(q)&&!actionWords.test(q.replace(/\btao\b/g,''))){
   return s.gpa===null?(vi?'Chưa có môn nào có điểm hợp lệ để tính GPA.':'There are no graded courses yet.'):(vi?'GPA hiện tại: ':'Current weighted GPA: ')+s.gpa.toFixed(2)+'/4.00. '+(vi?'Tính theo điểm × tín chỉ, không tính môn chưa có điểm.':'Calculated from grade × credits, excluding ungraded courses.');
 }
 const requested=queryDates(prompt,c.today);
 if(!requested.length&&unfilteredTaskCount(q.replace(/[?!.,;:]+$/,'').trim())&&!/\bare due\b/.test(q)){
  const pending=/\b(?:chua hoan thanh|unfinished|pending)\b/.test(q),count=pending?s.pending:s.taskCount;
  return vi?'Bạn có '+count+(pending?' task chưa hoàn thành.':' task trong workspace.'):'You have '+count+(pending?' unfinished tasks.':' tasks in your workspace.');
 }
 if(requested.length===1&&unfilteredTaskCount(q.replace(/[?!.,;:]+$/,'').replace(DATE_WORDS,' ').replace(/\s+/g,' ').trim())){
  if(requested[0]===c.today)return vi?'Hôm nay có '+s.dueToday+' task chưa hoàn thành đến hạn; '+s.overdue+' task quá hạn.':'There are '+s.dueToday+' unfinished tasks due today and '+s.overdue+' overdue tasks.';
  const row=c.calendar?.find(r=>r.date===requested[0]);
  if(Number.isInteger(row?.open))return vi?'Ngày '+requested[0]+' có '+row.open+' task chưa hoàn thành đến hạn.':'There are '+row.open+' unfinished tasks due on '+requested[0]+'.';
 }
 if(/\b(bao lau|bao nhieu (?:gio|phut)|how (?:long|many (?:hours|minutes)))\b/.test(q)&&/\b(hoc|study|studied)\b/.test(q)&&!/\b(nen|can|phai|should|will|plan|du kien)\b/.test(q)){
  const mins=/\b(hom nay|today)\b/.test(q)?s.studyMinutesToday:/\b(7 ngay|tuan qua|last 7 days|last week)\b/.test(q)?s.studyMinutes7:/\b(30 ngay|thang qua|last 30 days)\b/.test(q)?s.studyMinutes30:null;
  if(mins!==null)return vi?'Thời gian học đã ghi nhận: '+mins+' phút ('+(mins/60).toFixed(2)+' giờ).':'Recorded study time: '+mins+' minutes ('+(mins/60).toFixed(2)+' hours).';
 }
 return null;
}

export function workspaceAnswer(prompt,state,ctx){
 const follow=workspaceDateQuestion(prompt,ctx.history,ctx.today);
 const resolved=follow?.kind==='task-list'?follow.query:prompt;
 const q=fold(resolved),read=routeIntent(prompt,ctx.history);
 if(read.kind!=='read'||/\b(neu|gia su|if|du kien|muc tieu)\b/.test(q))return null;
 const fact=deterministicAnswer(prompt,ctx);if(fact)return fact;
 const vi=/[ăâđêôơưÀ-ỹ]/u.test(prompt)||/\b(tao|toi|minh|hom nay|bai tap|liet ke|ngay mai|hom qua|ngay kia|thi sao)\b/.test(fold(prompt));
 const courseName=id=>state.courses.find(c=>c.id===id)?.name||'General';
 const explicitList=/\b(liet ke|danh sach|xem tat ca|show (?:me )?all|list|what (?:tasks|courses))\b/.test(q);
 const dates=queryDates(resolved,ctx.today);
 const taskQuery=/\b(task|tasks|bai tap|cong viec|nhiem vu)\b/.test(q);
 const asksToday=follow?.kind==='task-list'||/\b(hom nay|ngay mai|ngay kia|today|tomorrow|ngay \d)\b/.test(q);
 if(taskQuery&&(explicitList||asksToday)&&!/\b(bao nhieu|how many|nen|uu tien|sap xep|phan tich|analysis|why)\b/.test(q)){
  const finished=/\b(da hoan thanh|da lam|completed|finished)\b/.test(q);
  let rows=state.tasks.filter(t=>!dates.length||dates.includes(finished?t.completedAt:t.date));
  const matches=state.courses.filter(c=>fold(c.name).length>2&&q.includes(fold(c.name))||c.code&&q.includes(fold(c.code))||words(c.name).some(w=>w.length>=5&&words(q).includes(w)&&!['course','applications','systems','information','visualization'].includes(w)));
  if(matches.length===1)rows=rows.filter(t=>t.courseId===matches[0].id);else if(matches.length>1||/\b(mon|course|subject)\b/.test(q)&&!matches.length)return null;
  if(/\b(qua han|overdue)\b/.test(q))rows=rows.filter(t=>!t.done&&t.date&&t.date<ctx.today);
  else if(finished)rows=rows.filter(t=>t.done);
  else if(!/\b(tat ca|all)\b/.test(q))rows=rows.filter(t=>!t.done);
  rows=[...rows].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
  return (vi?'Tìm thấy ':'Found ')+rows.length+(vi?' công việc.':' tasks.')+(rows.length?'\n'+rows.slice(0,35).map(t=>'• '+t.title+' | '+courseName(t.courseId)+' | '+(t.date||'—')+' | '+(t.done?'✓':t.priority||'medium')).join('\n'):'')+(rows.length>35?(vi?'\nXem Tasks để xem toàn bộ.':'\nSee Tasks for the full list.'):'');
 }
 if(explicitList&&/\b(mon hoc|courses|subjects)\b/.test(q)){
  return (vi?'Có ':'There are ')+state.courses.length+(vi?' môn học.':' courses.')+'\n'+state.courses.slice(0,35).map(c=>'• '+c.name+' | '+c.credits+' credits | '+(c.grade==null?'—':Number(c.grade).toFixed(2)+'/4')).join('\n');
 }
 if(explicitList&&/\b(tai lieu|materials|documents)\b/.test(q)){
  return (vi?'Có ':'There are ')+state.docs.length+(vi?' tài liệu.':' materials.')+'\n'+state.docs.slice(0,35).map(d=>'• '+d.title+' | '+courseName(d.courseId)+' | '+d.text.length+' characters').join('\n');
 }
 return null;
}
const has=(o,k)=>Object.hasOwn(o,k);
const only=(obj,fields)=>Object.fromEntries(fields.filter(k=>has(obj,k)).map(k=>[k,obj[k]]));
function taskFields(a,ctx,partial=false){
 const b={};if(!partial||has(a,'title')){b.title=text(a.title,140);if(!b.title)return null}
 if(has(a,'courseId')){if(a.courseId!==''&&!ctx.courses.some(c=>c.id===a.courseId))return null;b.courseId=a.courseId}else if(!partial)b.courseId='';
 if(has(a,'date')){if(a.date!==''&&!valDate(a.date))return null;b.date=a.date}else if(!partial)b.date='';
 if(has(a,'priority')){if(!priority(a.priority))return null;b.priority=a.priority}else if(!partial)b.priority='medium';
 if(has(a,'minutes')){if(num(a.minutes,0,480)===null)return null;b.minutes=a.minutes}else if(!partial)b.minutes=30;
 return b;
}
function courseFields(a,partial=false){const b={};if(!partial||has(a,'courseName')){b.courseName=text(a.courseName,100);if(!b.courseName)return null}if(has(a,'code'))b.code=text(a.code,16);else if(!partial)b.code='';if(!partial||has(a,'credits')){b.credits=int(a.credits,1,30);if(b.credits===null)return null}if(has(a,'grade')){if(a.grade!==null&&num(a.grade,0,4)===null)return null;b.grade=a.grade}else if(!partial)b.grade=null;return b}
function docFields(a,ctx,partial=false){const b={};if(!partial||has(a,'title')){b.title=text(a.title,120);if(!b.title)return null}if(!partial||has(a,'text')){b.text=text(a.text,100000);if(!b.text)return null}if(has(a,'courseId')){if(a.courseId!==''&&!ctx.courses.some(c=>c.id===a.courseId))return null;b.courseId=a.courseId}else if(!partial)b.courseId='';return b}
const pick=(arr,x)=>arr.find(r=>r.id===x);
function quizRows(a){return list(a.questions,12).map(q=>{const question=text(q.question,350),options=Array.isArray(q.options)?[...new Set(q.options.map(o=>text(o,180)).filter(Boolean))].slice(0,6):[],answer=text(q.answer,180);return question&&options.length>=2&&options.includes(answer)?{question,options,answer,source:text(q.source,120)||'AI-generated (verify)'}:null}).filter(Boolean)}
function flashRows(a){return list(a.cards,20).map(q=>({question:text(q.question,350),answer:text(q.answer,500),source:text(q.source,120)||'AI-generated (verify)'})).filter(q=>q.question&&q.answer)}
export function validateAction(name,a,ctx){
 if(!a||typeof a!=='object'||Array.isArray(a)||!ctx)return null;
 let b;
 switch(name){
  case 'create_task':b=taskFields(a,ctx);break;
  case 'edit_task':if(!pick(ctx.tasks,a.taskId))return null;b=taskFields(a,ctx,true);if(!b||!Object.keys(b).length)return null;b.taskId=a.taskId;break;
  case 'set_task_status':if(!pick(ctx.tasks,a.taskId)||typeof a.done!=='boolean')return null;b={taskId:a.taskId,done:a.done};break;
  case 'remove_task':if(!pick(ctx.tasks,a.taskId))return null;b={taskId:a.taskId};break;
  case 'reschedule_day':if(!valDate(a.fromDate)||!valDate(a.toDate)||a.fromDate===a.toDate||a.courseId&& !pick(ctx.courses,a.courseId))return null;b={fromDate:a.fromDate,toDate:a.toDate,courseId:a.courseId||''};break;
  case 'create_course':b=courseFields(a);break;
  case 'edit_course':if(!pick(ctx.courses,a.courseId))return null;b=courseFields(a,true);if(!b||!Object.keys(b).length)return null;b.courseId=a.courseId;break;
  case 'remove_course':if(!pick(ctx.courses,a.courseId))return null;b={courseId:a.courseId};break;
  case 'create_study_plan':if(!text(a.topic,90)||!valDate(a.deadline)||a.deadline<ctx.today||num(a.minutes,15,480)===null||a.courseId&&!pick(ctx.courses,a.courseId))return null;b={topic:text(a.topic,90),deadline:a.deadline,minutes:a.minutes,courseId:a.courseId||''};break;
  case 'add_material':b=docFields(a,ctx);break;
  case 'edit_material':if(!pick(ctx.materials,a.materialId))return null;b=docFields(a,ctx,true);if(!b||!Object.keys(b).length)return null;b.materialId=a.materialId;break;
  case 'remove_material':if(!pick(ctx.materials,a.materialId))return null;b={materialId:a.materialId};break;
  case 'create_practice':{const questions=quizRows(a);if(!questions.length)return null;b={questions};break}
  case 'create_flashcards':{const cards=flashRows(a);if(!cards.length)return null;b={cards};break}
  case 'generate_from_material':if(!pick(ctx.materials,a.materialId)||int(a.count,1,12)===null||!['quiz','flashcards','both'].includes(a.kind))return null;b={materialId:a.materialId,count:a.count,kind:a.kind};break;
  case 'log_study_time':if(!valDate(a.date)||a.date>ctx.today||num(a.minutes,1,480)===null)return null;b={date:a.date,minutes:a.minutes};break;
  case 'open_page':if(!Object.hasOwn(PAGES,a.page))return null;b={page:a.page};break;
  case 'set_theme':if(!['dark','light'].includes(a.theme))return null;b={theme:a.theme};break;
  case 'export_backup':b={};break;
  default:return null;
 }
 return b?{name,...b}:null;
}
const stateContext=(s,today)=>({today,courses:s.courses,tasks:s.tasks,materials:s.docs});
const str=v=>JSON.stringify(v);
const fmtChange=(old,patch)=>Object.entries(patch).map(([k,v])=>k+': '+String(old[k]??'—')+' → '+String(v??'—')).join(' | ');
function planSessions(state,a,today){
 const days=daysBetween(today,a.deadline)+1;
 const count=Math.min(21,days);
 const schedule=Array.from({length:count},(_,i)=>addDays(today,count===1?0:Math.round(i*(days-1)/(count-1))));
 const phases=['Review fundamentals','Practice key concepts','Apply knowledge to exercises','Identify weak areas','Active recall and self-test','Review mistakes'];
 let items=[];
 for(const [i,date] of schedule.entries()){
   const booked=state.tasks.filter(t=>!t.done&&t.date===date).reduce((n,t)=>n+(Number(t.minutes)||0),0);
   const minutes=Math.max(0,a.minutes-booked);
   if(minutes>=15)items.push({title:a.topic+' — '+(date===a.deadline?'Final recap':phases[i%phases.length]),date,minutes,priority:date===a.deadline?'high':'medium',courseId:a.courseId});
 }
 return {items,skipped:schedule.length-items.length};
}
export function prepareAction(raw,state,today=dateKey()){
 const a=validateAction(raw?.name,raw,stateContext(state,today));if(!a)throw Error('Invalid or outdated action. Ask again using current workspace data.');
 const patch=(keys)=>only(a,keys),task=()=>pick(state.tasks,a.taskId),course=()=>pick(state.courses,a.courseId),doc=()=>pick(state.docs,a.materialId);
 let detail='',signature='',effect=null;
 switch(a.name){
  case 'create_task':detail=a.title+' · '+(a.date||'No date')+' · '+a.minutes+' min · '+a.priority+(a.courseId?' · '+course().name:'');signature=str([a,course()?.name]);break;
  case 'edit_task':{const p=patch(['title','courseId','date','priority','minutes']);const old={...task()};if(has(p,'courseId')){old.courseId=state.courses.find(c=>c.id===old.courseId)?.name||'General';p.courseId=state.courses.find(c=>c.id===p.courseId)?.name||'General'}detail=task().title+' | '+fmtChange(old,p);signature=str([task(),p,course()?.name]);break}
  case 'set_task_status':detail=task().title+' → '+(a.done?'Completed':'To do');signature=str(task());break;
  case 'remove_task':detail='Remove '+task().title+' and its linked study log';signature=str(task());break;
  case 'reschedule_day':{const rows=state.tasks.filter(t=>!t.done&&t.date===a.fromDate&&(!a.courseId||t.courseId===a.courseId));if(!rows.length)throw Error('No pending tasks match that date/course.');detail=rows.length+' pending task(s): '+a.fromDate+' → '+a.toDate+'\n'+rows.map(t=>'• '+t.title).join('\n');signature=str(rows);effect=rows.map(t=>t.id);break}
  case 'create_course':if(state.courses.some(c=>fold(c.name)===fold(a.courseName)||a.code&&fold(c.code)===fold(a.code)))throw Error('A matching course already exists. Edit it instead.');detail=a.courseName+' · '+a.credits+' credits · grade '+(a.grade??'not graded');signature=str(a);break;
  case 'edit_course':{const p=patch(['code','credits','grade']);if(has(a,'courseName'))p.name=a.courseName;if(state.courses.some(c=>c.id!==a.courseId&&(p.name&&fold(c.name)===fold(p.name)||p.code&&fold(c.code)===fold(p.code))))throw Error('Another course already uses that name or code.');detail=course().name+' | '+fmtChange(course(),p);signature=str(course());break}
  case 'remove_course':detail='Unlink '+course().name+' from '+state.tasks.filter(t=>t.courseId===a.courseId).length+' tasks and '+state.docs.filter(d=>d.courseId===a.courseId).length+' materials; keep those records.';signature=str([course(),state.tasks.filter(t=>t.courseId===a.courseId).map(t=>t.id),state.docs.filter(d=>d.courseId===a.courseId).map(d=>d.id)]);break;
  case 'create_study_plan':{const p=planSessions(state,a,today);if(!p.items.length)throw Error('No free study capacity within the given daily budget. Increase minutes or reschedule existing tasks.');detail=a.topic+' · '+p.items.length+' sessions · '+a.deadline+(p.skipped?' · '+p.skipped+' full day(s) skipped':'')+'\n'+p.items.map(t=>t.date+' · '+t.minutes+' min · '+t.title).join('\n');signature=str(p);effect=p.items;break}
  case 'add_material':detail=a.title+' · '+a.text.length+' characters\n'+a.text.slice(0,500)+(a.text.length>500?'…':'');signature=str([a,course()?.name]);break;
  case 'edit_material':detail=doc().title+' | '+fmtChange(doc(),patch(['title','courseId']))+(has(a,'text')?'\nReplace text ('+a.text.length+' characters): '+a.text.slice(0,500):'');signature=str(doc());break;
  case 'remove_material':detail='Remove '+doc().title+' ('+doc().text.length+' characters)';signature=str(doc());break;
  case 'create_practice':detail='Replace current quiz with '+a.questions.length+' question(s); review history retained.\n'+a.questions.map(q=>'• '+q.question).join('\n');signature=str(state.quiz);break;
  case 'create_flashcards':detail='Replace current flashcards with '+a.cards.length+' card(s); review history retained.\n'+a.cards.map(q=>'• '+q.question).join('\n');signature=str(state.flashcards);break;
  case 'generate_from_material':{detail='Generate '+a.kind+' from '+doc().title+' (up to '+a.count+'); replace selected practice set(s).';signature=str([doc(),a.kind!=='flashcards'?state.quiz:null,a.kind!=='quiz'?state.flashcards:null]);const quiz=a.kind!=='flashcards'?makeQuiz(doc(),a.count):null,flashcards=a.kind!=='quiz'?makeFlashcards(doc(),a.count):null;if(quiz&&!quiz.length||flashcards&&!flashcards.length)throw Error('Not enough source text to create this practice set.');effect={quiz,flashcards};break}
  case 'log_study_time':detail=a.date+' · '+a.minutes+' minutes (manual entry)';signature=str(a);break;
  case 'open_page':detail=PAGES[a.page];signature=str(a);break;
  case 'set_theme':detail='Switch to '+a.theme+' mode';signature=str([state.theme,a.theme]);break;
  case 'export_backup':detail='Download a JSON backup of the current local workspace';signature=str(a);break;
 }
 // Bind the exact normalized proposal as well as the relevant workspace snapshot.
 return {action:a,detail,signature:str([a,signature]),effect};
}
export function applyWorkspaceAction(raw,state,expected,today=dateKey()){
 const p=prepareAction(raw,state,today);if(expected!==p.signature)throw Error('Workspace or proposal changed since preview. Ask the assistant to regenerate it.');
 const a=p.action,s=structuredClone(state),task=()=>pick(s.tasks,a.taskId),course=()=>pick(s.courses,a.courseId),doc=()=>pick(s.docs,a.materialId);
 const patch=keys=>only(a,keys);let navigate=null,exportBackup=false,resetQuiz=false,resetFlash=false;
 switch(a.name){
  case 'create_task':s.tasks.push(makeTask(a));break;
  case 'edit_task':{const t=task();Object.assign(t,patch(['title','courseId','date','priority','minutes']));if(t.done){s.studyLog=s.studyLog.filter(l=>l.taskId!==t.id);if(t.minutes)s.studyLog.push({date:t.completedAt||today,minutes:t.minutes,taskId:t.id})}break}
  case 'set_task_status':if(task().done!==a.done)completeTask(s,a.taskId,today);break;
  case 'remove_task':s.tasks=s.tasks.filter(t=>t.id!==a.taskId);s.studyLog=s.studyLog.filter(l=>l.taskId!==a.taskId);break;
  case 'reschedule_day':s.tasks.forEach(t=>{if(p.effect.includes(t.id))t.date=a.toDate});break;
  case 'create_course':s.courses.push({id:newId(),name:a.courseName,...patch(['code','credits','grade']),color:COLORS[s.courses.length%COLORS.length]});break;
  case 'edit_course':{Object.assign(course(),patch(['code','credits','grade']));if(has(a,'courseName'))course().name=a.courseName;break}
  case 'remove_course':s.courses=s.courses.filter(c=>c.id!==a.courseId);[...s.tasks,...s.docs].forEach(x=>{if(x.courseId===a.courseId)x.courseId=''});break;
  case 'create_study_plan':s.tasks.push(...p.effect.map(makeTask));break;
  case 'add_material':s.docs.push({id:newId(),...patch(['title','text','courseId']),createdAt:today});break;
  case 'edit_material':Object.assign(doc(),patch(['title','text','courseId']));break;
  case 'remove_material':s.docs=s.docs.filter(d=>d.id!==a.materialId);break;
  case 'create_practice':s.quiz=a.questions.map(q=>({...q,id:newId()}));resetQuiz=true;break;
  case 'create_flashcards':s.flashcards=a.cards.map(c=>({...c,id:newId()}));resetFlash=true;break;
  case 'generate_from_material':if(p.effect.quiz){s.quiz=p.effect.quiz;resetQuiz=true}if(p.effect.flashcards){s.flashcards=p.effect.flashcards;resetFlash=true}break;
  case 'log_study_time':s.studyLog.push({date:a.date,minutes:a.minutes});break;
  case 'open_page':navigate=a.page;break;
  case 'set_theme':s.theme=a.theme;break;
  case 'export_backup':exportBackup=true;break;
 }
 return {state:s,navigate,exportBackup,resetQuiz,resetFlash};
}
export function recordPractice(state,kind,item,selected,correct,now=new Date().toISOString()){
 if(!item||!['quiz','flashcard'].includes(kind))return;
 state.practiceHistory=[...(state.practiceHistory||[]),{kind,question:text(item.question,350),source:text(item.source,120),selected:text(selected,180),answer:text(item.answer,180),correct:correct===true,date:now}].slice(-1000);
}
