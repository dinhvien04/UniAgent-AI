import test from 'node:test';import assert from 'node:assert/strict';
import {KNOWLEDGE,REFERENCES,CATEGORIES,searchKnowledge,citedSources,knowledgeFallback} from '../public/knowledge.js';
import {initialState,sampleState,chunks} from '../public/core.js';
import {materialSearch,routeIntent,workspaceContext,prepareAction,applyWorkspaceAction} from '../public/workspace-agent.js';
import {bankProposal,PRACTICE_COUNT} from '../lib/practice-bank.js';
import {handle} from '../api/agent.js';
const samples=[
 ['blockchain la gi','bc-ledger'],
 ['hàm băm mật mã là gì','bc-hash'],
 ['hợp đồng thông minh hoạt động thế nào','bc-contract'],
 ['proof of stake là gì','bc-pos'],
 ['dùng gas limit để làm gì','bc-gas'],
 ['giải thích khóa ngoại','is-key'],
 ['Use case là gì?','is-usecase'],
 ['sơ đồ tuần tự','is-sequence'],
 ['class diagram','is-class'],
 ['phân biệt chức năng và phi chức năng','is-req'],
 ['inner join va left join','is-join'],
 ['transaction ACID','is-acid'],
 ['DOM javascript','web-js'],
 ['tìm kiếm nhị phân','alg-search'],
 ['quy hoạch động','alg-dp'],
 ['BFS và DFS','alg-graph'],
 ['python exception','py-ex'],
 ['độ lệch chuẩn','stat-spread'],
 ['định lý Bayes','stat-prob'],
 ['p-value là gì','stat-test'],
 ['histogram khác biểu đồ cột','viz-hist'],
 ['biểu đồ phân tán','viz-scatter'],
 ['box plot IQR','viz-box'],
 ['data leakage','ml-split'],
 ['overfitting là gì','ml-overfit'],
 ['precision recall f1','ml-metrics'],
 ['đạo hàm hàm hợp','math-chain'],
 ['tích phân','math-integral'],
 ['active recall','study-recall'],
 ['ôn cách quãng','study-spaced']
];
for(const [query,id] of samples)test('retrieval '+id+' / '+query,()=>assert.ok(searchKnowledge(query).slice(0,3).some(r=>r.id===id),JSON.stringify(searchKnowledge(query).map(r=>r.id))));
test('corpus IDs unique and registered references use HTTPS',()=>{assert.equal(KNOWLEDGE.length,304);assert.equal(new Set(KNOWLEDGE.map(k=>k.id)).size,KNOWLEDGE.length);assert.equal(CATEGORIES.length,19);assert.equal(PRACTICE_COUNT,43);for(const k of KNOWLEDGE){assert.ok(REFERENCES[k.reference].url.startsWith('https://'));assert.ok(k.text.length>50)}});
test('unrelated prompts do not receive spurious references',()=>{for(const q of ['zzzz01234','GPA hiện tại là bao nhiêu?','hôm nay có bao nhiêu task','xin chào'])assert.deepEqual(searchKnowledge(q),[])});
test('short explicit follow-up can retrieve last topic; unrelated new prompt cannot',()=>{const h=[{role:'user',text:'Giải thích khóa ngoại'}];assert.equal(searchKnowledge('Cho ví dụ',{history:h})[0].id,'is-key');assert.deepEqual(searchKnowledge('GPA hiện tại',{history:h}),[])});
test('source citation ids only resolve to actual retrieved sources',()=>{const rows=searchKnowledge('smart contract');const refs=citedSources('[K1] [K999] [W1] [W999]',rows,[{title:'My lecture',section:3}]);assert.equal(refs.length,2);assert.equal(refs[0].url,REFERENCES.blockchain.url);assert.equal(refs[1].kind,'workspace');assert.ok(!refs[1].url)});
test('fallback labels knowledge notes, does not impersonate model',()=>assert.match(knowledgeFallback(searchKnowledge('blockchain'),'blockchain là gì'),/không phải phản hồi của LLM/));
test('Vietnamese question retrieves English note through alias expansion',()=>{const state=sampleState();assert.equal(materialSearch(state.docs,'hợp đồng thông minh')[0].id,'d1');assert.deepEqual(materialSearch(state.docs,'zzzz01234'),[])});
test('code chunks keep lines and stay bounded',()=>{const text=Array.from({length:140},(_,i)=>'const example'+i+' = '+i+';\n').join('');const parts=chunks({id:'x',title:'app.js',text});assert.ok(parts.length>1);assert.ok(parts.every(c=>c.text.length<=850));assert.ok(parts.every(c=>c.text.startsWith('const example')));assert.ok(parts.at(-1).text.includes('example139'))});
const today='2026-12-25',state=initialState();
function proposal(q){return bankProposal(q,workspaceContext(state,q,{today}),routeIntent(q))}
test('curated quiz has requested count, four unique options and one correct answer',()=>{const a=proposal('Tạo 5 câu hỏi trắc nghiệm về blockchain');assert.equal(a.name,'create_practice');assert.equal(a.questions.length,5);for(const row of a.questions){assert.equal(new Set(row.options).size,4);assert.equal(row.options.filter(o=>o===row.answer).length,1);assert.match(row.source,/Blockchain|NIST|Ethereum/)}const p=prepareAction(a,state,today);assert.equal(state.quiz.length,0);const r=applyWorkspaceAction(a,state,p.signature,today);assert.equal(r.state.quiz.length,5)});
test('bank refuses personal sources, count mismatches, specific topics and English',()=>{for(const q of ['Tạo 3 quiz theo tài liệu blockchain của tao','Tạo 12 câu hỏi về blockchain','Tạo 5 câu hỏi về smart contract trong blockchain','Tạo 3 câu hỏi trắc nghiệm về blockchain, mỗi câu 3 lựa chọn','Create 3 questions about blockchain','Tạo 3 câu hỏi về SQL','Tạo 3 câu hỏi về blockchain và học máy'])assert.equal(proposal(q),null,q)});
test('broad-subject flashcard bank is deterministic',()=>{const a=proposal('Tạo 5 flashcard về trực quan hóa dữ liệu');assert.equal(a.name,'create_flashcards');assert.equal(a.cards.length,5)});
const cfg={mode:'byok',accountId:'e'.repeat(32),token:'x'.repeat(30)};
const request=(prompt,context=workspaceContext(state,prompt,{today}),config=cfg)=>new Request('http://local.test/api/agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt,context,config})});
test('API GET reports true knowledge and practice sizes',async()=>{const r=await handle(new Request('http://local.test/api/agent'),{});const j=await r.json();assert.equal(j.agentVersion,'4.0');assert.equal(j.knowledge.topics,304);assert.equal(j.knowledge.practiceQuestions,43)});
test('API reads KB on server, sends notes and no mutation tools for knowledge',async()=>{const r=await handle(request('Giải thích blockchain'),{},async(_,opt)=>{const b=JSON.parse(opt.body);assert.equal(b.tools,undefined);assert.ok(b.messages[1].content.includes('K1'));assert.ok(b.messages[1].content.includes('NIST'));return Response.json({choices:[{message:{content:'Blockchain lưu bản ghi theo chuỗi [K1]. [K999]'}}]})});const j=await r.json();assert.equal(j.mode,'ai');assert.equal(j.sources.length,1);assert.equal(j.sources[0].key,'K1')});
test('API quota failure is explicit, never substitutes original notes',async()=>{const r=await handle(request('Giải thích blockchain'),{},async()=>new Response('',{status:429}));const j=await r.json();assert.equal(r.status,429);assert.equal(j.mode,undefined);assert.equal(j.code,'AI_PROVIDER_LIMIT_UNKNOWN');assert.equal(j.actions,undefined)});
test('API network failure is explicit; explicitly selected BYOK curated quiz preserves exact system logic',async()=>{const r=await handle(request('hàm băm là gì'),{},async()=>{throw Error('network')});assert.equal(r.status,502);assert.equal((await r.json()).mode,undefined);const bank=await handle(request('Tạo 3 câu hỏi trắc nghiệm về blockchain'),{},async()=>{throw Error('must not call')});const j=await bank.json();assert.equal(j.mode,'knowledge');assert.equal(j.actions[0].questions.length,3)});
test('API on unknown action failure does not substitute knowledge-only response',async()=>{const r=await handle(request('Tạo task'),{},async()=>new Response('',{status:429}));assert.equal(r.status,429)});
test('API still requires authorization for managed bank',async()=>{const r=await handle(request('Tạo 3 câu hỏi trắc nghiệm về blockchain',undefined,{mode:'managed',accessCode:'wrong'}),{CF_ACCOUNT_ID:'e'.repeat(32),CF_AI_TOKEN:'x'.repeat(30),UNIAGENT_ACCESS_CODE:'right'},()=>{throw Error('must not call')});assert.equal(r.status,403)});

test('p-value reference distinguishes H0 true assumption from posterior probability',()=>{const r=searchKnowledge('p-value')[0];assert.match(r.text,/H₀ \(giả thuyết không\) đúng/);assert.match(r.text,/KHÔNG phải P\(H₀ đúng \| dữ liệu\)/)});
