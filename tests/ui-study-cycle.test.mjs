import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studyWindow,reviewEvidence,validStudyGoal} from '../public/ui.js';
import {sampleState} from '../public/core.js';

test('dashboard and planner summaries use recorded logs and pending dated tasks only',()=>{
 const s=sampleState('2026-12-26'), before=JSON.stringify(s);
 const w=studyWindow(s,['2026-12-26','2026-12-27','2026-12-28']);
 assert.equal(w.logged,40);
 assert.equal(w.scheduled,3);
 assert.equal(w.completed,0);
 assert.equal(w.pending,3);
 assert.equal(w.pendingMinutes,135);
 assert.deepEqual(w.perDay.map(x=>x.minutes),[40,0,0]);
 assert.equal(JSON.stringify(s),before);
 assert.equal(studyWindow(s,['2026-12-25']).completed,1);
 assert.equal(studyWindow(s,['2026-12-25']).pendingMinutes,0);
});
test('practice insights distinguish outcomes from self-ratings and deduplicate latest results',()=>{
 const record=(kind,source,question,correct)=>({kind,source,question,correct});
 const rows=[record('quiz','A','q1',false),record('quiz','B','q2',false),record('quiz','A','q1',true),record('flashcard','A','q1',false),record('quiz','B','q2',false)];
 const r=reviewEvidence(rows);
 assert.equal(r.quizAttempts,4);assert.equal(r.quizCorrect,1);
 assert.equal(r.flashRatings,1);assert.equal(r.flashKnown,0);
 assert.deepEqual(r.needsReview,[rows[4],rows[3]]);
 assert.deepEqual(reviewEvidence([]),{quizAttempts:0,quizCorrect:0,flashRatings:0,flashKnown:0,needsReview:[]});
});
test('weekly goal is a bounded explicit display preference, not an inferred score',()=>{
 for(const n of [0,-1,14,10081,'',null,NaN,Infinity,15.5,'bad'])assert.equal(validStudyGoal(n),0);
 assert.equal(validStudyGoal('300'),300);assert.equal(validStudyGoal(10080),10080);
});
