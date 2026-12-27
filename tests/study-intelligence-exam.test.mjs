import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../public/core.js';
import {recordPractice} from '../public/workspace-agent.js';
import {analyzeStudyTopics,createExamPlan,analyzeProgress,scheduleReviews,EXAM_INTELLIGENCE_VERSION} from '../public/study-intelligence.js';

const T='2026-12-27',D1='2026-12-28',D2='2026-12-29';
const course=(id,name)=>({id,name,credits:3,grade:null});
const material=(id,courseId,title)=>({id,courseId,title,text:'Synthetic test content'});
const item=(id,source)=>({id,source,question:'Question '+id,answer:'Answer '+id,options:['Answer '+id,'Wrong']});
const task=(id,date,minutes)=>({id,courseId:'c1',date,minutes,title:'Task '+id,priority:'medium',done:false});
const event=(s,kind,i,ok,date)=>recordPractice(s,kind,i,ok?i.answer:'Wrong',ok,date);
function fixture(){
 const s=initialState();s.courses=[course('c1','Xác suất'),course('c2','Cấu trúc dữ liệu')];
 s.docs=[material('m1','c1','Bayes'),material('m2','c1','Biến ngẫu nhiên'),material('m3','c2','Cây')];
 s.quiz=[item('a','Bayes'),item('b','Bayes'),item('c','Biến ngẫu nhiên'),item('x','Cây')];
 s.flashcards=[item('f','Bayes')];return s;
}
const opts=(extra={})=>({today:T,horizonDays:3,timeZone:'Asia/Ho_Chi_Minh',availability:{defaultMinutes:30},
 reviewMinutesPerItem:10,examGoal:{courseId:'c1',startDate:T,deadline:D2},...extra});
const topic=(r,id)=>r.topics.find(t=>t.topicId===id);
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};

test('topic report includes current materials without observations and never fabricates competence',()=>{
 const s=fixture(),r=analyzeStudyTopics(s,opts());
 assert.equal(r.version,EXAM_INTELLIGENCE_VERSION);
 assert.equal(r.topics.length,3);assert.deepEqual(r.courses.find(c=>c.courseId==='c1').topicIds,['m1','m2']);
 assert.equal(topic(r,'m1').quiz.current.accuracy,null);
 assert.equal(topic(r,'m1').coverage.currentItems,3);
 assert.equal(topic(r,'m1').coverage.coverageRate,0);
 assert.equal(topic(r,'m1').quiz.trend.errorRateDelta,null);
 assert.equal(topic(r,'m2').quiz.current.signal,'insufficient-evidence');
});

test('topic trends compare identical items over separate periods, and flashcard ratings stay separate',()=>{
 const s=fixture(),[a,b]=s.quiz;
 for(const [date,i] of [['2026-12-21',a],['2026-12-22',b],['2026-12-23',a]])event(s,'quiz',i,false,date);
 for(const [date,i] of [['2026-12-24',a],['2026-12-25',b],['2026-12-26',a],['2026-12-27',b]])event(s,'quiz',i,true,date);
 for(const date of ['2026-12-25','2026-12-26',T])event(s,'flashcard',s.flashcards[0],false,date);
 const r=analyzeStudyTopics(s,opts({windowDays:4})),p=topic(r,'m1');
 assert.equal(p.quiz.current.signal,'consistent-success');
 assert.equal(p.quiz.previous.signal,'needs-relearning');
 assert.equal(p.quiz.trend.commonItems,2);assert.equal(p.quiz.trend.errorRateDelta,-1);
 assert.equal(p.quiz.trend.direction,'fewer-observed-errors');
 assert.equal(p.flashcards.current.failedObservations,3);assert.equal(p.flashcards.current.signal,'insufficient-evidence');
 assert.equal(p.coverage.practicedCurrentItems,3);
 assert.equal(r.courses.find(c=>c.courseId==='c1').quiz.trend.direction,'fewer-observed-errors');
});

test('unmatched newer items do not manufacture an improvement or a trend',()=>{
 const s=fixture(),[a,b,c]=s.quiz;
 for(const date of ['2026-12-21','2026-12-22','2026-12-23']){event(s,'quiz',a,false,date);event(s,'quiz',b,false,date);}
 const replacement=item('new','Bayes');
 for(const date of ['2026-12-25','2026-12-26',T]){event(s,'quiz',replacement,true,date);event(s,'quiz',c,true,date);}
 const r=analyzeStudyTopics(s,opts({windowDays:4}));
 assert.equal(topic(r,'m1').quiz.trend.commonItems,0);
 assert.equal(topic(r,'m1').quiz.trend.direction,'insufficient-comparable-evidence');
 assert.equal(r.courses[0].quiz.trend.errorRateDelta,null);
});

test('ambiguous and longer-than-history names do not link attempts to topic or course',()=>{
 const s=fixture();s.docs.push(material('dup','c2','Bayes'));
 event(s,'quiz',s.quiz[0],false,T);
 const r=analyzeStudyTopics(s,opts());
 assert.equal(topic(r,'m1'),undefined);assert.equal(r.diagnostics.unlinkedAttempts,1);
 assert.equal(r.courses[0].quiz.current.attempts,0);
 assert.equal(r.diagnostics.unlinkedCurrentItems,3);
 assert.throws(()=>createExamPlan(s,opts({examGoal:{courseId:'c1',startDate:T,deadline:D2,materialIds:['m1']}})),RangeError);
});

test('current item coverage excludes duplicate, truncated and unresolved active identities',()=>{
 const s=fixture(),a=s.quiz[0];s.quiz.push({...a,id:'duplicate'},item('unknown','Other'),{...item('long','Bayes'),question:'X'.repeat(350)});
 event(s,'quiz',a,false,T);
 const r=analyzeStudyTopics(s,opts());
 assert.equal(topic(r,'m1').coverage.currentItems,2); // unique quiz b and flashcard f
 assert.equal(topic(r,'m1').coverage.practicedCurrentItems,0);
 assert.equal(r.diagnostics.duplicateItems,1);assert.equal(r.diagnostics.truncatedItems,1);
 const plan=createExamPlan(s,opts());
 assert.equal(plan.candidates.some(c=>c.item.itemId==='a'||c.item.itemId==='long'||c.item.itemId==='unknown'),false);
 assert.equal(plan.forecast.confidence,'incomplete');
});

test('exam scope exact validation excludes unrelated courses and material selection',()=>{
 const s=fixture(),e={courseId:'c1',materialIds:['m1'],startDate:T,deadline:D2};
 const r=createExamPlan(s,opts({examGoal:e}));
 assert.deepEqual(r.goal.materialIds,['m1']);assert.equal(r.progress.currentItems,3);
 assert.ok(r.candidates.every(c=>c.materialId==='m1'&&c.courseId==='c1'));
 for(const bad of [{...e,materialIds:['m3']},{...e,materialIds:['m1','m1']},{...e,materialIds:[]},{...e,materialIds:Array(1)},{...e,courseId:'bad'},{...e,deadline:'2027-05-01'},{...e,targetItems:0}])
  assert.throws(()=>createExamPlan(s,opts({examGoal:bad})),RangeError);
});

test('exam goal counts only actual latest clean item-days within selected dates, never proposed sessions',()=>{
 const s=fixture(),[a,b,c,x]=s.quiz;
 event(s,'quiz',a,true,'2026-12-26'); // before goal
 event(s,'quiz',a,false,T);event(s,'quiz',a,true,T); // failed day
 event(s,'quiz',b,true,T);event(s,'quiz',x,true,T); // other course excluded
 event(s,'flashcard',s.flashcards[0],true,T);
 event(s,'quiz',c,true,D1); // future date ignored
 const r=createExamPlan(s,opts()),g=r.progress;
 assert.equal(g.targetItems,4);assert.equal(g.recordedCleanItems,2);assert.equal(g.remainingItems,2);
 assert.equal(g.recordedCompletionRate,.5);assert.equal(g.quiz.recordedCleanItems,1);assert.equal(g.flashcards.recordedCleanItems,1);
 assert.equal(r.forecast.plannedDistinctItems,2);
 assert.equal(r.candidates.find(c=>c.item.itemId==='a').recordedCleanReview,false);
 assert.equal(r.candidates.find(c=>c.item.itemId==='a').reason,'reinforce-after-lapse');
 assert.equal(r.progress.recordedCleanItems,2);assert.equal(r.basePlan.diagnostics.invalidAttempts,1);
});

test('last clean day can be lost by a later failed day, but not by events after expired deadline',()=>{
 const s=fixture(),a=s.quiz[0];
 event(s,'quiz',a,true,'2026-12-25');event(s,'quiz',a,false,T);
 const base={courseId:'c1',materialIds:['m1'],startDate:'2026-12-25',deadline:T,targetItems:1};
 assert.equal(createExamPlan(s,opts({examGoal:base})).progress.recordedCleanItems,0);
 const r=createExamPlan(s,opts({examGoal:{...base,deadline:'2026-12-26'}}));
 assert.equal(r.progress.recordedCleanItems,1);assert.equal(r.forecast.risk,'achieved-recorded');assert.equal(r.forecast.expired,true);
});

test('exam preview protects existing task commitments, reservations and logged time',()=>{
 const s=fixture();s.tasks=[task('deadline',T,20),task('tomorrow',D1,20)];
 s.studyLog=[{date:T,minutes:10}];event(s,'quiz',s.quiz[0],false,T);
 const r=createExamPlan(s,opts({availability:{defaultMinutes:40,reservedByDate:{[T]:10,[D1]:10}}}));
 assert.equal(r.basePlan.summary.scheduledTaskMinutes,40);
 assert.ok(r.basePlan.days.every(d=>d.sessions.every(x=>x.kind==='task')));
 assert.equal(r.days[0].allocatedMinutes,0);
 for(const d of r.days)assert.equal(d.taskAllocatedMinutes+d.allocatedMinutes+d.freeMinutes,d.capacityMinutes);
 assert.equal(r.days[1].sessions[0].item.itemId,'a');assert.equal(r.days[1].sessions[0].reason,'relearn-missed-item');
 assert.equal(r.forecast.plannedDistinctItems,4);
 assert.equal(r.progress.recordedCleanItems,0);
});

test('exam date earlier than natural due date gets labelled as an early exam check, not fake spaced success',()=>{
 const s=fixture(),a=s.quiz[0];
 for(const date of ['2026-12-20','2026-12-21','2026-12-24'])event(s,'quiz',a,true,date);
 const r=createExamPlan(s,opts({examGoal:{courseId:'c1',materialIds:['m1'],startDate:T,deadline:D1}}));
 const c=r.candidates.find(c=>c.item.itemId==='a');
 assert.equal(c.dueDate,'2026-12-31');assert.equal(c.timing,'exam-check-before-due');assert.equal(c.earliestDate,D1);
 assert.equal(r.days[0].sessions.some(x=>x.item.itemId==='a'),false);
 assert.equal(r.days[1].sessions.find(x=>x.item.itemId==='a').timing,'exam-check-before-due');
 assert.equal(scheduleReviews(s,opts()).items.find(c=>c.itemId==='a').dueDate,'2026-12-31');
});

test('goal progress and forecast distinguish missing duration, unknown capacity, expiry, horizon, and catalog gaps',()=>{
 const s=fixture();
 const plan=extra=>createExamPlan(s,opts(extra));
 assert.equal(plan({reviewMinutesPerItem:null}).forecast.risk,'review-duration-unknown');
 assert.equal(plan({reviewMinutesPerItem:null}).forecast.plannedDistinctItems,0);
 assert.equal(plan({availability:{defaultMinutes:0}}).forecast.risk,'opportunity-shortfall');
 assert.equal(plan({availability:{byDate:{[T]:0,[D1]:null,[D2]:0}}}).forecast.risk,'capacity-unknown');
 assert.equal(plan({examGoal:{courseId:'c1',startDate:T,deadline:'2027-01-01'}}).forecast.risk,'outside-horizon');
 assert.equal(plan({examGoal:{courseId:'c1',startDate:'2026-12-24',deadline:'2026-12-26'}}).forecast.risk,'expired-recorded-shortfall');
 const gap=plan({examGoal:{courseId:'c1',startDate:T,deadline:D2,targetItems:8}});
 assert.equal(gap.forecast.risk,'target-exceeds-catalog');assert.equal(gap.forecast.catalogGap,4);
 assert.equal(gap.forecast.unscheduledExistingItems,0);
 assert.ok(gap.actions.some(x=>x.code==='prepare-course-practice'&&x.missingDistinctItems===4));
 assert.ok(gap.actions.every(x=>x.code!=='reallocate-exam-time'));
});

test('no active practice means no inferred target; archived actual errors suggest exact material practice',()=>{
 const s=fixture(),a=s.quiz[0];s.quiz=[];s.flashcards=[];
 for(const date of ['2026-12-23','2026-12-25',T])event(s,'quiz',a,false,date);
 const r=createExamPlan(s,opts());
 assert.equal(r.progress.targetItems,null);assert.equal(r.progress.recordedCompletionRate,null);
 assert.equal(r.forecast.risk,'no-current-practice');assert.deepEqual(r.candidates,[]);
 const suggestion=r.practiceSuggestions[0];
 assert.equal(suggestion.materialId,'m1');assert.equal(suggestion.reason,'revisit-observed-errors');assert.equal(suggestion.failedObservations,3);
 assert.ok(r.practiceSuggestions.some(x=>x.materialId==='m2'&&x.reason==='collect-diagnostic-evidence'));
});

test('future goal start and exact requested count bound planned opportunities',()=>{
 const s=fixture(),r=createExamPlan(s,opts({examGoal:{courseId:'c1',startDate:D1,deadline:D2,targetItems:1}}));
 assert.equal(r.days[0].date,D1);assert.equal(r.forecast.plannedDistinctItems,1);
 assert.equal(r.progress.recordedCleanItems,0);
 assert.equal(r.forecast.risk,'opportunities-fit');
 assert.ok(r.actions.every(x=>x.code!=='review-next-exam-item'));
});

test('same-day relearning is reinforced before new practice, without advancing the ladder',()=>{
 const s=fixture(),a=s.quiz[0];event(s,'quiz',a,false,'2026-12-26');event(s,'quiz',a,true,'2026-12-26');
 const r=scheduleReviews(s,opts()).items.find(i=>i.itemId==='a');
 assert.equal(r.reviewPriority,'reinforce');assert.equal(r.intervalDays,1);assert.equal(r.successfulSpacedReviews,0);
 const p=createExamPlan(s,opts({availability:{defaultMinutes:10},examGoal:{courseId:'c1',startDate:T,deadline:T}}));
 assert.equal(p.days[0].sessions[0].item.itemId,'a');
});

test('81 independent exam schedules conserve actual known capacity, dates and unique opportunities',()=>{
 const s=fixture();event(s,'quiz',s.quiz[0],false,T);
 const dates=[T,D1,D2];let cases=0;
 for(const a of [0,10,30])for(const b of [0,10,30])for(const c of [0,10,30])for(const deadline of dates){
  s.tasks=[task('t',deadline,15)];
  const budgets=[a,b,c],r=createExamPlan(s,opts({availability:{byDate:Object.fromEntries(dates.map((d,i)=>[d,budgets[i]]))}}));
  const sessions=r.days.flatMap(d=>d.sessions);
  assert.equal(new Set(sessions.map(x=>x.item.key)).size,sessions.length);
  assert.equal(r.forecast.plannedDistinctItems,sessions.length);
  assert.equal(r.forecast.plannedMinutes,sessions.length*10);
  for(const [i,d] of r.days.entries()){
   assert.equal(d.taskAllocatedMinutes+d.allocatedMinutes+d.freeMinutes,budgets[i]);
   assert.ok(d.sessions.every(x=>x.earliestDate<=d.date&&d.date<=D2));
  }
  assert.ok(r.basePlan.days.every(d=>d.sessions.every(x=>d.date<=x.deadline)));
  assert.equal(r.progress.recordedCleanItems,0);cases++;
 }
 assert.equal(cases,81);
});

test('new standalone contract is immutable, serializable, deterministic and v2 compatible',()=>{
 const s=fixture(),before=JSON.stringify(s);s.sample=true;freeze(s);
 const x=createExamPlan(s,opts());assert.equal(x.sample,true);assert.equal(x.version,EXAM_INTELLIGENCE_VERSION);
 assert.deepEqual(x,createExamPlan(s,opts()));assert.deepEqual(JSON.parse(JSON.stringify(x)),x);
 assert.equal(analyzeProgress(s,opts()).version,2);
 assert.equal(JSON.stringify({...s,sample:false}),before);
});

test('explicit small target saves the feasible later slot for a relearning item over a new card today',()=>{
 const s=fixture(),a=s.quiz[0];event(s,'quiz',a,false,T);event(s,'quiz',a,true,T);
 const r=createExamPlan(s,opts({availability:{defaultMinutes:10},examGoal:{courseId:'c1',startDate:T,deadline:D2,targetItems:1}}));
 assert.equal(r.days[0].sessions.length,0);assert.equal(r.days[1].sessions[0].item.itemId,'a');
 assert.equal(r.forecast.plannedDistinctItems,1);
});

test('forecast explains fragmented minutes separately from a due-date constraint',()=>{
 const s=fixture();
 const r=createExamPlan(s,opts({availability:{defaultMinutes:7},examGoal:{courseId:'c1',startDate:T,deadline:D2,targetItems:2}}));
 assert.equal(r.forecast.knownSpareMinutes,21);
 assert.equal(r.forecast.knownWholeReviewSlots,0);assert.equal(r.forecast.additionalMinutesAtLeast,0);
 assert.ok(r.forecast.reasons.some(x=>x.code==='fragmented-capacity'));
 const a=s.quiz[0];for(const date of ['2026-12-20','2026-12-21','2026-12-24'])event(s,'quiz',a,true,date);
 s.quiz=[a];s.flashcards=[];
 const constrained=createExamPlan(s,opts({availability:{byDate:{[T]:30,[D1]:30,[D2]:0}},examGoal:{courseId:'c1',startDate:T,deadline:D2,targetItems:1}}));
 assert.equal(constrained.forecast.knownWholeReviewSlots,6);
 assert.ok(constrained.forecast.reasons.some(x=>x.code==='review-date-constraint'));
 assert.equal(constrained.forecast.plannedDistinctItems,0);
});

test('no current goal plan cannot suggest an unallocated low-priority item in place of reserved relearning',()=>{
 const s=fixture(),a=s.quiz[0];event(s,'quiz',a,false,T);event(s,'quiz',a,true,T);
 const r=createExamPlan(s,opts({availability:{defaultMinutes:10},examGoal:{courseId:'c1',startDate:T,deadline:D2,targetItems:1}}));
 assert.ok(!r.actions.some(x=>x.code==='review-next-exam-item'));
});

test('ambiguous duplicate active text is excluded from paired longitudinal comparisons',()=>{
 const s=fixture(),[a,b]=s.quiz;
 for(const d of ['2026-12-21','2026-12-22','2026-12-23'])for(const q of [a,b])event(s,'quiz',q,false,d);
 for(const d of ['2026-12-25','2026-12-26',T])for(const q of [a,b])event(s,'quiz',q,true,d);
 s.quiz.push({...a,id:'dup'});
 const r=topic(analyzeStudyTopics(s,opts({windowDays:4})),'m1');
 assert.equal(r.quiz.trend.commonItems,1);assert.equal(r.quiz.trend.errorRateDelta,null);
});

test('per-topic goal progress distinguishes recorded clean items from planned opportunities',()=>{
 const s=fixture();event(s,'quiz',s.quiz[0],true,T);
 const r=createExamPlan(s,opts()),bayes=r.topicProgress.find(t=>t.materialId==='m1'),rv=r.topicProgress.find(t=>t.materialId==='m2');
 assert.deepEqual([bayes.currentItems,bayes.recordedCleanItems,bayes.pendingItems,bayes.plannedItems],[3,1,2,2]);
 assert.deepEqual([rv.currentItems,rv.recordedCleanItems,rv.pendingItems,rv.plannedItems],[1,0,1,1]);
 assert.equal(bayes.recordedCoverageRate,1/3);assert.equal(rv.recordedCoverageRate,0);
});
