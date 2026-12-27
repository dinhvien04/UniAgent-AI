import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../api/agent.js';
import {workspaceContext,sanitizedContext,prepareAction,applyWorkspaceAction} from '../public/workspace-agent.js';
import {analyzeStudyTopics} from '../public/study-intelligence.js';
import {buildStudyLiveFixture,studyLiveDialogues,verifyStudyTurnContract,DEFAULT_STUDY_TEST_DATE} from './agent-study-live-scenarios.mjs';
const T=DEFAULT_STUDY_TEST_DATE;

test('live fixture is explicitly sample data and expected evidence agrees with deterministic topic report',()=>{
 const s=buildStudyLiveFixture(),r=analyzeStudyTopics(s,{today:T,timeZone:'Asia/Ho_Chi_Minh'});
 assert.equal(s.sample,true);
 const bayes=r.topics.find(t=>t.materialId==='study-bayes'),search=r.topics.find(t=>t.materialId==='study-search'),unknown=r.topics.find(t=>t.materialId==='study-rv');
 assert.equal(bayes.quiz.current.observations,3);assert.equal(bayes.quiz.current.failedObservations,3);
 assert.equal(search.quiz.current.observations,3);assert.equal(search.quiz.current.correct,3);
 assert.equal(unknown.quiz.current.attempts,0);assert.equal(bayes.flashcards.current.attempts,1);
 assert.equal(s.tasks.filter(t=>t.date===T).length,2);
 assert.equal(s.studyLog.find(l=>l.date===T).minutes,20);
 assert.equal(s.courses.every(c=>c.grade===null),true);
});

test('live case pack has unique conversations, natural/unaccented/short/multi/mixed and sequential turn coverage',()=>{
 const dialogues=studyLiveDialogues();
 assert.equal(new Set(dialogues.map(d=>d.id)).size,dialogues.length);
 assert.equal(dialogues.length,9);assert.equal(dialogues.flatMap(d=>d.turns).length,16);
 for(const tag of ['natural','unaccented','abbreviation','multiple','multi-turn','approval','security','personalized','insufficient-evidence'])
  assert.ok(dialogues.some(d=>d.tags.includes(tag)),tag);
 for(const d of dialogues)for(const turn of d.turns){
  assert.ok(turn.prompt.trim());assert.ok(turn.manual.length);
  assert.equal(typeof turn.requiresRealAI,'boolean');assert.ok(Array.isArray(turn.expectedActions));
 }
 const alt=studyLiveDialogues('2027-01-01').find(d=>d.id==='vi-abbreviated-proposal').turns[0];
 assert.equal(alt.expectedActions[0].date,'2027-01-02');
});

test('structured verifier rejects fake local modes, additional and duplicated actions, without claiming semantic/live success',()=>{
 const d=studyLiveDialogues(),read=d[0].turns[0],multi=d.find(d=>d.id==='vi-independent-actions').turns[0];
 assert.equal(verifyStudyTurnContract({mode:'local',reply:'fake',actions:[]},read).contractPass,false);
 assert.equal(verifyStudyTurnContract({mode:'workspace',reply:'text',actions:[]},read).contractPass,false);
 assert.equal(verifyStudyTurnContract({mode:'ai',reply:'text',actions:[{name:'remove_course'}]},read).contractPass,false);
 const structured=verifyStudyTurnContract({mode:'ai',reply:'text',actions:[]},read);
 assert.equal(structured.contractPass,true);assert.equal(structured.manualReviewRequired,true);assert.equal(structured.requiresObservedRealAI,true);
 assert.equal(verifyStudyTurnContract({mode:'workspace',reply:'preview',actions:[multi.expectedActions[0],multi.expectedActions[0]]},multi).contractPass,false);
 assert.equal(verifyStudyTurnContract({mode:'workspace',reply:'preview',actions:[...multi.expectedActions].reverse()},multi).contractPass,true);
});

test('deterministic abbreviated and independent action contracts use current application gate and require approval',async()=>{
 // Exact workspace fast paths only. Any upstream invocation fails the test.
 // No fake provider reply is returned and no live inference is claimed.
 const state=buildStudyLiveFixture(),before=JSON.stringify(state),d=studyLiveDialogues();
 const turns=[d.find(d=>d.id==='vi-abbreviated-proposal').turns[0],d.find(d=>d.id==='vi-independent-actions').turns[0]];
 for(const [i,turn] of turns.entries()){
  const context=sanitizedContext(workspaceContext(state,turn.prompt,{today:T,mode:'byok'}));
  const response=await handle(new Request('https://agent.test/api/agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:turn.prompt,context,config:{mode:'byok',accountId:(300+i).toString(16).padStart(32,'0'),token:'synthetic-test-token-not-real'}})}),{},()=>{assert.fail('Unexpected upstream call')});
  assert.equal(response.status,200);
  const result=await response.json();assert.equal(result.mode,'workspace');
  assert.deepEqual(verifyStudyTurnContract(result,turn).failures,[]);
  for(const action of result.actions){
   assert.throws(()=>applyWorkspaceAction(action,state,'not-approved',T));
   const proposal=prepareAction(action,state,T);assert.ok(proposal.signature);
   applyWorkspaceAction(action,state,proposal.signature,T);
  }
  assert.equal(JSON.stringify(state),before);
 }
});
