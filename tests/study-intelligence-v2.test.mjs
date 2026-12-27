import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../public/core.js';
import {recordPractice} from '../public/workspace-agent.js';
import {analyzeLearningProfile,analyzeProgress,createStudyPlan,scheduleReviews,STUDY_INTELLIGENCE_VERSION} from '../public/study-intelligence.js';

// Explicitly synthetic, deterministic test fixtures; no student records.
const T='2026-12-27',D1='2026-12-28',D2='2026-12-29';
const state=()=>initialState();
const opts=(extra={})=>({today:T,timeZone:'Asia/Ho_Chi_Minh',horizonDays:3,availability:{defaultMinutes:60},...extra});
const course=(id,grade=null)=>({id,name:'Course '+id,grade,credits:3});
const material=(id,courseId,title)=>({id,courseId,title});
const item=(id,source,fields={})=>({id,source,question:'Question '+id,answer:'Answer '+id,...fields});
const task=(id,courseId,date,minutes,fields={})=>({id,courseId,date,minutes,title:'Task '+id,priority:'medium',difficulty:'easy',done:false,...fields});
const event=(s,kind,i,correct,date)=>recordPractice(s,kind,i,correct?i.answer:'Wrong',correct,date);
const byCourse=(p,id)=>p.courses.find(c=>c.courseId===id);
const byTask=(p,id)=>p.tasks.find(t=>t.id===id);
const readonly=s=>{if(s&&typeof s==='object'){Object.values(s).forEach(readonly);Object.freeze(s);}return s;};
function addCourseEvidence(s,{id='weak',grade=null,correct=false,kind='quiz'}={}){
 const title='Material '+id;
 s.courses.push(course(id,grade));s.docs.push(material('m-'+id,id,title));
 const a=item(id+'-a',title),b=item(id+'-b',title);
 s[kind==='quiz'?'quiz':'flashcards'].push(a,b);
 for(const [i,date] of ['2026-12-23','2026-12-25','2026-12-26'].entries())event(s,kind,i===1?b:a,correct,date);
 return {a,b};
}
const goal=(minutes,extra={})=>({startDate:T,deadline:D1,minutes,...extra});

test('empty profile abstains; real grades are separate from skill evidence',()=>{
 const s=state();s.courses=[course('zero',0),course('high',4),course('missing'),course('bad',8)];
 const p=analyzeLearningProfile(s,opts());
 assert.equal(p.version,2);assert.equal(p.version,STUDY_INTELLIGENCE_VERSION);
 assert.deepEqual(p.strengths,[]);assert.deepEqual(p.weaknesses,[]);
 assert.equal(byCourse(p,'zero').recordedGrade,0);
 assert.equal(byCourse(p,'high').recordedGrade,4);
 assert.equal(byCourse(p,'bad').recordedGrade,null);
 assert.equal(byCourse(p,'missing').recordedGrade,null);
 assert.equal(byCourse(p,'high').quiz.accuracy,null);
 assert.equal(byCourse(p,'high').quiz.signal,'insufficient-evidence');
 assert.equal(analyzeProgress(s,opts()).goalForecast,null);
});

test('quiz outcomes are separate from flashcard self-ratings and recorded grades',()=>{
 const s=state(),{a,b}=addCourseEvidence(s,{id:'mixed',grade:3.8});
 s.flashcards.push(a,b);
 for(const [i,date] of ['2026-12-23','2026-12-25','2026-12-26'].entries())event(s,'flashcard',i===1?b:a,true,date);
 const p=analyzeLearningProfile(s,opts()),c=byCourse(p,'mixed');
 assert.equal(c.recordedGrade,3.8);
 assert.equal(c.quiz.signal,'needs-relearning');assert.equal(c.quiz.failedObservations,3);
 assert.equal(c.flashcards.signal,'consistent-success');assert.equal(c.flashcards.correct,3);
 assert.ok(p.weaknesses.some(x=>x.scope==='course'&&x.kind==='quiz'&&x.courseId==='mixed'));
 assert.ok(p.strengths.some(x=>x.scope==='source'&&x.kind==='flashcard'&&x.materialId==='m-mixed'));
 assert.equal(p.items.length,4);
});

test('retries on one day cannot manufacture strength or erase a failed observation',()=>{
 const s=state();s.courses=[course('a')];s.docs=[material('m','a','S')];
 const a=item('a','S'),b=item('b','S');s.quiz=[a,b];
 event(s,'quiz',a,false,T);
 for(let n=0;n<20;n++)event(s,'quiz',a,true,T);
 event(s,'quiz',b,true,T);
 const p=analyzeLearningProfile(s,opts()),q=p.courses[0].quiz;
 assert.equal(q.attempts,22);assert.equal(q.observations,2);assert.equal(q.failedObservations,1);
 assert.equal(q.activeDays,1);assert.equal(q.signal,'insufficient-evidence');
 assert.equal(p.items.find(x=>x.question===a.question).lastCorrect,true);
});

test('one repeated item does not imply broad course skill; individual item can be classified',()=>{
 const s=state();s.courses=[course('a')];s.docs=[material('m','a','S')];
 const a=item('a','S');s.quiz=[a];
 for(const d of ['2026-12-23','2026-12-25',T])event(s,'quiz',a,true,d);
 const p=analyzeLearningProfile(s,opts());
 assert.equal(p.courses[0].quiz.signal,'insufficient-evidence');
 assert.equal(p.items[0].evidence.signal,'consistent-success');
 assert.deepEqual(p.strengths.map(x=>x.scope),['item']);
});

test('profile uses bounded local-date window and skips invalid/future records',()=>{
 const s=state(),a=item('a','S');s.quiz=[a];
 event(s,'quiz',a,false,'2026-12-24T18:00:00Z'); // 25th locally
 event(s,'quiz',a,true,'2026-12-26T18:00:00Z'); // 27th locally
 event(s,'quiz',a,false,'2026-12-23');
 event(s,'quiz',a,false,'2026-12-27T18:00:00Z'); // future locally
 s.practiceHistory.push({kind:'quiz',question:'a',answer:'b',date:T,correct:'yes'});
 const p=analyzeLearningProfile(s,opts({windowDays:3}));
 assert.equal(p.from,'2026-12-25');assert.equal(p.items[0].evidence.attempts,2);
 assert.equal(p.invalidAttempts,2);
 assert.throws(()=>analyzeLearningProfile(s,opts({windowDays:0})),RangeError);
});

test('ambiguous titles, duplicate IDs, boundary truncation and edited titles never imply course links',()=>{
 const s=state();s.courses=[course('a'),course('b'),course('b')];
 const long='X'.repeat(120);
 s.docs=[material('1','a','Same'),material('2','a','Same'),material('3','a','DupID'),material('3','a','Other'),material('4','b','DupCourse'),material('5','a',long),material('6','a','Renamed')];
 for(const [i,source] of ['Same','DupID','DupCourse',long,'Old name'].entries())event(s,'quiz',item('q'+i,source),false,T);
 const p=analyzeLearningProfile(s,opts());
 assert.ok(p.sources.every(x=>x.courseId===null));
 assert.equal(p.sources.find(x=>x.source==='DupCourse').materialId,'4');
 assert.ok(p.sources.filter(x=>x.source!=='DupCourse').every(x=>x.materialId===null));
 assert.equal(byCourse(p,'b'),undefined);
});

test('truncated catalog and ambiguous active item identity never provide exact action links',()=>{
 const s=state(),a=item('q','S');s.courses=[course('a')];
 s.docs=[material('m','a','S'),...Array.from({length:1000},(_,i)=>material('m'+i,'a','Other '+i))];
 s.quiz=[a,{...a,id:'duplicate'}];event(s,'quiz',a,false,T);
 let p=analyzeLearningProfile(s,opts());
 assert.ok(p.truncated.includes('docs'));assert.equal(p.items[0].materialId,null);assert.equal(p.items[0].item,null);
 assert.equal(scheduleReviews(s,opts()).items[0].identityQuality,'duplicate-history-text');
 s.quiz=[item('q','S',{question:'Q'.repeat(350)})];s.practiceHistory=[];event(s,'quiz',s.quiz[0],false,T);
 p=analyzeLearningProfile(s,opts());
 assert.equal(p.items[0].item,null);assert.equal(scheduleReviews(s,opts()).items[0].lastReviewed,null);
});

test('repeated lapses cap intervals, then expand gradually after clean spaced successes',()=>{
 const s=state(),a=item('q','S');s.quiz=[a];
 for(const [date,ok] of [['2026-12-15',false],['2026-12-16',false],['2026-12-17',true],['2026-12-18',true],['2026-12-21',true]])event(s,'quiz',a,ok,date);
 let r=scheduleReviews(s,opts()).items[0];
 assert.equal(r.recentFailedDays,2);assert.equal(r.intervalDays,3);assert.equal(r.dueDate,'2026-12-24');
 assert.equal(r.intervalReason,'repeat-lapse-cap');assert.equal(r.reviewPriority,'reinforce');
 event(s,'quiz',a,true,'2026-12-24');
 r=scheduleReviews(s,opts()).items[0];
 assert.equal(r.recentFailedDays,1);assert.equal(r.intervalDays,7);assert.equal(r.dueDate,'2026-12-31');
 assert.equal(r.successfulSpacedReviews,4);
});

test('review queue prioritizes actual failures over routine overdue or new items',()=>{
 const s=state(),a=item('failed','S'),b=item('routine','S'),c=item('new','S');s.quiz=[b,c,a];
 event(s,'quiz',a,false,T);event(s,'quiz',b,true,'2026-12-21');
 const r=scheduleReviews(s,opts());
 assert.deepEqual(r.due.map(x=>x.itemId),['failed','routine','new']);
 const p=createStudyPlan(s,opts({availability:{byDate:{[T]:5,[D1]:0,[D2]:0}},reviewMinutesPerItem:5}));
 assert.equal(p.days[0].sessions[0].itemId,'failed');assert.equal(p.days[0].sessions[0].reviewPriority,'relearn');
 assert.equal(s.practiceHistory.length,2);
});

test('adaptive planner favors evidence-based weak subject at matching priority without changing effort',()=>{
 const s=state();addCourseEvidence(s,{id:'z-weak'});addCourseEvidence(s,{id:'a-strong',correct:true});
 s.tasks=[task('a','a-strong',D1,60),task('z','z-weak',D1,60)];
 const p=createStudyPlan(s,opts());
 assert.deepEqual(p.days[0].sessions.map(x=>[x.taskId,x.minutes]),[['z',25],['z',25],['z',10]]);
 assert.equal(byTask(p,'z').learningSignal,'needs-relearning');
 assert.equal(byTask(p,'z').focusMinutes,25);assert.equal(byTask(p,'z').effortMinutes,60);
 assert.equal(byTask(p,'a').learningSignal,'consistent-success');assert.equal(p.summary.remainingTaskMinutes,0);
});

test('flashcard self-ratings and grade alone cannot alter task priority',()=>{
 const s=state();addCourseEvidence(s,{id:'z',kind:'flashcard',grade:0});s.courses.push(course('a',4));
 s.tasks=[task('a','a',D1,60),task('z','z',D1,60)];
 const p=createStudyPlan(s,opts());
 assert.equal(byTask(p,'z').learningSignal,'insufficient-evidence');
 assert.equal(byTask(p,'z').focusMinutes,60);assert.equal(p.days[0].sessions[0].taskId,'a');
});

test('adaptive preference cannot override a feasible urgency constraint or high explicit priority',()=>{
 const s=state();addCourseEvidence(s,{id:'weak'});s.courses.push(course('other'));
 s.tasks=[task('early','other',T,60,{priority:'low'}),task('weak','weak',D1,60,{priority:'high'})];
 let p=createStudyPlan(s,opts());assert.equal(p.days[0].sessions[0].taskId,'early');
 assert.equal(p.summary.remainingTaskMinutes,0);
 s.tasks=[task('explicit','other',D1,60,{priority:'high'}),task('weak','weak',D1,60,{priority:'low'})];
 p=createStudyPlan(s,opts());assert.equal(p.days[0].sessions[0].taskId,'explicit');
});

test('adaptive planning conserves effort and feasible deadline prefixes across 243 independent cases',()=>{
 const s=state();addCourseEvidence(s,{id:'weak'});s.courses.push(course('other'));
 const days=[T,D1,D2];let cases=0;
 for(const a of [0,30,60])for(const b of [0,30,60])for(const c of [0,30,60])for(const d of days)for(const e of days){
  s.tasks=[task('weak','weak',d,45),task('other','other',e,35)];
  const budgets=[a,b,c],p=createStudyPlan(s,opts({availability:{byDate:Object.fromEntries(days.map((day,i)=>[day,budgets[i]]))}}));
  const feasible=days.every((day,i)=>s.tasks.filter(t=>t.date<=day).reduce((n,t)=>n+t.minutes,0)<=budgets.slice(0,i+1).reduce((n,v)=>n+v,0));
  if(feasible)assert.equal(p.summary.remainingTaskMinutes,0);
  assert.equal(p.summary.scheduledTaskMinutes+p.summary.remainingTaskMinutes,80);
  for(const [i,day] of p.days.entries()){
   assert.ok(day.allocatedMinutes<=budgets[i]);
   assert.equal(day.allocatedMinutes,day.sessions.reduce((n,x)=>n+x.minutes,0));
   assert.ok(day.sessions.every(x=>day.date<=x.deadline));
  }cases++;
 }
 assert.equal(cases,243);
});

test('risk explanation reports cumulative workload, buffer and uncertainty, not a probability',()=>{
 const s=state();s.tasks=[task('a','',D1,60),task('b','',D1,60)];
 const p=createStudyPlan(s,opts({availability:{defaultMinutes:40}}));
 const r=byTask(p,'b').riskExplanation;
 assert.equal(r.knownWorkThroughDeadline,120);assert.equal(r.knownCapacityThroughDeadline,80);
 assert.equal(r.knownBufferMinutes,-40);assert.equal(r.daysUntilDeadline,1);
 assert.equal(r.confidence,'conditional');assert.equal(r.code,'shortfall');
 const unknown=createStudyPlan(s,opts({availability:{byDate:{[T]:40,[D1]:null}}}));
 assert.equal(byTask(unknown,'b').riskExplanation.confidence,'incomplete');
 assert.equal(byTask(unknown,'b').riskExplanation.unknownAvailabilityDays,1);
 s.tasks.push({id:'bad'});
 assert.equal(byTask(createStudyPlan(s,opts()),'b').riskExplanation.confidence,'incomplete');
});

test('explicit study goal counts only logged minutes in range and does not double count today',()=>{
 const s=state();s.studyLog=[{date:T,minutes:20},{date:'2026-12-26',minutes:50},{date:D1,minutes:999}];
 s.tasks=[task('a','',D1,40),task('b','',D1,40)];
 const r=analyzeProgress(s,opts({studyGoal:goal(100)})),g=r.goalForecast;
 assert.deepEqual(g,r.plan.goalForecast);assert.equal(g.recordedMinutes,20);assert.equal(g.knownCapacityMinutes,100);
 assert.equal(g.plannedMinutes,80);assert.equal(g.remainingMinutes,80);assert.equal(g.risk,'fits-known-plan');
 assert.equal(g.confidence,'incomplete');assert.equal(g.incompleteLogs,true);
 assert.deepEqual(g.suggestedSlots,[]);assert.equal(g.unallocatedKnownMinutes,20);
});

test('goal suggests only declared unallocated slots; no invented tasks, logs or completion',()=>{
 const s=state();s.studyLog=[{date:T,minutes:20}];s.tasks=[task('a','',D1,20)];
 const before=JSON.stringify(s),r=analyzeProgress(s,opts({studyGoal:goal(100)})),g=r.goalForecast;
 assert.equal(g.risk,'unplanned');assert.equal(g.plannedMinutes,20);assert.equal(g.unplannedMinutes,60);
 assert.deepEqual(g.suggestedSlots,[{date:T,minutes:20},{date:D1,minutes:40}]);
 assert.equal(g.unscheduledAfterSuggestionsMinutes,0);assert.equal(g.confidence,'conditional');
 assert.equal(r.plan.summary.scheduledTaskMinutes,20);
 assert.ok(r.recommendations.some(x=>x.code==='review-study-goal'));
 assert.equal(JSON.stringify(s),before);
});

test('goal distinguishes achieved, expired, shortfall, unknown, tight and outside horizon',()=>{
 const s=state();s.studyLog=[{date:T,minutes:20},{date:'2026-12-26',minutes:30}];
 const forecast=(minutes,extra={})=>createStudyPlan(s,opts({studyGoal:goal(minutes),...extra})).goalForecast;
 assert.equal(forecast(10).risk,'achieved-recorded');
 assert.equal(forecast(150).risk,'shortfall');assert.equal(forecast(150).additionalKnownMinutesNeeded,30);
 assert.equal(forecast(150).unscheduledAfterSuggestionsMinutes,30);
 assert.equal(forecast(150,{availability:{byDate:{[T]:60,[D1]:null}}}).risk,'capacity-unknown');
 assert.equal(forecast(100,{studyGoal:goal(100,{deadline:'2026-12-30'})}).risk,'outside-horizon');
 const expired=forecast(60,{studyGoal:goal(60,{startDate:'2026-12-25',deadline:'2026-12-26'})});
 assert.equal(expired.risk,'expired-recorded-shortfall');assert.equal(expired.recordedMinutes,30);
 assert.deepEqual(expired.suggestedSlots,[]);assert.equal(expired.additionalKnownMinutesNeeded,null);
 s.tasks=[task('a','',D1,100)];assert.equal(forecast(120).risk,'tight');
 assert.throws(()=>forecast(0),RangeError);assert.throws(()=>forecast(100,{studyGoal:goal(100,{deadline:'2027-05-01'})}),RangeError);
});

test('goal future start excludes earlier planned minutes and logs',()=>{
 const s=state();s.studyLog=[{date:T,minutes:30}];s.tasks=[task('a','',T,30)];
 const g=createStudyPlan(s,opts({studyGoal:goal(80,{startDate:D1,deadline:D2})})).goalForecast;
 assert.equal(g.recordedMinutes,0);assert.equal(g.plannedMinutes,0);assert.equal(g.knownCapacityMinutes,120);
 assert.deepEqual(g.suggestedSlots,[{date:D1,minutes:60},{date:D2,minutes:20}]);
});

test('relearning targets exact current question; archived recommendation only targets a unique existing material',()=>{
 const s=state();s.courses=[course('a')];s.docs=[material('m','a','S')];
 const live=item('live','S'),archive=item('gone','S'),unlinked=item('lost','Unknown');s.quiz=[live];
 for(const i of [live,archive,unlinked])event(s,'quiz',i,false,T);
 let r=analyzeProgress(s,opts()),rec=r.recommendations.find(x=>x.code==='relearn-item');
 assert.equal(rec.item.itemId,'live');assert.equal(rec.item.index,0);assert.equal(rec.priority,'high');
 assert.deepEqual(rec.strategies,['analyze-quiz-errors','retry-without-options','spaced-review']);
 const archived=r.recommendations.filter(x=>x.code==='revisit-material');
 assert.equal(archived.length,1);assert.equal(archived[0].materialId,'m');
 assert.equal(r.learningProfile.items.find(x=>x.question===archive.question).item,null);
 s.docs.push(material('duplicate','a','S'));r=analyzeProgress(s,opts());
 assert.equal(r.recommendations.filter(x=>x.code==='revisit-material').length,0);
});

test('new APIs share a consistent immutable deterministic local snapshot',()=>{
 const s=state();addCourseEvidence(s);s.sample=true;s.tasks=[task('a','weak',D1,40)];
 const before=JSON.stringify(s);readonly(s);
 const p=analyzeLearningProfile(s,opts()),r=analyzeProgress(s,opts());
 const {version,sample,invalidAttempts,truncated,...profile}=p;
 assert.deepEqual(profile,r.learningProfile);assert.equal(sample,true);assert.equal(version,2);
 assert.equal(invalidAttempts,0);assert.deepEqual(truncated,[]);
 assert.deepEqual(r.plan,createStudyPlan(s,opts()));
 assert.deepEqual(r,analyzeProgress(s,opts()));assert.equal(JSON.stringify(s),before);
 assert.deepEqual(JSON.parse(JSON.stringify(r)),r);
});

test('NFC normalization never turns a truncated historical record into an exact active match',()=>{
 const s=state(),long='x'.repeat(348)+'e\u0301',active=item('q','S',{question:long.normalize('NFC')});
 s.quiz=[active];s.courses=[course('a')];s.docs=[material('m','a','S')];
 for(const date of ['2026-12-23','2026-12-25',T])event(s,'quiz',{...active,question:long},false,date);
 const p=analyzeLearningProfile(s,opts());
 assert.equal(p.items[0].item,null);assert.equal(p.items[0].identityQuality,'truncated-unmatched');
 assert.equal(p.items[0].evidence.signal,'insufficient-evidence');
 assert.equal(scheduleReviews(s,opts()).items[0].lastReviewed,null);
 const longSource='x'.repeat(118)+'e\u0301';
 s.docs=[material('m','a',longSource.normalize('NFC'))];s.practiceHistory=[];
 event(s,'quiz',item('q',longSource),false,T);
 assert.equal(analyzeLearningProfile(s,opts()).sources[0].courseId,null);
});

test('scheduled review becoming due outranks a backlog of new cards on that date',()=>{
 const s=state(),a=item('failed','S'),b=item('new','S');s.quiz=[a,b];
 event(s,'quiz',a,false,T);event(s,'quiz',a,true,T);
 // Zero capacity today, five minutes tomorrow; relearning is still more urgent.
 const p=createStudyPlan(s,opts({availability:{byDate:{[T]:0,[D1]:5,[D2]:0}},reviewMinutesPerItem:5}));
 // Same-day relearning has no repeated lapse, so it is routine and precedes new.
 assert.equal(p.days[1].sessions[0].itemId,'failed');
});

test('a malformed or truncated workload makes a study goal forecast incomplete',()=>{
 const s=state();s.tasks=[{id:'bad'}];
 const g=createStudyPlan(s,opts({studyGoal:goal(90)})).goalForecast;
 assert.equal(g.incompletePlan,true);assert.equal(g.confidence,'incomplete');
 assert.equal(g.risk,'unplanned');
});
