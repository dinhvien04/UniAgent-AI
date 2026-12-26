import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,sampleState,validateImport} from '../public/core.js';
import {recordPractice} from '../public/workspace-agent.js';
import {analyzeProgress,analyzeWeaknesses,createStudyPlan,scheduleReviews,STUDY_INTELLIGENCE_VERSION} from '../public/study-intelligence.js';

const TODAY='2026-12-26',D1='2026-12-27',D2='2026-12-28',D3='2026-12-29';
const task=(id,date,minutes,fields={})=>({id,title:'Task '+id,date,minutes,courseId:'',priority:'medium',done:false,...fields});
const card=(id='f1',fields={})=>({id,question:'Định lý Bayes là gì?',answer:'Xác suất có điều kiện',source:'Xác suất',...fields});
const quiz=(id='q1',fields={})=>({...card(id,fields),options:['Xác suất có điều kiện','Sai']});
const attempt=(kind,item,correct,date)=>({kind,question:item.question,answer:item.answer,source:item.source,correct,date});
const setup=(tasks=[])=>({...initialState(),tasks});
const options=(availability={defaultMinutes:60},additional={})=>({today:TODAY,horizonDays:3,availability,timeZone:'Asia/Ho_Chi_Minh',...additional});
const byId=(plan,id)=>plan.tasks.find(t=>t.id===id);
const allocated=(day,id)=>day.sessions.filter(s=>s.taskId===id).reduce((n,s)=>n+s.minutes,0);
const snapshot=s=>JSON.stringify(s);

test('empty and legacy v1 backups do not invent availability, grades, accuracy, progress or attempts',()=>{
 const old=initialState();delete old.practiceHistory;
 const s=validateImport(old),before=snapshot(s);
 const r=analyzeProgress(s,{today:TODAY,horizonDays:2});
 assert.equal(r.version,STUDY_INTELLIGENCE_VERSION);
 assert.equal(r.progress.tasks.completionRate,null);
 assert.equal(r.progress.practice.current.accuracy,null);
 assert.equal(r.progress.study.current.loggedMinutes,0);
 assert.equal(r.progress.study.deltaMinutes,null);
 assert.equal(r.plan.summary.unknownAvailabilityDays,2);
 assert.equal(r.plan.days[0].freeMinutes,null);
 assert.deepEqual(r.plan.tasks,[]);assert.deepEqual(r.reviews.items,[]);
 assert.ok(r.recommendations.some(r=>r.code==='enter-availability'));
 assert.equal(snapshot(s),before);
});

test('deadline feasibility outvotes priority when scarce capacity is needed today',()=>{
 const s=setup([task('urgent',TODAY,60,{priority:'low'}),task('later',D1,60,{priority:'high',difficulty:'hard'})]);
 const p=createStudyPlan(s,options({defaultMinutes:60}));
 assert.equal(allocated(p.days[0],'urgent'),60);
 assert.equal(allocated(p.days[1],'later'),60);
 assert.equal(p.summary.remainingTaskMinutes,0);
 assert.ok(p.days[1].sessions.every(s=>s.minutes<=25));
 assert.equal(byId(p,'urgent').risk,'tight');
});

test('priority can use slack before a lower priority earlier deadline without missing it',()=>{
 const s=setup([task('early',D1,30,{priority:'low'}),task('high',D2,60,{priority:'high'}),task('small',D2,15)]);
 const p=createStudyPlan(s,options({byDate:{[TODAY]:60,[D1]:30,[D2]:15}}));
 assert.equal(allocated(p.days[0],'high'),60);
 assert.equal(allocated(p.days[1],'early'),30);
 assert.equal(allocated(p.days[2],'small'),15);
 assert.equal(p.summary.remainingTaskMinutes,0);
});

test('same deadline scarce capacity favors priority, then explicit difficulty; no invented effort',()=>{
 const s=setup([task('a',TODAY,20,{priority:'low',difficulty:'hard'}),task('b',TODAY,50,{priority:'high'}),task('c',TODAY,50,{priority:'high'})]);
 const p=createStudyPlan(s,options({defaultMinutes:50},{difficultyByTask:{c:'hard'}}));
 assert.equal(allocated(p.days[0],'c'),50);
 assert.deepEqual(p.days[0].sessions.map(s=>s.minutes),[25,25]);
 assert.equal(byId(p,'c').effortMinutes,50);
 assert.equal(byId(p,'b').risk,'shortfall');
 assert.equal(byId(p,'a').shortfallMinutes,20);
 assert.equal(p.summary.maxKnownPrefixShortfall,70);
 assert.equal(p.days.slice(1).flatMap(d=>d.sessions).length,0);
});

test('date-specific zero, unknown capacity, reservations and actually recorded minutes are respected',()=>{
 const s=setup([task('a',D2,100)]);
 s.studyLog=[{date:TODAY,minutes:20},{date:TODAY,minutes:10},{date:'2026-12-25',minutes:300},{date:D1,minutes:60}];
 const p=createStudyPlan(s,options({defaultMinutes:60,byDate:{[D1]:0,[D2]:null},reservedByDate:{[TODAY]:10}}));
 assert.deepEqual(p.days.map(d=>d.capacityMinutes),[20,0,null]);
 assert.equal(p.summary.knownCapacityMinutes,20);
 assert.equal(p.summary.remainingTaskMinutes,80);
 assert.equal(byId(p,'a').risk,'capacity-unknown');
 assert.equal(byId(p,'a').unknownDaysThroughDeadline,1);
 assert.equal(p.diagnostics.invalidLogs,1);
});

test('shortfall uses cumulative workload, not the misleading individual task/capacity comparison',()=>{
 const s=setup([task('one',D1,60),task('two',D1,60)]);
 const result=analyzeProgress(s,options({defaultMinutes:40}));
 assert.equal(result.plan.summary.maxKnownPrefixShortfall,40);
 assert.equal(result.plan.summary.scheduledTaskMinutes,80);
 assert.equal(result.plan.summary.remainingTaskMinutes,40);
 const rec=result.recommendations.find(r=>r.code==='reallocate-deadline-capacity');
 assert.equal(rec.additionalMinutesAtLeast,40);
 assert.equal(rec.taskIds.length,1);
 assert.ok(result.plan.days[2].sessions.length===0);
});

test('already overdue recovery remains labelled; newly missed deadlines never silently move',()=>{
 const s=setup([task('old','2026-12-25',60,{priority:'high'}),task('today',TODAY,30,{priority:'low'}),task('late',D1,120,{priority:'low'})]);
 const p=createStudyPlan(s,options({defaultMinutes:60}));
 assert.equal(allocated(p.days[0],'today'),30);
 assert.equal(byId(p,'old').risk,'overdue');
 assert.equal(byId(p,'late').risk,'shortfall');
 for(const d of p.days)for(const session of d.sessions){
  if(session.taskId==='old')assert.equal(session.recovery,true);
  else assert.ok(d.date<=session.deadline);
 }
});

test('unknown effort, completed, undated and outside-horizon tasks use honest distinct states',()=>{
 const s=setup([task('unknown',TODAY,0),task('completed',TODAY,60,{done:true,completedAt:TODAY}),
  task('known',D1,20),task('undated','',20),task('far','2027-03-01',100)]);
 const p=createStudyPlan(s,options({defaultMinutes:60}));
 assert.equal(byId(p,'unknown').effortMinutes,null);
 assert.equal(byId(p,'unknown').risk,'unknown-effort');
 assert.equal(byId(p,'known').risk,'incomplete-estimates');
 assert.equal(byId(p,'completed'),undefined);
 assert.equal(byId(p,'undated').risk,'undated');
 assert.equal(byId(p,'far').risk,'outside-horizon');
 assert.equal(byId(p,'far').shortfallMinutes,null);
 assert.equal(p.summary.unknownEffortTasks,1);
});

test('same-day retries cannot pump spaced intervals and a failed day resets success streak',()=>{
 const f=card(),s=setup();s.flashcards=[f];
 const add=(ok,date)=>s.practiceHistory.push(attempt('flashcard',f,ok,date));
 add(true,'2026-12-20T02:00:00Z');add(true,'2026-12-20T03:00:00Z');
 add(true,'2026-12-21T02:00:00Z');
 let r=scheduleReviews(s,options()).items[0];
 assert.equal(r.intervalDays,3);assert.equal(r.dueDate,'2026-12-24');
 add(true,'2026-12-22T03:00:00Z'); // early
 r=scheduleReviews(s,options()).items[0];assert.equal(r.dueDate,'2026-12-24');
 add(true,'2026-12-24T03:00:00Z');
 r=scheduleReviews(s,options()).items[0];assert.equal(r.intervalDays,7);assert.equal(r.dueDate,'2026-12-31');
 add(false,'2026-12-26T03:00:00Z');
 r=scheduleReviews(s,options()).items[0];assert.equal(r.dueDate,TODAY);assert.equal(r.lastCorrect,false);
 add(true,'2026-12-26T04:00:00Z');
 r=scheduleReviews(s,options()).items[0];
 assert.equal(r.dueDate,D1);assert.equal(r.intervalDays,1);assert.equal(r.successfulSpacedReviews,0);assert.equal(r.lapses,1);
});

test('spaced intervals cap at 90 calendar days, not exponential overflow',()=>{
 const f=card(),s=setup();s.flashcards=[f];let review='2024-01-01';
 for(let i=0;i<12;i++){
  s.practiceHistory.push(attempt('flashcard',f,true,review));
  review=scheduleReviews(s,{today:review}).items[0].dueDate;
 }
 const r=scheduleReviews(s,{today:review}).items[0];
 assert.equal(r.intervalDays,90);assert.equal(r.status,'due');
});

test('failed review on local day after UTC midnight offset and future attempts are handled',()=>{
 const f=card(),s=setup();s.flashcards=[f];
 s.practiceHistory=[attempt('flashcard',f,true,'2026-12-25T18:30:00Z'),
  attempt('flashcard',f,false,'2026-12-26T21:00:00Z'),
  attempt('flashcard',f,true,'2026-02-30T08:00:00Z')];
 const r=scheduleReviews(s,{today:TODAY,timeZone:'Asia/Ho_Chi_Minh'});
 assert.equal(r.items[0].lastReviewed,TODAY);
 assert.equal(r.items[0].dueDate,D1);
 assert.equal(r.invalidAttempts,2);
});

test('date-only legacy attempts and unsorted ISO history replay deterministically',()=>{
 const f=card(),s=setup();s.flashcards=[f];
 s.practiceHistory=[attempt('flashcard',f,true,'2026-12-24'),attempt('flashcard',f,true,'2026-12-20'),attempt('flashcard',f,true,'2026-12-21')];
 const r=scheduleReviews(s,{today:TODAY});
 assert.equal(r.items[0].dueDate,'2026-12-31');
 assert.equal(r.items[0].observedDays,3);
 assert.equal(r.items[0].intervalDays,7);
});

test('review uses exact normalized identity, separate quiz and flashcards, active set only',()=>{
 const f=card(),q=quiz(),s=setup();
 s.flashcards=[f,card('same',{question:f.question.normalize('NFD')}),card('changed',{answer:'new answer'}),card('other',{source:'Khác'})];
 s.quiz=[q];
 s.practiceHistory=[attempt('flashcard',f,false,'2026-12-25'),attempt('quiz',q,true,TODAY),
  attempt('flashcard',card('archived',{question:'Removed question'}),true,TODAY)];
 const r=scheduleReviews(s,options());
 assert.equal(r.duplicateItems,1);
 assert.equal(r.counts.total,4);
 assert.equal(r.items.find(x=>x.itemId==='f1').status,'overdue');
 assert.equal(r.items.find(x=>x.itemId==='q1').status,'scheduled');
 assert.equal(r.items.find(x=>x.itemId==='changed').status,'new');
 assert.equal(r.items.find(x=>x.itemId==='other').status,'new');
 assert.ok(!r.items.some(x=>x.question==='Removed question'));
 assert.equal(scheduleReviews(s,{today:TODAY,includeQuiz:false}).counts.total,3);
});

test('truncated long active items are not silently joined to ambiguous old history',()=>{
 const f=card('long',{question:'x'.repeat(351)}),g=card('long2',{question:'x'.repeat(350)+'y'}),s=setup();
 s.flashcards=[f,g];recordPractice(s,'flashcard',f,'Known',true,'2026-12-26T03:00:00Z');
 const r=scheduleReviews(s,options());
 assert.equal(r.truncatedItems,2);
 assert.equal(r.counts.new,2);
 assert.notEqual(r.items[0].key,r.items[1].key);
 assert.ok(r.items.every(x=>x.identityQuality==='truncated-unmatched'));
});

test('weakness uses source and both practice types, counts failed item-days, retains evidence sample size',()=>{
 const f=card(),q=quiz(),s=setup();
 s.courses=[{id:'c1',name:'Statistics',credits:3}];
 s.docs=[{id:'d1',title:'Xác suất',courseId:'c1',text:'Bayes'}];s.flashcards=[f];s.quiz=[q];
 for(const [kind,item,ok,date] of [
  ['quiz',q,false,'2026-12-23'],['quiz',q,true,'2026-12-23'],['quiz',q,true,'2026-12-23'],
  ['flashcard',f,false,'2026-12-24'],['flashcard',f,true,'2026-12-25'],
  ['quiz',quiz('q2',{source:'Other'}),false,'2026-12-25']
 ])s.practiceHistory.push(attempt(kind,item,ok,date));
 const r=analyzeWeaknesses(s,options());
 const main=r.sources.find(x=>x.source==='Xác suất');
 assert.equal(main.courseId,'c1');assert.equal(main.attempts,5);
 assert.equal(main.observations,3);assert.equal(main.failedObservations,2);
 assert.equal(main.quiz.attempts,3);assert.equal(main.flashcard.attempts,2);
 assert.equal(main.signal,'needs-review');
 assert.equal(r.sources.find(x=>x.source==='Other').signal,'limited-evidence');
 const rec=analyzeProgress(s,options()).recommendations.find(r=>r.code==='target-weak-source');
 assert.deepEqual(rec.strategies,['analyze-quiz-errors','retry-without-options','active-recall','spaced-review']);
 s.docs.push({id:'d2',title:'Xác suất',courseId:'c1'});
 assert.equal(analyzeWeaknesses(s,options()).sources.find(x=>x.source==='Xác suất').courseId,null);
});

test('weakness window excludes stale, invalid and future attempts; no claims of mastery',()=>{
 const f=card(),s=setup();s.practiceHistory=[
  attempt('flashcard',f,false,'2026-10-01'),attempt('quiz',f,true,'2026-12-20'),
  attempt('quiz',f,true,'2026-12-21'),attempt('quiz',f,true,TODAY),
  attempt('quiz',f,false,'2027-01-01'),{...attempt('quiz',f,true,TODAY),correct:'true'}
 ];
 const report=analyzeWeaknesses(s,{today:TODAY,windowDays:7});
 assert.equal(report.attempts,3);assert.equal(report.invalidAttempts,2);
 assert.equal(report.sources[0].signal,'no-recent-errors');
 assert.equal(report.sources[0].errorRate,0);
});

test('review planning uses user-confirmed duration, never fabricates review results or crowds out due work',()=>{
 const f=card(),s=setup([task('due',TODAY,30)]);s.flashcards=[f];
 s.practiceHistory=[attempt('flashcard',f,false,'2026-12-25')];
 const before=snapshot(s);
 const p=createStudyPlan(s,options({byDate:{[TODAY]:30,[D1]:5,[D2]:10}},{reviewMinutesPerItem:10}));
 assert.equal(p.days[0].sessions.some(s=>s.kind==='review'),false);
 assert.equal(p.days[1].sessions.length,0);
 assert.equal(p.days[2].sessions[0].kind,'review');
 assert.equal(p.summary.reviewMinutes,10);
 assert.equal(p.summary.reviewItemsScheduled,1);
 assert.equal(p.summary.reviewItemsUnscheduled,0);
 assert.equal(createStudyPlan(s,options()).summary.reviewItemsUnscheduled,null);
 assert.equal(snapshot(s),before);
});

test('progress measures logged windows and actual correct responses, not unlogged study or future completions',()=>{
 const f=card(),s=setup([task('completed',TODAY,30,{done:true,completedAt:TODAY}),task('pending','2026-12-25',30)]);
 s.studyLog=[{date:TODAY,minutes:25,taskId:'completed'},{date:TODAY,minutes:25,taskId:'completed'},
  {date:'2026-12-18',minutes:60},{date:'2026-12-19',minutes:15},{date:'2026-12-20',minutes:10},
  {date:D1,minutes:480},{date:TODAY,minutes:-5}];
 s.practiceHistory=[attempt('quiz',f,false,'2026-12-18'),attempt('quiz',f,true,TODAY)];
 const r=analyzeProgress(s,options());
 assert.deepEqual(r.progress.tasks,{total:2,completed:1,pending:1,completionRate:.5,overdue:1,completedLast7:1});
 assert.equal(r.progress.study.current.loggedMinutes,35);
 assert.equal(r.progress.study.previous.loggedMinutes,75);
 assert.equal(r.progress.study.deltaMinutes,-40);assert.equal(r.progress.practice.accuracyDelta,1);
 assert.equal(r.diagnostics.invalidLogs,2);assert.equal(r.diagnostics.duplicateLinkedLogs,1);
 assert.ok(r.recommendations.some(r=>r.code==='review-study-consistency'));
 assert.equal(r.plan.days[0].loggedMinutes,25);
});

test('sample workspace is marked and snapshot calls are deterministic/non-mutating',()=>{
 const s=sampleState(TODAY),before=snapshot(s);
 const a=analyzeProgress(s,options()),b=analyzeProgress(s,options());
 assert.equal(a.sample,true);assert.deepEqual(a,b);assert.equal(snapshot(s),before);
 assert.equal(a.progress.tasks.total,4);assert.equal(a.progress.practice.current.accuracy,null);
});

test('malformed input fails explicitly or is skipped with diagnostics; dangerous object keys are ordinary IDs',()=>{
 const s=setup([null,task('bad','2026-02-30',30),task('constructor',TODAY,10),task('constructor',TODAY,20),task('known',TODAY,'10')]);
 s.studyLog=[null,{date:TODAY,minutes:Infinity}];s.practiceHistory=[null];
 const p=createStudyPlan(s,options());
 assert.equal(p.diagnostics.invalidTasks,3);assert.equal(p.diagnostics.invalidLogs,2);
 assert.equal(p.diagnostics.invalidAttempts,1);assert.equal(p.summary.totalTaskMinutes,20);
 assert.equal(byId(p,'constructor').difficulty,'unknown');
 for(const invalid of [
  {today:'2026-02-30'}, {today:TODAY,horizonDays:0}, {today:TODAY,horizonDays:91},
  {today:TODAY,availability:{defaultMinutes:-1}}, {today:TODAY,availability:{byDate:{[TODAY]:undefined}}},
  {today:TODAY,availability:{byDate:{wrong:1}}}, {today:TODAY,reviewMinutesPerItem:0},
  {today:TODAY,difficultyByTask:{a:'impossible'}}
 ])assert.throws(()=>createStudyPlan(s,invalid));
 assert.throws(()=>scheduleReviews(s,{today:TODAY,timeZone:'bogus'}),RangeError);
});

test('calendar crosses leap day/year boundaries and capacity never becomes negative',()=>{
 const s=setup([task('a','2028-03-01',10)]);
 const p=createStudyPlan(s,{today:'2028-02-28',horizonDays:3,availability:{defaultMinutes:10,reservedByDate:{'2028-02-28':20}}});
 assert.deepEqual(p.days.map(d=>d.date),['2028-02-28','2028-02-29','2028-03-01']);
 assert.equal(p.days[0].capacityMinutes,0);assert.equal(p.summary.remainingTaskMinutes,0);
 assert.deepEqual(createStudyPlan(setup(),{today:'2026-12-31',horizonDays:2}).days.map(d=>d.date),['2026-12-31','2027-01-01']);
});

// Independent capacity oracle: with divisible tasks and no release constraints,
// a schedule exists iff every deadline prefix has total effort <= available minutes.
// Compare a finite grid of inputs independently; no mocked provider or student data.
test('exhaustive 729 capacity/deadline combinations meet feasible prefixes and conserve minutes',()=>{
 let checked=0,feasible=0;
 for(const c0 of [0,10,20])for(const c1 of [0,10,20])for(const c2 of [0,10,20])
 for(const a of [5,10,15])for(const b of [5,10,15])for(const c of [5,10,15]){
  const s=setup([task('a',TODAY,a,{priority:'low'}),task('b',D1,b,{priority:'medium'}),task('c',D2,c,{priority:'high',difficulty:'hard'})]);
  const p=createStudyPlan(s,options({byDate:{[TODAY]:c0,[D1]:c1,[D2]:c2}}));
  const possible=a<=c0&&a+b<=c0+c1&&a+b+c<=c0+c1+c2;
  if(possible){feasible++;assert.equal(p.summary.remainingTaskMinutes,0,JSON.stringify({c0,c1,c2,a,b,c}));}
  for(const d of p.days){
   assert.ok(d.allocatedMinutes<=d.capacityMinutes);
   assert.equal(d.allocatedMinutes+d.freeMinutes,d.capacityMinutes);
   assert.equal(d.sessions.reduce((n,s)=>n+s.minutes,0),d.allocatedMinutes);
   for(const session of d.sessions)assert.ok(d.date<=session.deadline&&session.minutes>0);
  }
  for(const j of p.tasks)assert.equal(j.scheduledMinutes+j.remainingMinutes,j.effortMinutes);
  checked++;
 }
 assert.equal(checked,729);assert.ok(feasible>0);
});

test('course progress uses exact existing course IDs; unlinked tasks are not assigned by name',()=>{
 const s=setup([task('a',TODAY,20,{courseId:'c1',done:true,completedAt:TODAY}),
  task('b',D1,30,{courseId:'c1'}),task('c',D2,0,{courseId:'c1'}),
  task('d',TODAY,45,{courseId:'missing'})]);
 s.courses=[{id:'c1',name:'Toán',credits:3},{id:'c2',name:'Tin học',credits:4}];
 const p=analyzeProgress(s,options()).progress;
 assert.deepEqual(p.byCourse.map(c=>[c.courseId,c.completionRate,c.pendingKnownMinutes,c.pendingUnknownEffort]),[['c1',1/3,30,1],['c2',null,0,0]]);
 assert.equal(p.unassignedTasks.total,1);
});

test('oversized imported histories prefer latest bounded records and report truncation',()=>{
 const f=card(),s=setup();s.flashcards=[f];
 s.practiceHistory=Array.from({length:1001},(_,i)=>attempt('flashcard',f,i===1000,i===1000?TODAY:'2026-10-01'));
 s.studyLog=Array.from({length:1001},(_,i)=>({date:i===1000?TODAY:'2026-10-01',minutes:1}));
 const r=analyzeProgress(s,options());
 assert.ok(r.diagnostics.truncated.includes('practiceHistory'));
 assert.ok(r.diagnostics.truncated.includes('studyLog'));
 assert.equal(r.reviews.items[0].lastReviewed,TODAY);
 assert.equal(r.progress.study.current.loggedMinutes,1);
 assert.equal(r.weaknesses.attempts,1);
});

test('known shortfalls never become phantom capacity because reservations are null or malformed',()=>{
 const s=setup([task('a',TODAY,20)]);
 assert.throws(()=>createStudyPlan(s,options({defaultMinutes:60,reservedByDate:{[TODAY]:null}})));
 const p=createStudyPlan(s,options({defaultMinutes:0,byDate:{[TODAY]:null}}));
 assert.equal(p.days[0].capacityMinutes,null);
 assert.equal(byId(p,'a').risk,'capacity-unknown');
});
