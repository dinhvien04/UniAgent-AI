// Local-first learning intelligence. Pure read-only computations over workspace v1.
// No provider, clock, random IDs, storage mutation or inferred personal records.
// See docs/WORKLOG-AI.md for the UI contract and the meaning of every estimate.
export const STUDY_INTELLIGENCE_VERSION=2;
const DAY=86400000, MAX_ROWS=1000, MAX_HORIZON=90;
const INTERVALS=[1,3,7,14,30,60,90];
const PRIORITY={low:1,medium:2,high:3};
const DIFFICULTY={easy:1,medium:2,hard:3};
const CHUNK={easy:60,medium:40,hard:25,unknown:40};
const rows=v=>Array.isArray(v)?v.slice(0,MAX_ROWS):[];
const recentRows=v=>Array.isArray(v)?v.slice(-MAX_ROWS):[];
const own=(o,k)=>o!==null&&typeof o==='object'&&Object.hasOwn(o,k)?o[k]:undefined;
const str=(s,n)=>typeof s==='string'?s.trim().slice(0,n).normalize('NFC'):'';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const storedId=v=>typeof v==='string'&&v.trim()&&v.length<=256?v:'';
const enumValue=(o,v)=>typeof v==='string'&&Object.hasOwn(o,v);
const ratio=(a,b)=>b?a/b:null;
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
function shift(s,n){
 const value=new Date(Date.parse(s+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
 if(!day(value))throw RangeError('Date outside supported calendar range');
 return value;
}
const distance=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/DAY;
const requireToday=t=>{if(!day(t))throw TypeError('today must be a valid YYYY-MM-DD local date');return t;};
function numeric(v){
 if(typeof v==='number')return Number.isFinite(v)?v:null;
 if(typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v.trim()))return Number(v);
 return null;
}
function validMinutes(v,max,{zero=true}={}){
 const n=numeric(v);
 return Number.isFinite(n)&&(zero?n>=0:n>0)&&n<=max?n:null;
}
function countState(state){
 if(!state||typeof state!=='object'||Array.isArray(state))throw TypeError('workspace must be an object');
 return {
  truncated:['tasks','courses','docs','quiz','flashcards','studyLog','practiceHistory'].filter(k=>Array.isArray(state[k])&&state[k].length>MAX_ROWS),
  sample:state.sample===true
 };
}
function parseTasks(state){
 const seen=new Set(),tasks=[];let invalid=0;
 for(const t of rows(state.tasks)){
  const id=storedId(t?.id),title=str(t?.title,140);
  if(!id||!title||seen.has(id)||typeof t.done!=='boolean'){invalid++;continue;}
  // A malformed deadline is not an undated task: exclude it from planning.
  if(t.date!==''&&t.date!=null&&!day(t.date)){invalid++;continue;}
  seen.add(id);
  const estimate=validMinutes(t.minutes,480,{zero:false});
  tasks.push({id,title,courseId:storedId(t.courseId),deadline:t.date||null,
   priority:enumValue(PRIORITY,t.priority)?t.priority:'medium',
   difficulty:enumValue(DIFFICULTY,t.difficulty)?t.difficulty:'unknown',
   effortMinutes:estimate===null?null:Math.ceil(estimate),
   done:t.done,completedAt:day(t.completedAt)?t.completedAt:null});
 }
 return {tasks,invalid};
}
function parseLogs(state,today){
 const byDate=new Map(),linked=new Set();let invalid=0,duplicates=0;
 for(const l of recentRows(state.studyLog)){
  const date=l?.date,minutes=validMinutes(l?.minutes,1440,{zero:false});
  if(!day(date)||date>today||minutes===null){invalid++;continue;}
  // A linked completion log is owned by one task. Manual time entries are independent.
  const id=storedId(l.taskId);
  if(id&&linked.has(id)){duplicates++;continue;}
  if(id)linked.add(id);
  byDate.set(date,(byDate.get(date)||0)+minutes);
 }
 return {byDate,invalid,duplicates};
}
function dayFormatter(timeZone){
 // Explicit time zone: the UI supplies the student's local IANA zone.
 return new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
}
function eventTime(value,formatter){
 if(day(value))return {date:value,ms:Date.parse(value+'T00:00:00Z')};
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!day(value.slice(0,10)))return null;
 const ms=Date.parse(value);
 if(!Number.isFinite(ms)||!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value.slice(11,19)))return null;
 const p=Object.fromEntries(formatter.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
 const date=p.year.padStart(4,'0')+'-'+p.month+'-'+p.day;
 return day(date)?{date,ms}:null;
}
function identity(kind,item){
 const question=str(item?.question,350),answer=str(item?.answer,180),source=str(item?.source,120);
 if(!question||!answer)return null;
 // Exact NFC text, kind and source; never fuzzy-match unrelated cards or conflate quiz with recall.
 return {key:JSON.stringify([kind,source,question,answer]),question,answer,source};
}
const historyBoundary=item=>[['question',350],['answer',180],['source',120]].some(([k,max])=>typeof item?.[k]==='string'&&item[k].trim().length>=max);
function parseAttempts(state,today,timeZone){
 const formatter=dayFormatter(timeZone),attempts=[];let invalid=0;
 for(const [index,a] of recentRows(state.practiceHistory).entries()){
  const time=eventTime(a?.date,formatter);
  const item=identity(a?.kind,a);
  if(!time||time.date>today||!item||!['quiz','flashcard'].includes(a.kind)||typeof a.correct!=='boolean'){
   invalid++;continue;
  }
  attempts.push({...item,...time,kind:a.kind,correct:a.correct,index,identityBoundary:historyBoundary(a),sourceBoundary:typeof a.source==='string'&&a.source.trim().length>=120});
 }
 // Sort timestamps within a calendar day; old date-only records retain relative import order.
 attempts.sort((a,b)=>cmp(a.date,b.date)||a.ms-b.ms||a.index-b.index);
 return {attempts,invalid};
}
function dailyEvidence(attempts){
 const grouped=new Map();
 for(const a of attempts){
  const key=JSON.stringify([a.key,a.date]);
  const old=grouped.get(key);
  if(old){old.attempts++;old.correct+=Number(a.correct);old.failed||=!a.correct;old.lastCorrect=a.correct;}
  else grouped.set(key,{key:a.key,kind:a.kind,source:a.source,date:a.date,attempts:1,correct:Number(a.correct),failed:!a.correct,lastCorrect:a.correct});
 }
 return [...grouped.values()];
}
function countAttempts(attempts){
 const total=attempts.length,correct=attempts.filter(a=>a.correct).length;
 return {attempts:total,correct,incorrect:total-correct,accuracy:ratio(correct,total)};
}
function sourceLinks(state){
 // A truncated collection, duplicate ID/title or history-length boundary
 // cannot establish a unique subject/material relationship.
 if((state.docs?.length||0)>MAX_ROWS||(state.courses?.length||0)>MAX_ROWS)return new Map();
 const docs=new Map(),courses=new Map(),materialIds=new Map();
 for(const c of rows(state.courses)){
  const id=storedId(c?.id);if(id)courses.set(id,(courses.get(id)||0)+1);
 }
 for(const d of rows(state.docs)){
  const id=storedId(d?.id),title=str(d?.title,120);
  if(id)materialIds.set(id,(materialIds.get(id)||0)+1);
  if(!title)continue;
  const matches=docs.get(title)||[];
  matches.push({materialId:id,courseId:storedId(d.courseId),boundary:d.title.trim().length>=120});docs.set(title,matches);
 }
 return new Map([...docs].flatMap(([title,matches])=>{
  const m=matches[0];
  return matches.length===1&&!m.boundary&&materialIds.get(m.materialId)===1?[[title,{materialId:m.materialId,courseId:courses.get(m.courseId)===1?m.courseId:null}]]:[];
 }));
}
function sourceCourseMap(state){return new Map([...sourceLinks(state)].map(([source,link])=>[source,link.courseId]));}
function weaknessesFrom(state,attempts,today,windowDays){
 const from=shift(today,1-windowDays),recent=attempts.filter(a=>a.date>=from);
 const evidence=dailyEvidence(recent),bySource=new Map(),links=sourceCourseMap(state);
 for(const a of recent){
  const group=bySource.get(a.source)||{attempts:[],evidence:[]};
  group.attempts.push(a);bySource.set(a.source,group);
 }
 for(const e of evidence)bySource.get(e.source).evidence.push(e);
 const sources=[...bySource].map(([source,g])=>{
  const observations=g.evidence.length,failed=g.evidence.filter(e=>e.failed).length;
  const errorRate=ratio(failed,observations);
  return {source,courseId:links.get(source)||null,...countAttempts(g.attempts),
   quiz:countAttempts(g.attempts.filter(a=>a.kind==='quiz')),
   flashcard:countAttempts(g.attempts.filter(a=>a.kind==='flashcard')),
   observations,failedObservations:failed,errorRate,distinctItems:new Set(g.evidence.map(e=>e.key)).size,
   activeDays:new Set(g.evidence.map(e=>e.date)).size,
   signal:observations<3?'limited-evidence':errorRate>=.4?'needs-review':errorRate>0?'watch':'no-recent-errors'};
 }).sort((a,b)=>Number(b.signal==='needs-review')-Number(a.signal==='needs-review')||b.errorRate-a.errorRate||b.observations-a.observations||cmp(a.source,b.source));
 return {from,to:today,windowDays,...countAttempts(recent),observations:evidence.length,sources};
}
export function analyzeWeaknesses(state,{today,timeZone='UTC',windowDays=30}={}){
 requireToday(today);const data=countState(state);
 if(!Number.isInteger(windowDays)||windowDays<1||windowDays>90)throw RangeError('windowDays must be 1–90');
 const parsed=parseAttempts(state,today,timeZone);
 return {version:STUDY_INTELLIGENCE_VERSION,sample:data.sample,...weaknessesFrom(state,parsed.attempts,today,windowDays),invalidAttempts:parsed.invalid,truncated:data.truncated};
}
// Confidence is an evidence threshold, not an exam prediction or a probability
// of mastery. Quiz observations and self-ratings are never pooled here.
function evidenceMetrics(attempts,minItems){
 const all=dailyEvidence(attempts),observations=all.length,failed=all.filter(e=>e.failed).length;
 const activeDays=new Set(all.map(e=>e.date)).size,distinctItems=new Set(all.map(e=>e.key)).size;
 const errorRate=ratio(failed,observations);
 const sufficient=activeDays>=3&&distinctItems>=minItems&&observations>=3;
 const signal=!sufficient?'insufficient-evidence':errorRate>=.4?'needs-relearning':failed?'mixed-evidence':'consistent-success';
 return {...countAttempts(attempts),observations,failedObservations:failed,activeDays,distinctItems,errorRate,signal};
}
function learningProfileFrom(state,attempts,reviews,today,windowDays){
 const from=shift(today,1-windowDays),recent=attempts.filter(a=>a.date>=from),links=sourceLinks(state);
 const bySource=new Map(),byCourse=new Map(),byItem=new Map(),current=new Map(reviews.items.map(i=>[i.key,i]));
 for(const a of recent)if(a.sourceBoundary)links.delete(a.source);
 const group=(map,key,value)=>{const list=map.get(key)||[];list.push(value);map.set(key,list);};
 for(const a of recent){
  group(bySource,a.source,a);group(byItem,a.key,a);
  const courseId=links.get(a.source)?.courseId;
  if(courseId)group(byCourse,courseId,a);
 }
 const measures=group=>({
  quiz:evidenceMetrics(group.filter(a=>a.kind==='quiz'),2),
  flashcards:evidenceMetrics(group.filter(a=>a.kind==='flashcard'),2)
 });
 const sourceRows=[...bySource].map(([source,group])=>({source,materialId:links.get(source)?.materialId||null,
  courseId:links.get(source)?.courseId||null,...measures(group)})).sort((a,b)=>cmp(a.source,b.source));
 const idCounts=new Map();
 for(const c of rows(state.courses)){const id=storedId(c?.id);if(id)idCounts.set(id,(idCounts.get(id)||0)+1);}
 const courseRows=rows(state.courses).flatMap(c=>{
  const courseId=storedId(c?.id),name=str(c?.name,100),grade=numeric(c?.grade);
  if(!courseId||!name||idCounts.get(courseId)!==1)return [];
  return [{courseId,name,recordedGrade:grade!==null&&grade>=0&&grade<=4?grade:null,
   ...measures(byCourse.get(courseId)||[])}];
 }).sort((a,b)=>cmp(a.courseId,b.courseId));
 const itemRows=[...byItem].map(([key,group])=>{
  const a=group[0],active=current.get(key),metric=evidenceMetrics(group,1),identityBoundary=group.some(x=>x.identityBoundary);
  if(identityBoundary||active?.identityQuality==='duplicate-history-text')metric.signal='insufficient-evidence';
  // The review key is local-only. A historical item can suggest revisiting an
  // exactly matched material, but is never presented as an available card.
  return {key,kind:a.kind,source:a.source,question:a.question,materialId:links.get(a.source)?.materialId||null,
   courseId:links.get(a.source)?.courseId||null,identityQuality:identityBoundary?'truncated-unmatched':active?.identityQuality||'history-text-only',
   item:!identityBoundary&&active?.identityQuality==='exact-history-text'&&!((state[a.kind==='quiz'?'quiz':'flashcards']?.length||0)>MAX_ROWS)?{kind:active.kind,index:active.index,itemId:active.itemId,key}:null,
   lastReviewed:group.at(-1).date,lastCorrect:group.at(-1).correct,evidence:metric};
 }).sort((a,b)=>b.evidence.failedObservations-a.evidence.failedObservations||cmp(a.key,b.key));
 const strengths=[],weaknesses=[];
 for(const [scope,items] of [['course',courseRows],['source',sourceRows]]){
  for(const row of items.filter(row=>scope!=='source'||row.source))for(const [kind,metric] of [['quiz',row.quiz],['flashcard',row.flashcards]]){
   const evidence={scope,kind,courseId:row.courseId,...(scope==='source'?{source:row.source,materialId:row.materialId}:{}),...metric};
   if(metric.signal==='consistent-success')strengths.push(evidence);
   else if(metric.signal==='needs-relearning')weaknesses.push(evidence);
  }
 }
 for(const row of itemRows){
  const entry={scope:'item',kind:row.kind,key:row.key,source:row.source,courseId:row.courseId,materialId:row.materialId,...row.evidence};
  if(row.evidence.signal==='consistent-success')strengths.push(entry);
  else if(row.evidence.signal==='needs-relearning')weaknesses.push(entry);
 }
 return {from,to:today,windowDays,courses:courseRows,sources:sourceRows,items:itemRows,strengths,weaknesses};
}
export function analyzeLearningProfile(state,{today,timeZone='UTC',windowDays=30}={}){
 requireToday(today);const data=countState(state);
 if(!Number.isInteger(windowDays)||windowDays<1||windowDays>90)throw RangeError('windowDays must be 1–90');
 const parsed=parseAttempts(state,today,timeZone),reviews=reviewsFrom(state,parsed.attempts,today,['flashcard','quiz']);
 return {version:STUDY_INTELLIGENCE_VERSION,sample:data.sample,...learningProfileFrom(state,parsed.attempts,reviews,today,windowDays),
  invalidAttempts:parsed.invalid,truncated:data.truncated};
}
function replayReview(evidence){
 let dueDate=null,streak=0,stage=-1,intervalDays=0,lapses=0,lastReviewed=null,lastCorrect=null;
 let intervalReason='new-item',recentFailedDays=0;
 for(const [index,e] of evidence.entries()){
  recentFailedDays=evidence.slice(Math.max(0,index-4),index+1).filter(x=>x.failed).length;
  lastReviewed=e.date;lastCorrect=e.lastCorrect;
  if(e.failed){
   // A failed day resets the interval. Same-day successful relearning may make
   // tomorrow the next review, but can never accelerate the interval.
   lapses++;streak=0;stage=-1;intervalDays=e.lastCorrect?1:0;
   dueDate=shift(e.date,intervalDays);intervalReason=e.lastCorrect?'same-day-relearning':'failed-review';continue;
  }
  // Early reviews are useful but cannot artificially advance the schedule.
  if(dueDate!==null&&e.date<dueDate)continue;
  streak++;stage=Math.min(streak-1,INTERVALS.length-1);
  const next=INTERVALS[stage];
  // Repeated errors in the last five observed days keep intervals short;
  // avoid jumping several steps after the error window rolls out.
  const cap=recentFailedDays>=2?3:90;
  const recoveryCap=lapses&&intervalDays>0?Math.max(3,intervalDays*2+1):90;
  intervalDays=Math.min(next,cap,recoveryCap);
  intervalReason=intervalDays<next?'repeat-lapse-cap':'spaced-success';
  dueDate=shift(e.date,intervalDays);
 }
 return {dueDate,intervalDays,successfulSpacedReviews:streak,spacingLevel:stage+1,lapses,lastReviewed,lastCorrect,intervalReason,recentFailedDays};
}
function reviewsFrom(state,attempts,today,kinds){
 const byKey=new Map();
 for(const e of dailyEvidence(attempts.filter(a=>!a.identityBoundary))){
  const group=byKey.get(e.key)||[];group.push(e);byKey.set(e.key,group);
 }
 const items=[],seen=new Map();let invalidItems=0,duplicateItems=0,truncatedItems=0;
 for(const kind of kinds){
  for(const [index,item] of rows(kind==='quiz'?state.quiz:state.flashcards).entries()){
   const id=identity(kind,item);
   if(!id){invalidItems++;continue;}
   // History records truncate fields. Do not falsely attach truncated previous
   // answers to a longer current item; request a stable ID in future integrations.
   const tooLong=historyBoundary(item);
   if(tooLong){truncatedItems++;id.key=JSON.stringify([kind,'truncated-unmatched',index,storedId(item.id)]);}
   if(seen.has(id.key)){duplicateItems++;seen.get(id.key).identityQuality='duplicate-history-text';continue;}
   const history=tooLong?[]:byKey.get(id.key)||[];
   const r=replayReview(history),dueDate=r.dueDate||today;
   const status=!r.lastReviewed?'new':dueDate<today?'overdue':dueDate===today?'due':'scheduled';
   const entry={...id,kind,itemId:storedId(item.id)||null,index,...r,dueDate,status,
    identityQuality:tooLong?'truncated-unmatched':'exact-history-text',
    overdueDays:Math.max(0,distance(dueDate,today)),observedDays:history.length,
    reviewPriority:r.lastCorrect===false?'relearn':(r.recentFailedDays>=2||r.intervalReason==='same-day-relearning')?'reinforce':!r.lastReviewed?'new':'routine'};
   seen.set(id.key,entry);items.push(entry);
  }
 }
 const statusOrder={overdue:0,due:1,new:2,scheduled:3};
 const urgency={relearn:0,reinforce:1,routine:2,new:3};
 items.sort((a,b)=>Number(a.status==='scheduled')-Number(b.status==='scheduled')||
  (a.status!=='scheduled'&&b.status!=='scheduled'?urgency[a.reviewPriority]-urgency[b.reviewPriority]:0)||
  statusOrder[a.status]-statusOrder[b.status]||cmp(a.dueDate,b.dueDate)||b.lapses-a.lapses||cmp(a.key,b.key));
 return {items,due:items.filter(r=>r.status!=='scheduled'),counts:{
  total:items.length,new:items.filter(r=>r.status==='new').length,
  due:items.filter(r=>r.status==='due').length,overdue:items.filter(r=>r.status==='overdue').length,
  scheduled:items.filter(r=>r.status==='scheduled').length},invalidItems,duplicateItems,truncatedItems};
}
export function scheduleReviews(state,{today,timeZone='UTC',includeQuiz=true}={}){
 requireToday(today);const data=countState(state),parsed=parseAttempts(state,today,timeZone);
 return {version:STUDY_INTELLIGENCE_VERSION,sample:data.sample,today,
  ...reviewsFrom(state,parsed.attempts,today,includeQuiz?['flashcard','quiz']:['flashcard']),
  invalidAttempts:parsed.invalid,truncated:data.truncated};
}

function checkedBudget(value,label){
 if(value===null||value===undefined)return null;
 if(!Number.isInteger(value)||value<0||value>1440)throw RangeError(label+' must be an integer from 0 to 1440 or null');
 return value;
}
function budgetMap(v,label){
 if(v===undefined)return {};
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>366)throw TypeError(label+' must be a date map (max 366 entries)');
 for(const [k,n] of Object.entries(v)){if(!day(k))throw TypeError(label+' has an invalid date');if(n===undefined||label==='reservedByDate'&&n===null)throw TypeError(label+' has an invalid value');checkedBudget(n,label);}
 return v;
}
function checkedGoal(goal){
 if(goal===null||goal===undefined)return null;
 if(typeof goal!=='object'||Array.isArray(goal)||!day(goal.startDate)||!day(goal.deadline)||
  goal.startDate>goal.deadline||distance(goal.startDate,goal.deadline)>=90||
  !Number.isInteger(goal.minutes)||goal.minutes<1||goal.minutes>90*1440)throw RangeError('studyGoal must have startDate, deadline (max 90 days) and positive whole minutes');
 return {startDate:goal.startDate,deadline:goal.deadline,minutes:goal.minutes};
}
function planOptions({today,horizonDays=14,availability={},difficultyByTask={},reviewMinutesPerItem=null,timeZone='UTC',studyGoal=null}={}){
 requireToday(today);
 if(!Number.isInteger(horizonDays)||horizonDays<1||horizonDays>MAX_HORIZON)throw RangeError('horizonDays must be 1–90');
 if(!availability||typeof availability!=='object'||Array.isArray(availability))throw TypeError('availability must be an object');
 if(!difficultyByTask||typeof difficultyByTask!=='object'||Array.isArray(difficultyByTask)||Object.keys(difficultyByTask).length>MAX_ROWS||
  Object.values(difficultyByTask).some(d=>!enumValue(DIFFICULTY,d)))throw TypeError('difficultyByTask must map task IDs to easy, medium or hard');
 if(reviewMinutesPerItem!==null&&(!Number.isInteger(reviewMinutesPerItem)||reviewMinutesPerItem<1||reviewMinutesPerItem>60))throw RangeError('reviewMinutesPerItem must be 1–60 or null');
 const defaultMinutes=checkedBudget(availability.defaultMinutes,'defaultMinutes');
 const byDate=budgetMap(availability.byDate,'byDate'),reservedByDate=budgetMap(availability.reservedByDate,'reservedByDate');
 return {today,horizonDays,defaultMinutes,byDate,reservedByDate,difficultyByTask,reviewMinutesPerItem,timeZone,studyGoal:checkedGoal(studyGoal)};
}
const priorityRank=j=>PRIORITY[j.priority];
const difficultyRank=j=>DIFFICULTY[j.difficulty]||DIFFICULTY.medium;
const learningRank=j=>j.learningSignal==='needs-relearning'?2:j.learningSignal==='mixed-evidence'?1:0;
const learningOrder=(a,b)=>learningRank(b)-learningRank(a);
const deadlineOrder=(a,b)=>cmp(a.deadline,b.deadline)||priorityRank(b)-priorityRank(a)||learningOrder(a,b)||difficultyRank(b)-difficultyRank(a)||cmp(a.id,b.id);
const spareOrder=(a,b)=>priorityRank(b)-priorityRank(a)||Number(b.deadline!==null)-Number(a.deadline!==null)||learningOrder(a,b)||difficultyRank(b)-difficultyRank(a)||cmp(a.deadline||'9999-12-31',b.deadline||'9999-12-31')||cmp(a.id,b.id);
function planFrom(options,parsedTasks,logs,reviews,profile){
 const {today,horizonDays,defaultMinutes,byDate,reservedByDate,difficultyByTask,reviewMinutesPerItem}=options;
 const days=Array.from({length:horizonDays},(_,i)=>{
  const date=shift(today,i),available=Object.hasOwn(byDate,date)?byDate[date]:defaultMinutes;
  const reserved=own(reservedByDate,date)??0,logged=date===today?Math.ceil(logs.byDate.get(date)||0):0;
  const capacity=available===null?null:Math.max(0,available-reserved-logged);
  return {date,availableMinutes:available,reservedMinutes:reserved,loggedMinutes:logged,capacityMinutes:capacity,allocatedMinutes:0,freeMinutes:capacity,sessions:[]};
 });
 const last=days.at(-1).date,dayIndex=new Map(days.map((d,i)=>[d.date,i]));
 const prefix=[0],unknown=[0];for(const d of days){prefix.push(prefix.at(-1)+(d.capacityMinutes??0));unknown.push(unknown.at(-1)+Number(d.capacityMinutes===null));}
 const learning=new Map(profile.courses.map(c=>[c.courseId,c.quiz]));
 const jobs=parsedTasks.tasks.filter(t=>!t.done).map(t=>{
  const evidence=learning.get(t.courseId),difficulty=own(difficultyByTask,t.id)||t.difficulty;
  return {...t,difficulty,learningSignal:evidence?.signal||'insufficient-evidence',
   learningEvidence:evidence?{kind:'quiz',observations:evidence.observations,failedObservations:evidence.failedObservations,activeDays:evidence.activeDays,distinctItems:evidence.distinctItems}:null,
   focusMinutes:evidence?.signal==='needs-relearning'?Math.min(25,CHUNK[difficulty]):CHUNK[difficulty],
   remainingMinutes:t.effortMinutes,scheduledMinutes:0,lastScheduledDate:null};
 });
 const known=jobs.filter(j=>j.effortMinutes!==null);
 const fixed=known.filter(j=>j.deadline&&j.deadline>=today&&j.deadline<=last).sort(deadlineOrder);
 // Review estimates are explicitly provided, never manufactured from history.
 const reviewRank={relearn:0,reinforce:1,routine:2,new:3};
 const pendingReviews=reviewMinutesPerItem===null?[]:reviews.items.filter(r=>r.dueDate<=last)
  .sort((a,b)=>reviewRank[a.reviewPriority]-reviewRank[b.reviewPriority]||cmp(a.dueDate,b.dueDate)||b.lapses-a.lapses||cmp(a.key,b.key));
 const placedReviews=new Set();
 function allocate(d,j,minutes){
  if(!minutes)return 0;
  const n=Math.min(minutes,j.remainingMinutes,d.freeMinutes);
  if(!n)return 0;
  let remaining=n;
  while(remaining){
   const chunk=Math.min(j.focusMinutes,remaining);
   d.sessions.push({kind:'task',taskId:j.id,title:j.title,courseId:j.courseId,deadline:j.deadline,priority:j.priority,difficulty:j.difficulty,
    minutes:chunk,learningSignal:j.learningSignal,focusMinutes:j.focusMinutes,recovery:j.deadline!==null&&j.deadline<today});
   remaining-=chunk;
  }
  j.remainingMinutes-=n;j.scheduledMinutes+=n;j.lastScheduledDate=d.date;
  d.allocatedMinutes+=n;d.freeMinutes-=n;return n;
 }
 for(const [i,d] of days.entries()){
  if(!d.freeMinutes)continue;
  // Deadline feasibility first. For each deadline prefix, reserve enough work
  // today that the remaining known workload can fit in known future capacity.
  // This avoids spending a scarce day on a distant high-priority task if that
  // would strand earlier deadlines, while permitting priority when slack exists.
  const due=fixed.filter(j=>j.remainingMinutes>0&&j.deadline>=d.date);
  let cumulative=0;const queue=[];
  for(let k=0;k<due.length&&d.freeMinutes>0;k++){
   const j=due[k];cumulative+=j.remainingMinutes;
   // Earlier prefixes have already reserved their mandatory work. Within the
   // growing eligible prefix, prefer higher priority/difficulty rather than
   // prematurely spending all of today's time on the earliest low-priority task.
   let lo=0,hi=queue.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(spareOrder(queue[mid],j)<=0)lo=mid+1;else hi=mid;}
   queue.splice(lo,0,j);
   const future=prefix[dayIndex.get(j.deadline)+1]-prefix[i+1];
   let required=Math.min(d.freeMinutes,Math.max(0,cumulative-future));
   while(required>0&&queue.length){
    const work=allocate(d,queue[0],required);required-=work;cumulative-=work;
    if(queue[0].remainingMinutes===0)queue.shift();
    else if(work===0)break;
   }
  }
  // After mandatory work, use explicitly budgeted review sessions on or after
  // their due date. A scheduled review is a proposal, not a successful attempt.
  for(const r of pendingReviews){
   if(d.freeMinutes<reviewMinutesPerItem)break;
   if(r.dueDate>d.date||placedReviews.has(r.key))continue;
   placedReviews.add(r.key);
   d.sessions.push({kind:'review',reviewKey:r.key,itemId:r.itemId,reviewKind:r.kind,index:r.index,source:r.source,minutes:reviewMinutesPerItem,dueDate:r.dueDate,reviewPriority:r.reviewPriority});
   d.allocatedMinutes+=reviewMinutesPerItem;d.freeMinutes-=reviewMinutesPerItem;
  }
  // Recover already-overdue work and fill slack by priority/difficulty. Never
  // schedule a newly missed future deadline after its date without user consent.
  for(const j of known.filter(j=>j.remainingMinutes>0&&(!j.deadline||j.deadline<today||j.deadline>=d.date)).sort(spareOrder)){
   if(!d.freeMinutes)break;
   allocate(d,j,d.freeMinutes);
  }
 }
 let cumulativeDemand=0;const demand=new Map();
 for(const j of fixed){cumulativeDemand+=j.effortMinutes;demand.set(j.deadline,cumulativeDemand);}
 const assessments=jobs.map(j=>{
  const overdue=j.deadline!==null&&j.deadline<today,within=j.deadline!==null&&j.deadline>=today&&j.deadline<=last;
  const idx=within?dayIndex.get(j.deadline):null;
  const knownCapacity=within?prefix[idx+1]:null,unknownDays=within?unknown[idx+1]:null;
  const prefixDemand=within?(demand.get(j.deadline)??fixed.filter(t=>t.deadline<=j.deadline).reduce((n,t)=>n+t.effortMinutes,0)):null;
  const additional=within?Math.max(0,prefixDemand-knownCapacity):null;
  const missingEstimateBeforeDeadline=within&&jobs.some(t=>t.effortMinutes===null&&t.deadline&&t.deadline>=today&&t.deadline<=j.deadline);
  let risk;
  if(overdue)risk='overdue';
  else if(j.effortMinutes===null)risk='unknown-effort';
  else if(!j.deadline)risk='undated';
  else if(!within)risk='outside-horizon';
  else if(j.remainingMinutes>0)risk=unknownDays?'capacity-unknown':'shortfall';
  else if(missingEstimateBeforeDeadline)risk='incomplete-estimates';
  else if(knownCapacity-prefixDemand<=Math.max(15,Math.ceil(j.effortMinutes*.1)))risk='tight';
  else risk='fits-known-capacity';
  return {...j,risk,shortfallMinutes:within?j.remainingMinutes:null,
   knownCapacityThroughDeadline:knownCapacity,unknownDaysThroughDeadline:unknownDays,
   additionalKnownWorkMinutesThroughDeadline:additional,missingEstimateBeforeDeadline:Boolean(missingEstimateBeforeDeadline),
   riskExplanation:{code:risk,daysUntilDeadline:j.deadline?distance(today,j.deadline):null,
    estimatedMinutes:j.effortMinutes,scheduledMinutes:j.scheduledMinutes,remainingMinutes:j.remainingMinutes,
    knownWorkThroughDeadline:prefixDemand,knownCapacityThroughDeadline:knownCapacity,
    knownBufferMinutes:within?knownCapacity-prefixDemand:null,unknownAvailabilityDays:unknownDays,
    missingEstimateBeforeDeadline:Boolean(missingEstimateBeforeDeadline),
    confidence:!within||j.effortMinutes===null||unknownDays||missingEstimateBeforeDeadline?'incomplete':'conditional'}};
 }).sort((a,b)=>cmp(a.deadline||'9999-12-31',b.deadline||'9999-12-31')||cmp(a.id,b.id));
 const totalTaskMinutes=known.reduce((n,j)=>n+j.effortMinutes,0),scheduledTaskMinutes=known.reduce((n,j)=>n+j.scheduledMinutes,0);
 return {version:STUDY_INTELLIGENCE_VERSION,today,through:last,days,tasks:assessments,summary:{
  knownCapacityMinutes:prefix.at(-1),unknownAvailabilityDays:unknown.at(-1),
  totalTaskMinutes,scheduledTaskMinutes,remainingTaskMinutes:totalTaskMinutes-scheduledTaskMinutes,
  unknownEffortTasks:jobs.filter(j=>j.effortMinutes===null).length,
  overdueTasks:assessments.filter(j=>j.risk==='overdue').length,
  shortfallTasks:assessments.filter(j=>j.risk==='shortfall').length,
  capacityUnknownTasks:assessments.filter(j=>j.risk==='capacity-unknown').length,
  reviewMinutes:placedReviews.size*(reviewMinutesPerItem??0),
  reviewItemsScheduled:placedReviews.size,
  reviewItemsUnscheduled:reviewMinutesPerItem===null?null:pendingReviews.length-placedReviews.size,
  maxKnownPrefixShortfall:Math.max(0,...assessments.map(j=>j.additionalKnownWorkMinutesThroughDeadline??0))
 }};
}
function goalForecast(goal,plan,logs,diagnostics){
 if(!goal)return null;
 const recorded=loggedPeriod(logs,goal.startDate,goal.deadline).loggedMinutes;
 const remaining=Math.max(0,goal.minutes-recorded);
 const days=plan.days.filter(d=>d.date>=goal.startDate&&d.date<=goal.deadline);
 const knownCapacityMinutes=days.reduce((n,d)=>n+(d.capacityMinutes??0),0);
 const plannedMinutes=days.reduce((n,d)=>n+d.allocatedMinutes,0);
 const unknownAvailabilityDays=days.filter(d=>d.capacityMinutes===null).length;
 const outsideHorizon=goal.deadline>plan.through;
 const incompleteLogs=diagnostics.truncated.includes('studyLog')||diagnostics.invalidLogs>0;
 const incompletePlan=diagnostics.invalidTasks>0||diagnostics.truncated.some(k=>['tasks','quiz','flashcards'].includes(k));
 const extraMinutes=Math.max(0,remaining-knownCapacityMinutes);
 const unplannedMinutes=Math.max(0,remaining-plannedMinutes);
 // Suggest time only from actual unallocated declared capacity, not arbitrary
 // content or new tasks. Never write these slots to the plan or study log.
 let unscheduled=unplannedMinutes;
 const suggestedSlots=[];
 for(const d of days){
  const minutes=Math.min(unscheduled,d.freeMinutes??0);
  if(minutes>0){suggestedSlots.push({date:d.date,minutes});unscheduled-=minutes;}
 }
 let risk;
 if(!remaining)risk='achieved-recorded';
 else if(goal.deadline<plan.today)risk='expired-recorded-shortfall';
 else if(outsideHorizon)risk='outside-horizon';
 else if(extraMinutes)risk=unknownAvailabilityDays?'capacity-unknown':'shortfall';
 else if(unplannedMinutes)risk='unplanned';
 else if(knownCapacityMinutes-remaining<=Math.max(15,Math.ceil(remaining*.1)))risk='tight';
 else risk='fits-known-plan';
 return {...goal,recordedMinutes:recorded,remainingMinutes:remaining,knownCapacityMinutes,plannedMinutes,
  unallocatedKnownMinutes:knownCapacityMinutes-plannedMinutes,unplannedMinutes,unknownAvailabilityDays,
  additionalKnownMinutesNeeded:outsideHorizon||goal.deadline<plan.today?null:extraMinutes,
  suggestedSlots,unscheduledAfterSuggestionsMinutes:unscheduled,
  outsideHorizon,incompleteLogs,incompletePlan,risk,confidence:outsideHorizon||incompleteLogs||incompletePlan||unknownAvailabilityDays?'incomplete':'conditional'};
}
function planDiagnostics(data,tasks,logs,parsed){
 return {invalidTasks:tasks.invalid,invalidLogs:logs.invalid,duplicateLinkedLogs:logs.duplicates,invalidAttempts:parsed.invalid,truncated:data.truncated};
}
function enrichPlan(opts,tasks,logs,reviews,profile,data,parsed){
 const plan=planFrom(opts,tasks,logs,reviews,profile),diagnostics=planDiagnostics(data,tasks,logs,parsed);
 // Truncated or malformed data must not appear to be a fully known forecast.
 for(const job of plan.tasks)if(diagnostics.invalidTasks||diagnostics.invalidLogs||diagnostics.truncated.some(k=>k==='tasks'||k==='studyLog'))job.riskExplanation.confidence='incomplete';
 return {...plan,sample:data.sample,diagnostics,goalForecast:goalForecast(opts.studyGoal,plan,logs,diagnostics)};
}
export function createStudyPlan(state,options={}){
 const opts=planOptions(options),data=countState(state),tasks=parseTasks(state),logs=parseLogs(state,opts.today);
 const parsed=parseAttempts(state,opts.today,opts.timeZone);
 const reviews=reviewsFrom(state,parsed.attempts,opts.today,['flashcard','quiz']);
 const profile=learningProfileFrom(state,parsed.attempts,reviews,opts.today,30);
 return enrichPlan(opts,tasks,logs,reviews,profile,data,parsed);
}
function loggedPeriod(logs,from,to){
 const entries=[...logs.byDate].filter(([d])=>d>=from&&d<=to);
 return {from,to,loggedMinutes:entries.reduce((n,[,m])=>n+m,0),activeDays:entries.length};
}
function progressFrom(state,tasks,logs,attempts,today){
 const current=loggedPeriod(logs,shift(today,-6),today),previous=loggedPeriod(logs,shift(today,-13),shift(today,-7));
 const practiceCurrent=countAttempts(attempts.filter(a=>a.date>=current.from)),practicePrevious=countAttempts(attempts.filter(a=>a.date>=previous.from&&a.date<=previous.to));
 const taskMetrics=group=>{
  const done=group.filter(t=>t.done).length,pending=group.filter(t=>!t.done);
  return {total:group.length,completed:done,pending:pending.length,completionRate:ratio(done,group.length),
   overdue:pending.filter(t=>t.deadline&&t.deadline<today).length,
   completedLast7:group.filter(t=>t.done&&t.completedAt&&t.completedAt>=current.from&&t.completedAt<=today).length};
 };
 const knownCourses=new Map(),byCourse=[];
 for(const c of rows(state.courses)){
  const id=storedId(c?.id),name=str(c?.name,100);
  if(id&&name&&!knownCourses.has(id))knownCourses.set(id,name);
 }
 for(const [id,name] of knownCourses){
  const group=tasks.filter(t=>t.courseId===id),pending=group.filter(t=>!t.done);
  byCourse.push({courseId:id,name,...taskMetrics(group),
   pendingKnownMinutes:pending.reduce((n,t)=>n+(t.effortMinutes??0),0),
   pendingUnknownEffort:pending.filter(t=>t.effortMinutes===null).length});
 }
 const unassigned=tasks.filter(t=>!knownCourses.has(t.courseId));
 return {tasks:taskMetrics(tasks),byCourse,unassignedTasks:taskMetrics(unassigned),
  study:{current,previous,deltaMinutes:previous.activeDays&&current.activeDays?current.loggedMinutes-previous.loggedMinutes:null},
  practice:{current:practiceCurrent,previous:practicePrevious,accuracyDelta:practiceCurrent.accuracy!==null&&practicePrevious.accuracy!==null?
   practiceCurrent.accuracy-practicePrevious.accuracy:null}};
}
function recommendationsFor(plan,weakness,review,progress,profile){
 const out=[],add=(code,priority,data={})=>out.push({code,priority,...data});
 if(plan.summary.unknownAvailabilityDays)add('enter-availability','high',{days:plan.summary.unknownAvailabilityDays});
 if(plan.summary.unknownEffortTasks)add('estimate-task-effort','high',{taskIds:plan.tasks.filter(t=>t.effortMinutes===null).map(t=>t.id)});
 if(plan.summary.overdueTasks)add('replan-overdue','high',{taskIds:plan.tasks.filter(t=>t.risk==='overdue').map(t=>t.id)});
 const deficits=plan.tasks.filter(t=>t.risk==='shortfall');
 if(deficits.length)add('reallocate-deadline-capacity','high',{taskIds:deficits.map(t=>t.id),
  additionalMinutesAtLeast:Math.max(...deficits.map(t=>t.additionalKnownWorkMinutesThroughDeadline??0)),
  deadlines:deficits.map(t=>({taskId:t.id,deadline:t.deadline,shortfallMinutes:t.shortfallMinutes,cumulativeAdditionalMinutes:t.additionalKnownWorkMinutesThroughDeadline}))});
 const tight=plan.tasks.filter(t=>t.risk==='tight');
 if(tight.length)add('protect-deadline-buffer','medium',{taskIds:tight.map(t=>t.id)});
 const due=review.due.filter(r=>r.status!=='new');
 if(due.length)add('spaced-review','high',{reviewKeys:due.map(r=>r.key),count:due.length});
 const weak=weakness.sources.filter(s=>s.signal==='needs-review').slice(0,5);
 for(const s of weak)add('target-weak-source','medium',{source:s.source,courseId:s.courseId,observations:s.observations,failedObservations:s.failedObservations,errorRate:s.errorRate,
  strategies:[...(s.quiz.incorrect?['analyze-quiz-errors','retry-without-options']:[]),...(s.flashcard.incorrect?['active-recall','spaced-review']:[])]});
 for(const s of weakness.sources.filter(s=>s.signal==='limited-evidence'&&s.failedObservations>0).slice(0,3))
  add('confirm-weak-source','medium',{source:s.source,observations:s.observations,failedObservations:s.failedObservations});
 if(weakness.observations<3)add('collect-practice-evidence','medium',{observations:weakness.observations});
 // Concrete missed-item recommendations use exact current links or a uniquely
 // identified material. Never create a new attempt or promise mastery.
 const actionable=profile.items.filter(i=>i.evidence.failedObservations>0&&(i.item||i.materialId)&&
  (i.lastCorrect===false||i.evidence.signal==='needs-relearning'||i.evidence.activeDays<3));
 actionable.sort((a,b)=>Number(a.lastCorrect)-Number(b.lastCorrect)||b.evidence.failedObservations-a.evidence.failedObservations||cmp(a.key,b.key));
 const revisited=new Set();let emitted=0;
 for(const item of actionable){
  if(emitted>=10)break;
  if(!item.item&&revisited.has(item.materialId))continue;
  emitted++;
  if(item.item)add('relearn-item',item.lastCorrect===false?'high':'medium',{item:item.item,kind:item.kind,source:item.source,courseId:item.courseId,
   observations:item.evidence.observations,failedObservations:item.evidence.failedObservations,lastCorrect:item.lastCorrect,
   strategies:item.kind==='quiz'?['analyze-quiz-errors','retry-without-options','spaced-review']:['active-recall','spaced-review']});
  else if(item.materialId){
   revisited.add(item.materialId);
   add('revisit-material','medium',{materialId:item.materialId,source:item.source,courseId:item.courseId,kind:item.kind,
    observations:item.evidence.observations,failedObservations:item.evidence.failedObservations});
  }
 }
 const goal=plan.goalForecast;
 if(goal&&goal.remainingMinutes>0)add('review-study-goal',goal.risk==='shortfall'||goal.risk==='expired-recorded-shortfall'?'high':'medium',{
  risk:goal.risk,remainingMinutes:goal.remainingMinutes,additionalKnownMinutesNeeded:goal.additionalKnownMinutesNeeded,unplannedMinutes:goal.unplannedMinutes,deadline:goal.deadline});
 if(progress.study.current.activeDays===0)add('record-study-time','medium');
 else if(progress.study.deltaMinutes!==null&&progress.study.deltaMinutes<0)
  add('review-study-consistency','medium',{changeMinutes:progress.study.deltaMinutes});
 return out;
}
export function analyzeProgress(state,options={}){
 // One snapshot of real workspace records, with no synthetic achievements.
 const opts=planOptions(options),data=countState(state),tasks=parseTasks(state),logs=parseLogs(state,opts.today),
  parsed=parseAttempts(state,opts.today,opts.timeZone);
 const weakness=weaknessesFrom(state,parsed.attempts,opts.today,30);
 const reviews=reviewsFrom(state,parsed.attempts,opts.today,['flashcard','quiz']);
 const profile=learningProfileFrom(state,parsed.attempts,reviews,opts.today,30);
 const plan=enrichPlan(opts,tasks,logs,reviews,profile,data,parsed),progress=progressFrom(state,tasks.tasks,logs,parsed.attempts,opts.today);
 return {version:STUDY_INTELLIGENCE_VERSION,sample:data.sample,today:opts.today,
  progress,weaknesses:weakness,learningProfile:profile,reviews,plan,goalForecast:plan.goalForecast,recommendations:recommendationsFor(plan,weakness,reviews,progress,profile),
  diagnostics:{invalidTasks:tasks.invalid,invalidLogs:logs.invalid,duplicateLinkedLogs:logs.duplicates,invalidAttempts:parsed.invalid,truncated:data.truncated}};
}

// Additive exam/topic contract: existing v2 consumers keep their fields/version.
// A topic is a uniquely linked current material, not an inferred knowledge concept.
export const EXAM_INTELLIGENCE_VERSION=1;
function topicLinks(state,attempts){
 const links=sourceLinks(state);
 for(const a of attempts)if(a.sourceBoundary)links.delete(a.source);
 return links;
}
function exactReviewItems(state,reviews,links){
 return reviews.items.filter(r=>r.identityQuality==='exact-history-text'&&links.has(r.source)&&
  (state[r.kind==='quiz'?'quiz':'flashcards']?.length||0)<=MAX_ROWS);
}
function groupedBy(items,key){
 const map=new Map();
 for(const item of items){const k=key(item),g=map.get(k)||[];g.push(item);map.set(k,g);}
 return map;
}
function comparableTrend(now,before,ambiguousKeys){
 // Compare only the same exact recorded question/answer/kind/source keys.
 // Different practice sets must not look like a change in ability.
 const exactComparable=x=>!x.identityBoundary&&!ambiguousKeys.has(x.key);
 const a=now.filter(exactComparable),b=before.filter(exactComparable);
 const previousKeys=new Set(b.map(x=>x.key)),common=new Set(a.filter(x=>previousKeys.has(x.key)).map(x=>x.key));
 const current=evidenceMetrics(a.filter(x=>common.has(x.key)),2),previous=evidenceMetrics(b.filter(x=>common.has(x.key)),2);
 const comparable=current.signal!=='insufficient-evidence'&&previous.signal!=='insufficient-evidence';
 const delta=comparable?current.errorRate-previous.errorRate:null;
 return {commonItems:common.size,current,previous,errorRateDelta:delta,
  direction:delta===null?'insufficient-comparable-evidence':delta<0?'fewer-observed-errors':delta>0?'more-observed-errors':'unchanged-observed-error-rate'};
}
function topicEvidence(group,active,from,previousFrom,today,ambiguousKeys){
 const current=group.filter(a=>a.date>=from&&a.date<=today),previous=group.filter(a=>a.date>=previousFrom&&a.date<from);
 const exact=new Set(current.filter(a=>!a.identityBoundary).map(a=>a.key));
 const activeKeys=new Set(active.map(r=>r.key));
 const covered=[...activeKeys].filter(k=>exact.has(k)).length;
 const metrics=kind=>{
  const now=current.filter(x=>x.kind===kind),before=previous.filter(x=>x.kind===kind);
  return {current:evidenceMetrics(now,2),previous:evidenceMetrics(before,2),trend:comparableTrend(now,before,ambiguousKeys)};
 };
 return {quiz:metrics('quiz'),flashcards:metrics('flashcard'),
  coverage:{currentItems:active.length,practicedCurrentItems:covered,unpracticedCurrentItems:active.length-covered,
   coverageRate:ratio(covered,active.length),dueCurrentItems:active.filter(r=>r.status!=='scheduled').length,
   recordedItemDays:dailyEvidence(current).length}};
}
function topicReportFrom(state,attempts,reviews,today,windowDays,data){
 const from=shift(today,1-windowDays),previousFrom=shift(from,-windowDays),links=topicLinks(state,attempts);
 const linked=attempts.filter(a=>links.has(a.source)),active=exactReviewItems(state,reviews,links);
 const ambiguousKeys=new Set(reviews.items.filter(r=>r.identityQuality==='duplicate-history-text').map(r=>r.key));
 const sourceAttempts=groupedBy(linked,a=>a.source),sourceItems=groupedBy(active,r=>r.source);
 const topics=[...links].map(([source,link])=>({topicId:link.materialId,materialId:link.materialId,courseId:link.courseId,label:source,
  ...topicEvidence(sourceAttempts.get(source)||[],sourceItems.get(source)||[],from,previousFrom,today,ambiguousKeys)}))
  .sort((a,b)=>cmp(a.topicId,b.topicId));
 const courseAttempts=groupedBy(linked,a=>links.get(a.source).courseId),courseItems=groupedBy(active,r=>links.get(r.source).courseId);
 const courseCounts=groupedBy(rows(state.courses).filter(c=>storedId(c?.id)),c=>c.id);
 const courses=[...courseCounts].flatMap(([courseId,matches])=>{
  const name=str(matches[0]?.name,100);
  if(matches.length!==1||!name||(state.courses?.length||0)>MAX_ROWS)return [];
  return [{courseId,name,topicIds:topics.filter(t=>t.courseId===courseId).map(t=>t.topicId),
   ...topicEvidence(courseAttempts.get(courseId)||[],courseItems.get(courseId)||[],from,previousFrom,today,ambiguousKeys)}];
 }).sort((a,b)=>cmp(a.courseId,b.courseId));
 const relevant=attempts.filter(a=>a.date>=previousFrom);
 return {version:EXAM_INTELLIGENCE_VERSION,sample:data.sample,from,to:today,previousFrom,previousTo:shift(from,-1),windowDays,
  courses,topics,diagnostics:{unlinkedAttempts:relevant.filter(a=>!links.has(a.source)).length,
   unassignedCourseAttempts:relevant.filter(a=>!links.get(a.source)?.courseId).length,
   unlinkedCurrentItems:reviews.items.length-active.length,unlinkedMaterials:rows(state.docs).length-topics.length,
   invalidItems:reviews.invalidItems,duplicateItems:reviews.duplicateItems,truncatedItems:reviews.truncatedItems,truncated:data.truncated}};
}
export function analyzeStudyTopics(state,{today,timeZone='UTC',windowDays=30}={}){
 requireToday(today);const data=countState(state);
 if(!Number.isInteger(windowDays)||windowDays<1||windowDays>90)throw RangeError('windowDays must be 1–90');
 const parsed=parseAttempts(state,today,timeZone),reviews=reviewsFrom(state,parsed.attempts,today,['flashcard','quiz']);
 const result=topicReportFrom(state,parsed.attempts,reviews,today,windowDays,data);
 return {...result,diagnostics:{...result.diagnostics,invalidAttempts:parsed.invalid}};
}
function checkedExamGoal(goal,topicReport){
 if(!goal||typeof goal!=='object'||Array.isArray(goal)||!storedId(goal.courseId)||!day(goal.startDate)||!day(goal.deadline)||
  goal.startDate>goal.deadline||distance(goal.startDate,goal.deadline)>=90)throw RangeError('examGoal requires a courseId and valid inclusive date range (max 90 days)');
 if(!topicReport.courses.some(c=>c.courseId===goal.courseId))throw RangeError('examGoal course must uniquely exist');
 const owned=topicReport.topics.filter(t=>t.courseId===goal.courseId);
 const targetItems=goal.targetItems??null;
 if(targetItems!==null&&(!Number.isInteger(targetItems)||targetItems<1||targetItems>2000))throw RangeError('examGoal.targetItems must be 1–2000 or null');
 const ids=goal.materialIds===undefined?owned.map(t=>t.materialId):goal.materialIds;
 if(!Array.isArray(ids)||ids.length>MAX_ROWS||new Set(ids).size!==ids.length||
  Array.from(ids).some(id=>!owned.some(t=>t.materialId===id))||goal.materialIds!==undefined&&!ids.length)throw RangeError('examGoal.materialIds must be unique, linked materials of the selected course');
 return {courseId:goal.courseId,startDate:goal.startDate,deadline:goal.deadline,targetItems,materialIds:[...ids].sort(cmp)};
}
function examReason(review,topic){
 if(review.lastCorrect===false)return 'relearn-missed-item';
 if(review.reviewPriority==='reinforce'||review.intervalReason==='same-day-relearning')return 'reinforce-after-lapse';
 if(review.status==='new')return 'diagnostic-practice';
 const signal=(review.kind==='quiz'?topic.quiz:topic.flashcards).current.signal;
 if(signal==='needs-relearning')return 'target-observed-errors';
 return 'spaced-recall';
}
const EXAM_REASON_RANK={'relearn-missed-item':0,'reinforce-after-lapse':1,'target-observed-errors':2,'diagnostic-practice':3,'spaced-recall':4};
function examFrom(state,opts,examGoal,topicReport,reviews,parsed,basePlan){
 const goal=checkedExamGoal(examGoal,topicReport),links=topicLinks(state,parsed.attempts);
 const selected=topicReport.topics.filter(t=>goal.materialIds.includes(t.materialId));
 const bySource=new Map(selected.map(t=>[t.label,t]));
 const active=exactReviewItems(state,reviews,links).filter(r=>bySource.has(r.source));
 const recent=parsed.attempts.filter(a=>!a.identityBoundary&&a.date>=goal.startDate&&a.date<=goal.deadline);
 const evidence=groupedBy(dailyEvidence(recent),e=>e.key);
 const candidates=active.map(r=>{
  const topic=bySource.get(r.source),last=evidence.get(r.key)?.at(-1);
  // Last observed day in the goal period must be error-free. Correct retries
  // after a failure do not establish a successful distinct-item review.
  const clean=Boolean(last&&!last.failed);
  const early=r.dueDate>goal.deadline;
  const firstDate=[opts.today,goal.startDate,early?goal.deadline:r.dueDate].sort(cmp).at(-1);
  return {item:{kind:r.kind,index:r.index,itemId:r.itemId,key:r.key},materialId:topic.materialId,courseId:goal.courseId,
   topicLabel:topic.label,reason:examReason(r,topic),dueDate:r.dueDate,earliestDate:firstDate,
   timing:early?'exam-check-before-due':'on-or-after-due',recordedCleanReview:clean,
   lastObservedInGoal:last?.date||null,lastGoalDayFailed:last?.failed??null,
   lastReviewed:r.lastReviewed,observedDays:r.observedDays,lapses:r.lapses};
 }).sort((a,b)=>Number(a.recordedCleanReview)-Number(b.recordedCleanReview)||
  EXAM_REASON_RANK[a.reason]-EXAM_REASON_RANK[b.reason]||cmp(a.earliestDate,b.earliestDate)||cmp(a.dueDate,b.dueDate)||cmp(a.item.key,b.item.key));
 const credited=candidates.filter(c=>c.recordedCleanReview),pending=candidates.filter(c=>!c.recordedCleanReview);
 const target=goal.targetItems??(active.length||null),remaining=target===null?null:Math.max(0,target-credited.length);
 const days=basePlan.days.filter(d=>d.date>=goal.startDate&&d.date<=goal.deadline).map(d=>({
  date:d.date,capacityMinutes:d.capacityMinutes,taskAllocatedMinutes:d.allocatedMinutes,freeBeforeExamMinutes:d.freeMinutes,
  allocatedMinutes:0,freeMinutes:d.freeMinutes,sessions:[]
 }));
 const duration=opts.reviewMinutesPerItem,placed=new Set();
 // This is an alternative preview: task commitments are intact, exam sessions
 // spend only the spare capacity. Do not combine with ordinary review sessions.
 if(duration!==null&&remaining>0)for(const r of pending){
  if(placed.size>=remaining)break;
  // Rank first, then take the earliest feasible slot. With equal-duration
  // sessions and a shared exam deadline, lower-ranked early/new cards must
  // not displace an attainable missed item due tomorrow.
  const d=days.find(d=>d.date>=r.earliestDate&&d.freeMinutes!==null&&d.freeMinutes>=duration);
  if(!d)continue;
  placed.add(r.item.key);d.allocatedMinutes+=duration;d.freeMinutes-=duration;
  d.sessions.push({kind:'exam-review',...r,minutes:duration});
 }
 const available=days.reduce((n,d)=>n+(d.freeBeforeExamMinutes??0),0);
 const unknownDates=days.filter(d=>d.freeBeforeExamMinutes===null).map(d=>d.date);
 const outsideHorizon=goal.deadline>basePlan.through,expired=goal.deadline<opts.today;
 const catalogGap=target===null?null:Math.max(0,target-active.length);
 const unscheduled=remaining===null?null:Math.max(0,remaining-placed.size);
 const incomplete=basePlan.diagnostics.invalidTasks>0||basePlan.diagnostics.invalidLogs>0||
  basePlan.diagnostics.invalidAttempts>0||basePlan.diagnostics.truncated.length>0||topicReport.diagnostics.invalidItems>0||
  basePlan.summary.unknownEffortTasks>0||topicReport.diagnostics.unlinkedMaterials>0||
  topicReport.diagnostics.unlinkedCurrentItems>0||topicReport.diagnostics.unlinkedAttempts>0||topicReport.diagnostics.duplicateItems>0;
 let risk;
 if(target===null)risk='no-current-practice';
 else if(!remaining)risk='achieved-recorded';
 else if(expired)risk='expired-recorded-shortfall';
 else if(catalogGap)risk='target-exceeds-catalog';
 else if(outsideHorizon)risk='outside-horizon';
 else if(duration===null)risk='review-duration-unknown';
 else if(unscheduled)risk=unknownDates.length?'capacity-unknown':'opportunity-shortfall';
 else risk='opportunities-fit';
 const actions=[];
 const add=(code,detail={})=>actions.push({code,...detail});
 if(target===null||catalogGap)add('prepare-course-practice',{materialIds:goal.materialIds,missingDistinctItems:catalogGap});
 if(!goal.materialIds.length)add('link-course-materials',{courseId:goal.courseId});
 if(remaining>0&&outsideHorizon&&!expired)add('extend-preview',{minimumHorizonDays:Math.max(1,distance(opts.today,goal.deadline)+1)});
 if(remaining>0&&duration===null&&!expired)add('set-review-duration');
 if(remaining>0&&unknownDates.length&&!expired)add('confirm-exam-availability',{dates:unknownDates});
 const neededExisting=remaining===null?null:Math.min(remaining,pending.length);
 const unscheduledExisting=neededExisting===null?null:Math.max(0,neededExisting-placed.size);
 const knownWholeReviewSlots=duration===null?null:days.reduce((n,d)=>n+Math.floor((d.freeBeforeExamMinutes??0)/duration),0);
 const additionalMinutesAtLeast=duration===null||neededExisting===null||outsideHorizon||expired?null:Math.max(0,neededExisting*duration-available);
 if(remaining>0&&duration!==null&&unscheduledExisting&&!expired&&!outsideHorizon){
  // Lower bound only: date/spacing constraints and whole blocks may require
  // reallocating known minutes even when the aggregate budget is sufficient.
  add('reallocate-exam-time',{unscheduledItems:unscheduledExisting,additionalMinutesAtLeast,knownWholeReviewSlots,durationPerItem:duration});
 }
 if(expired&&remaining>0)add('revise-exam-goal',{remainingItems:remaining});
 const next=days.find(d=>d.date===opts.today)?.sessions[0]||(duration===null?pending.find(c=>c.earliestDate<=opts.today):null);
 if(!expired&&remaining>0&&next)add('review-next-exam-item',{item:next.item,materialId:next.materialId,reason:next.reason});
 // A source with historical errors but no exact active questions needs a
 // practice set, not fabricated card references or automatically generated data.
 const practiceSuggestions=selected.flatMap(topic=>{
  const available=candidates.filter(c=>c.materialId===topic.materialId);
  return [['quiz',topic.quiz],['flashcard',topic.flashcards]].flatMap(([kind,metric])=>{
   if(available.some(c=>c.item.kind===kind))return [];
   const evidence=metric.current;
   if(kind==='flashcard'&&!evidence.failedObservations)return [];
   return [{materialId:topic.materialId,courseId:goal.courseId,topicLabel:topic.label,kind,
    reason:evidence.failedObservations?'revisit-observed-errors':'collect-diagnostic-evidence',
    observations:evidence.observations,failedObservations:evidence.failedObservations,signal:evidence.signal}];
  });
 }).sort((a,b)=>b.failedObservations-a.failedObservations||cmp(a.materialId,b.materialId)||cmp(a.kind,b.kind));
 if(incomplete)add('check-exam-evidence',{diagnostics:basePlan.diagnostics,topicDiagnostics:topicReport.diagnostics});
 const reasons=[];
 const reason=(code,detail={})=>reasons.push({code,...detail});
 if(target===null)reason('no-exact-current-items');
 if(catalogGap)reason('catalog-gap',{items:catalogGap});
 if(expired)reason('deadline-passed');
 if(outsideHorizon)reason('deadline-outside-preview');
 if(duration===null)reason('missing-review-duration');
 if(unknownDates.length)reason('unknown-availability',{dates:unknownDates});
 if(basePlan.summary.unknownEffortTasks)reason('unestimated-task-effort',{tasks:basePlan.summary.unknownEffortTasks});
 if(unscheduledExisting&&duration!==null&&!expired&&!outsideHorizon){
  if(additionalMinutesAtLeast>0)reason('not-enough-known-minutes',{additionalMinutesAtLeast});
  else if(knownWholeReviewSlots<neededExisting)reason('fragmented-capacity',{knownWholeReviewSlots,neededSlots:neededExisting});
  if(knownWholeReviewSlots>=neededExisting)reason('review-date-constraint',{unplacedItems:unscheduledExisting});
 }
 if(incomplete)reason('incomplete-inputs');
 const topicProgress=selected.map(t=>{
  const items=candidates.filter(c=>c.materialId===t.materialId),clean=items.filter(c=>c.recordedCleanReview).length;
  return {materialId:t.materialId,topicLabel:t.label,currentItems:items.length,recordedCleanItems:clean,
   pendingItems:items.length-clean,plannedItems:items.filter(c=>placed.has(c.item.key)).length,
   recordedCoverageRate:ratio(clean,items.length)};
 });
 const breakdown=kind=>({currentItems:candidates.filter(c=>c.item.kind===kind).length,
  recordedCleanItems:credited.filter(c=>c.item.kind===kind).length,plannedItems:pending.filter(c=>c.item.kind===kind&&placed.has(c.item.key)).length});
 return {version:EXAM_INTELLIGENCE_VERSION,sample:basePlan.sample,today:opts.today,through:basePlan.through,goal,
  topics:selected,topicProgress,basePlan,days,candidates,practiceSuggestions,progress:{targetItems:target,targetBasis:goal.targetItems===null?'current-exact-items':'explicit-item-count',
   currentItems:active.length,recordedCleanItems:credited.length,remainingItems:remaining,recordedCompletionRate:target===null?null:Math.min(1,credited.length/target),
   quiz:breakdown('quiz'),flashcards:breakdown('flashcard')},
  forecast:{risk,confidence:incomplete||outsideHorizon||unknownDates.length||duration===null||target===null?'incomplete':'conditional',
   daysUntilDeadline:distance(opts.today,goal.deadline),reviewMinutesPerItem:duration,knownSpareMinutes:available,unknownAvailabilityDates:unknownDates,
   plannedDistinctItems:placed.size,plannedMinutes:placed.size*(duration??0),unscheduledTargetItems:unscheduled,unscheduledExistingItems:unscheduledExisting,catalogGap,
   knownWholeReviewSlots,additionalMinutesAtLeast,reasons,
   outsideHorizon,incompleteInputs:incomplete,expired},actions};
}
export function createExamPlan(state,options={}){
 const opts=planOptions(options),data=countState(state),tasks=parseTasks(state),logs=parseLogs(state,opts.today);
 const parsed=parseAttempts(state,opts.today,opts.timeZone),reviews=reviewsFrom(state,parsed.attempts,opts.today,['flashcard','quiz']);
 const profile=learningProfileFrom(state,parsed.attempts,reviews,opts.today,30);
 const topics=topicReportFrom(state,parsed.attempts,reviews,opts.today,30,data);
 const basePlan=enrichPlan({...opts,reviewMinutesPerItem:null,studyGoal:null},tasks,logs,reviews,profile,data,parsed);
 return examFrom(state,opts,options.examGoal,topics,reviews,parsed,basePlan);
}

// Compact, aggregate-only projection for a connected assistant request. No
// question text, answer, review key, source excerpt, or persistent identifiers
// other than the already exposed course/material IDs are included.
export function projectStudyEvidence(state,{today,timeZone='UTC',courseId=null,examOptions=null}={}){
 const report=analyzeStudyTopics(state,{today,timeZone,windowDays:30});
 const metric=m=>({observations:m.observations,failedObservations:m.failedObservations,activeDays:m.activeDays,distinctItems:m.distinctItems});
 const measures=r=>({quiz:metric(r.quiz.current),flashcards:metric(r.flashcards.current),
  coverage:{currentItems:r.coverage.currentItems,practicedCurrentItems:r.coverage.practicedCurrentItems,dueCurrentItems:r.coverage.dueCurrentItems}});
 const order=(a,b)=>Number(b.courseId===courseId)-Number(a.courseId===courseId)||
  b.quiz.current.failedObservations-a.quiz.current.failedObservations||cmp(a.materialId||a.courseId,b.materialId||b.courseId);
 const courses=report.courses.slice().sort(order).slice(0,8).map(r=>({courseId:r.courseId,...measures(r)}));
 const topics=report.topics.slice().sort(order).slice(0,12).map(r=>({materialId:r.materialId,courseId:r.courseId,...measures(r)}));
 let exam=null;
 if(examOptions){
  const p=createExamPlan(state,{...examOptions,today,timeZone});
  exam={courseId:p.goal.courseId,deadline:p.goal.deadline,dailyMinutes:examOptions.availability?.defaultMinutes??null,
   reviewMinutesPerItem:p.forecast.reviewMinutesPerItem,risk:p.forecast.risk,confidence:p.forecast.confidence,
   targetItems:p.progress.targetItems,recordedCleanItems:p.progress.recordedCleanItems,
   remainingItems:p.progress.remainingItems,knownSpareMinutes:p.forecast.knownSpareMinutes,
   plannedDistinctItems:p.forecast.plannedDistinctItems,additionalMinutesAtLeast:p.forecast.additionalMinutesAtLeast,
   unknownAvailabilityDays:p.forecast.unknownAvailabilityDates.length,
   reasons:p.forecast.reasons.map(r=>r.code),
   priorities:[...groupedBy(p.candidates.filter(r=>!r.recordedCleanReview),r=>r.materialId)].slice(0,12).map(([materialId,items])=>({materialId,pendingItems:items.length,reason:items[0].reason,plannedItems:p.topicProgress.find(t=>t.materialId===materialId)?.plannedItems??0})),
   days:p.days.map(d=>({date:d.date,capacityMinutes:d.capacityMinutes,taskMinutes:d.taskAllocatedMinutes,reviewMinutes:d.allocatedMinutes}))};
 }
 return {version:1,from:report.from,to:report.to,courses,topics,exam,
  coverage:{courses:report.courses.length,topics:report.topics.length,invalidAttempts:report.diagnostics.invalidAttempts,
   unlinkedAttempts:report.diagnostics.unlinkedAttempts,unlinkedCurrentItems:report.diagnostics.unlinkedCurrentItems,truncated:report.diagnostics.truncated.length>0}};
}
