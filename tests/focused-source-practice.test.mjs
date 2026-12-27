import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../api/agent.js';
import {sampleState} from '../public/core.js';
import {routeIntent,workspaceContext,prepareAction,applyWorkspaceAction,deterministicAnswer} from '../public/workspace-agent.js';
import {preciseProposal} from '../public/precise-agent.js';

const today='2026-12-27';
const state=sampleState(today);
const title=state.docs[0].title;
const prompt='Tạo 2 câu hỏi trắc nghiệm về smart contract từ tài liệu '+title+'.';
const context=q=>workspaceContext(state,q,{today});
const exact=q=>preciseProposal(q,context(q),routeIntent(q));

test('qualified source practice never chooses a whole-document/fuzzy extractive shortcut',()=>{
 for(const q of [prompt,'Create 2 questions about smart contracts from document '+title,'Tạo 2 flashcard từ tài liệu '+title+' bằng tiếng Việt']){
  assert.ok(routeIntent(q).tools.includes('create_practice')||routeIntent(q).tools.includes('create_flashcards'));
  assert.ok(!routeIntent(q).tools.includes('generate_from_material'));
  assert.equal(exact(q),null);
 }
 assert.equal(exact('Tạo 3 flashcard từ tài liệu Blockchain'),null);
 const action=exact('Tạo 3 flashcard từ tài liệu '+title);
 assert.equal(action.name,'generate_from_material');
 assert.equal(action.materialId,state.docs[0].id);
});

const questions=[
 {question:'Smart contract là gì?',options:['Chương trình chạy trên blockchain','Ổ cứng','Bảng tính','Mật khẩu'],answer:'Chương trình chạy trên blockchain',source:title},
 {question:'Khi nào smart contract thực thi quy tắc?',options:['Khi điều kiện được đáp ứng','Khi tắt mạng','Mỗi khi đổi mật khẩu','Không bao giờ'],answer:'Khi điều kiện được đáp ứng',source:title},
];
test('focused real-model contract rejects wrong/missing source, count and extractive action; valid proposal needs approval',async()=>{
 const env={CF_ACCOUNT_ID:'7'.repeat(32),CF_AI_TOKEN:'synthetic-test-token-only',UNIAGENT_ACCESS_CODE:'test-only-code'};
 const before=JSON.stringify(state);
 const call=async(name,args)=>{
  const req=new Request('https://uniagent.test/api/agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt,context:context(prompt),config:{mode:'managed',accessCode:'test-only-code'}})});
  return (await handle(req,env,async(url,options)=>{
   if(url.includes('/ai/run/'))return new Response('',{status:503});
   const payload=JSON.parse(options.body);
   assert.equal(payload.tools,undefined);
   assert.match(payload.messages[0].content,/exactly 4 distinct plausible options/);
   assert.match(payload.messages[1].content,/Smart contracts are programs/);
   return Response.json({choices:[{message:name==='create_practice'?{content:JSON.stringify(args)}:{content:'{}',tool_calls:[{function:{name,arguments:JSON.stringify(args)}}]}}]});
  })).json();
 };
 for(const wrong of [[questions[0]],questions.map(q=>({...q,options:q.options.slice(0,2)})),questions.map(q=>({...q,source:'AI-generated (verify)'})),questions.map(q=>({...q,source:state.docs[1].title}))]){
  assert.deepEqual((await call('create_practice',{questions:wrong})).actions,[]);
 }
 assert.deepEqual((await call('generate_from_material',{materialId:state.docs[0].id,count:2,kind:'quiz'})).actions,[]);
 const result=await call('create_practice',{questions});
 assert.equal(result.actions.length,1);
 const p=prepareAction(result.actions[0],state,today);
 assert.throws(()=>applyWorkspaceAction(result.actions[0],state,'invalid',today));
 assert.equal(applyWorkspaceAction(result.actions[0],state,p.signature,today).state.quiz.length,2);
 assert.equal(JSON.stringify(state),before);
});

test('unaccented shorthand for today task count uses the exact workspace snapshot',()=>{
 const q='hnay co bn task?';
 assert.match(deterministicAnswer(q,context(q)),/Hôm nay có 1 task chưa hoàn thành đến hạn/);
});
