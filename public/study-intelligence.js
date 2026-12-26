// Local-first learning intelligence. Pure read-only computations over workspace v1.
// No provider, clock, random IDs, storage mutation or inferred personal records.
// See docs/WORKLOG-AI.md for the UI contract and the meaning of every estimate.
export const STUDY_INTELLIGENCE_VERSION=1;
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
function parseAttempts(state,today,timeZone){
 const formatter=dayFormatter(timeZone),attempts=[];let invalid=0;
 for(const [index,a] of recentRows(state.practiceHistory).entries()){
  const time=eventTime(a?.date,formatter);
  const item=identity(a?.kind,a);
  if(!time||time.date>today||!item||!['quiz','flashcard'].includes(a.kind)||typeof a.correct!=='boolean'){
   invalid++;continue;
  }
  attempts.push({...item,...time,kind:a.kind,correct:a.correct,index});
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
function sourceCourseMap(state){
 const docs=new Map(),courses=new Set(rows(state.courses).map(c=>storedId(c?.id)).filter(Boolean));
 for(const d of rows(state.docs)){
  const title=str(d?.title,120);
  if(!title||d.title.trim().length>120)continue;
  const matches=docs.get(title)||[];
  matches.push(storedId(d.courseId));docs.set(title,matches);
 }
 return new Map([...docs].flatMap(([title,ids])=>ids.length===1&&courses.has(ids[0])?[[title,ids[0]]]:[]));
}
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
function replayReview(evidence){
 let dueDate=null,streak=0,stage=-1,intervalDays=0,lapses=0,lastReviewed=null,lastCorrect=null;
 for(const e of evidence){
  lastReviewed=e.date;lastCorrect=e.lastCorrect;
  if(e.failed){
   // A failed day resets the interval. Same-day successful relearning may make
   // tomorrow the next review, but can never accelerate the interval.
   lapses++;streak=0;stage=-1;intervalDays=e.lastCorrect?1:0;
   dueDate=shift(e.date,intervalDays);continue;
  }
  // Early reviews are useful but cannot artificially advance the schedule.
  if(dueDate!==null&&e.date<dueDate)continue;
  streak++;stage=Math.min(streak-1,INTERVALS.length-1);intervalDays=INTERVALS[stage];
  dueDate=shift(e.date,intervalDays);
 }
 return {dueDate,intervalDays,successfulSpacedReviews:streak,spacingLevel:stage+1,lapses,lastReviewed,lastCorrect};
}
function reviewsFrom(state,attempts,today,kinds){
 const byKey=new Map();
 for(const e of dailyEvidence(attempts)){
  const group=byKey.get(e.key)||[];group.push(e);byKey.set(e.key,group);
 }
 const items=[],seen=new Set();let invalidItems=0,duplicateItems=0,truncatedItems=0;
 for(const kind of kinds){
  for(const [index,item] of rows(kind==='quiz'?state.quiz:state.flashcards).entries()){
   const id=identity(kind,item);
   if(!id){invalidItems++;continue;}
   // History records truncate fields. Do not falsely attach truncated previous
   // answers to a longer current item; request a stable ID in future integrations.
   const tooLong=[['question',350],['answer',180],['source',120]].some(([k,max])=>typeof item[k]==='string'&&item[k].trim().length>max);
   if(tooLong){truncatedItems++;id.key=JSON.stringify([kind,'truncated-unmatched',index,storedId(item.id)]);}
   if(seen.has(id.key)){duplicateItems++;continue;}
   seen.add(id.key);
   const history=tooLong?[]:byKey.get(id.key)||[];
   const r=replayReview(history),dueDate=r.dueDate||today;
   const status=!r.lastReviewed?'new':dueDate<today?'overdue':dueDate===today?'due':'scheduled';
   items.push({...id,kind,itemId:storedId(item.id)||null,index,...r,dueDate,status,
    identityQuality:tooLong?'truncated-unmatched':'exact-history-text',
    overdueDays:Math.max(0,distance(dueDate,today)),observedDays:history.length});
  }
 }
 const statusOrder={overdue:0,due:1,new:2,scheduled:3};
 items.sort((a,b)=>statusOrder[a.status]-statusOrder[b.status]||cmp(a.dueDate,b.dueDate)||b.lapses-a.lapses||cmp(a.key,b.key));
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
function planOptions({today,horizonDays=14,availability={},difficultyByTask={},reviewMinutesPerItem=null,timeZone='UTC'}={}){
 requireToday(today);
 if(!Number.isInteger(horizonDays)||horizonDays<1||horizonDays>MAX_HORIZON)throw RangeError('horizonDays must be 1–90');
 if(!availability||typeof availability!=='object'||Array.isArray(availability))throw TypeError('availability must be an object');
 if(!difficultyByTask||typeof difficultyByTask!=='object'||Array.isArray(difficultyByTask)||Object.keys(difficultyByTask).length>MAX_ROWS||
  Object.values(difficultyByTask).some(d=>!enumValue(DIFFICULTY,d)))throw TypeError('difficultyByTask must map task IDs to easy, medium or hard');
 if(reviewMinutesPerItem!==null&&(!Number.isInteger(reviewMinutesPerItem)||reviewMinutesPerItem<1||reviewMinutesPerItem>60))throw RangeError('reviewMinutesPerItem must be 1–60 or null');
 const defaultMinutes=checkedBudget(availability.defaultMinutes,'defaultMinutes');
 const byDate=budgetMap(availability.byDate,'byDate'),reservedByDate=budgetMap(availability.reservedByDate,'reservedByDate');
 return {today,horizonDays,defaultMinutes,byDate,reservedByDate,difficultyByTask,reviewMinutesPerItem,timeZone};
}
const priorityRank=j=>PRIORITY[j.priority];
const difficultyRank=j=>DIFFICULTY[j.difficulty]||DIFFICULTY.medium;
const deadlineOrder=(a,b)=>cmp(a.deadline,b.deadline)||priorityRank(b)-priorityRank(a)||difficultyRank(b)-difficultyRank(a)||cmp(a.id,b.id);
const spareOrder=(a,b)=>priorityRank(b)-priorityRank(a)||Number(b.deadline!==null)-Number(a.deadline!==null)||difficultyRank(b)-difficultyRank(a)||cmp(a.deadline||'9999-12-31',b.deadline||'9999-12-31')||cmp(a.id,b.id);
function planFrom(options,parsedTasks,logs,reviews){
 const {today,horizonDays,defaultMinutes,byDate,reservedByDate,difficultyByTask,reviewMinutesPerItem}=options;
 const days=Array.from({length:horizonDays},(_,i)=>{
  const date=shift(today,i),available=Object.hasOwn(byDate,date)?byDate[date]:defaultMinutes;
  const reserved=own(reservedByDate,date)??0,logged=date===today?Math.ceil(logs.byDate.get(date)||0):0;
  const capacity=available===null?null:Math.max(0,available-reserved-logged);
  return {date,availableMinutes:available,reservedMinutes:reserved,loggedMinutes:logged,capacityMinutes:capacity,allocatedMinutes:0,freeMinutes:capacity,sessions:[]};
 });
 const last=days.at(-1).date,dayIndex=new Map(days.map((d,i)=>[d.date,i]));
 const prefix=[0],unknown=[0];for(const d of days){prefix.push(prefix.at(-1)+(d.capacityMinutes??0));unknown.push(unknown.at(-1)+Number(d.capacityMinutes===null));}
 const jobs=parsedTasks.tasks.filter(t=>!t.done).map(t=>({...t,difficulty:own(difficultyByTask,t.id)||t.difficulty,remainingMinutes:t.effortMinutes,scheduledMinutes:0,lastScheduledDate:null}));
 const known=jobs.filter(j=>j.effortMinutes!==null);
 const fixed=known.filter(j=>j.deadline&&j.deadline>=today&&j.deadline<=last).sort(deadlineOrder);
 // Review estimates are explicitly provided, never manufactured from history.
 const pendingReviews=reviewMinutesPerItem===null?[]:reviews.items.filter(r=>r.dueDate<=last);
 const placedReviews=new Set();
 function allocate(d,j,minutes){
  if(!minutes)return 0;
  const n=Math.min(minutes,j.remainingMinutes,d.freeMinutes);
  if(!n)return 0;
  let remaining=n;
  while(remaining){
   const chunk=Math.min(CHUNK[j.difficulty],remaining);
   d.sessions.push({kind:'task',taskId:j.id,title:j.title,courseId:j.courseId,deadline:j.deadline,priority:j.priority,difficulty:j.difficulty,
    minutes:chunk,recovery:j.deadline!==null&&j.deadline<today});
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
   d.sessions.push({kind:'review',reviewKey:r.key,itemId:r.itemId,reviewKind:r.kind,index:r.index,source:r.source,minutes:reviewMinutesPerItem,dueDate:r.dueDate});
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
   additionalKnownWorkMinutesThroughDeadline:additional,missingEstimateBeforeDeadline:Boolean(missingEstimateBeforeDeadline)};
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
export function createStudyPlan(state,options={}){
 const opts=planOptions(options),data=countState(state),tasks=parseTasks(state),logs=parseLogs(state,opts.today);
 const parsed=parseAttempts(state,opts.today,opts.timeZone);
 const reviews=reviewsFrom(state,parsed.attempts,opts.today,['flashcard','quiz']);
 return {...planFrom(opts,tasks,logs,reviews),sample:data.sample,diagnostics:{
  invalidTasks:tasks.invalid,invalidLogs:logs.invalid,duplicateLinkedLogs:logs.duplicates,invalidAttempts:parsed.invalid,truncated:data.truncated}};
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
function recommendationsFor(plan,weakness,review,progress){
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
 const plan=planFrom(opts,tasks,logs,reviews),progress=progressFrom(state,tasks.tasks,logs,parsed.attempts,opts.today);
 return {version:STUDY_INTELLIGENCE_VERSION,sample:data.sample,today:opts.today,
  progress,weaknesses:weakness,reviews,plan,recommendations:recommendationsFor(plan,weakness,reviews,progress),
  diagnostics:{invalidTasks:tasks.invalid,invalidLogs:logs.invalid,duplicateLinkedLogs:logs.duplicates,invalidAttempts:parsed.invalid,truncated:data.truncated}};
}
