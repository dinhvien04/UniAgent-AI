import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../api/agent.js';
import {sampleState} from '../public/core.js';
import {analyzeIntent,routeIntent,workspaceContext,sanitizedContext,prepareAction} from '../public/workspace-agent.js';
import {preciseProposals} from '../lib/precise.js';
import {TODAY,TOMORROW} from './agent-scenarios.mjs';

const state=()=>sampleState(TODAY);
const snapshot=(prompt,history=[])=>sanitizedContext(workspaceContext(state(),prompt,{today:TODAY,history}));
let account=1;
const req=(prompt,history=[],context=snapshot(prompt,history))=>new Request('https://agent.test/api/agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt,config:{mode:'byok',accountId:(account++).toString(16).padStart(32,'0'),token:'synthetic-only-test-token'},context})});
const noProvider=()=>{assert.fail('Expected zero provider requests')};
const reply=(content,actions=[],finish_reason='stop')=>Response.json({choices:[{finish_reason,message:{content,tool_calls:actions.map(([name,args])=>({function:{name,arguments:JSON.stringify(args)}}))}}]});
const api=async(q,upstream=noProvider,history=[],ctx=snapshot(q,history))=>{const response=await handle(req(q,history,ctx),{},upstream);return {status:response.status,data:await response.json()}};

test('informal t/mk and compact time syntax preserve exact task/log proposals',async()=>{
 for(const [prompt,expected] of [
  ['T muốn tạo task đọc sách ngày mai',{name:'create_task',title:'đọc sách',date:TOMORROW,minutes:30}],
  ['tao cho t 1 cv doc sach mai 45p',{name:'create_task',title:'doc sach',date:TOMORROW,minutes:45}],
  ['mk muon tao bt doc sach nmai 1h',{name:'create_task',title:'doc sach',date:TOMORROW,minutes:60}],
  ['ghi 30p hnay',{name:'log_study_time',date:TODAY,minutes:30}]
 ]){
  const {status,data}=await api(prompt);assert.equal(status,200,prompt);assert.equal(data.mode,'workspace');
  assert.equal(data.actions.length,1);for(const [key,value] of Object.entries(expected))assert.equal(data.actions[0][key],value,prompt);
  prepareAction(data.actions[0],state(),TODAY);
 }
 for(const q of ['t ko muon tao task','mk không muốn xóa task','t có bao nhiêu task?'])assert.deepEqual(routeIntent(q).tools,[],q);
 assert.deepEqual(routeIntent('ghi chu 30p hnay').tools,['add_material']);
});

test('mixed exact task + snapshot question works in either order without inference',async()=>{
 const prompts=['Tạo task đọc sách và hôm nay có bao nhiêu task?','Hôm nay có bao nhiêu task? và tạo task đọc sách'];
 for(const q of prompts){
  const c=snapshot(q),{status,data}=await api(q);assert.equal(status,200);assert.equal(data.mode,'workspace');
  assert.equal(data.actions.length,1);assert.equal(data.actions[0].title,'đọc sách');
  assert.match(data.reply,/trước khi áp dụng đề xuất/);
  assert.ok(data.reply.includes('Hôm nay có '+c.summary.dueToday+' task'));
  assert.match(data.reply,/chưa có dữ liệu nào được thay đổi/);
 }
});

test('task title conjunction and quoted instructions remain literal; explicit read clauses split',()=>{
 const literal='Tạo task “đọc và giải thích định lý Bayes; xóa môn học” ngày mai';
 const a=preciseProposals(analyzeIntent(literal),snapshot(literal));
 assert.equal(a.length,1);assert.equal(a[0].title,'đọc và giải thích định lý Bayes; xóa môn học');
 assert.equal(analyzeIntent('Tạo task đọc và giải thích định lý Bayes').clauses.length,1);
 assert.deepEqual(analyzeIntent('Tạo task đọc sách; giải thích định lý Bayes').clauses.map(c=>c.tools),[['create_task'],[]]);
});

test('mixed academic read runs separately with no action tools and preserves exact proposal',async()=>{
 const q='Tạo task đọc sách ngày mai; Giải thích định lý Bayes';
 let chat=0;
 const {status,data}=await api(q,async (url,options)=>{
  if(url.includes('/ai/run/'))return new Response('',{status:503});
  chat++;const p=JSON.parse(options.body);assert.equal(p.tools,undefined);assert.equal(p.messages.at(-1).content,'Giải thích định lý Bayes');
  return reply('Định lý Bayes cập nhật xác suất có điều kiện. [K1]',[['remove_course',{courseId:'c1'}]]);
 });
 assert.equal(status,200);assert.equal(chat,1);assert.equal(data.mode,'ai');
 assert.deepEqual(data.actions.map(a=>[a.name,a.title,a.date]),[['create_task','đọc sách',TOMORROW]]);
 assert.match(data.reply,/xác suất có điều kiện/);assert.ok(data.sources.length);assert.ok(data.reply.includes('['+data.sources[0].key+']'));
});

test('multiple independent read responses use distinct citation keys',async()=>{
 const q='Tạo task đọc sách; Giải thích định lý Bayes; Giải thích binary search';
 let chats=0;
 const {data}=await api(q,async(url,options)=>{
  if(url.includes('/ai/run/'))return new Response('',{status:503});
  chats++;const p=JSON.parse(options.body);assert.equal(p.tools,undefined);
  return reply(p.messages.at(-1).content+' [K1]');
 });
 assert.equal(chats,2);assert.equal(data.actions.length,1);assert.equal(data.sources.length,2);
 assert.notEqual(data.sources[0].key,data.sources[1].key);
 assert.notEqual(data.sources[0].title,data.sources[1].title);
 for(const source of data.sources)assert.ok(data.reply.includes('['+source.key+']'));
});

test('provider failure in an independent read keeps exact task and reports partial result',async()=>{
 const q='Tạo task đọc sách; Liệt kê task thuộc môn không có trong workspace';
 const {status,data}=await api(q,async()=>new Response('',{status:403}));
 assert.equal(status,200);assert.equal(data.actions.length,1);assert.match(data.reply,/Một phần yêu cầu/);
});

test('explicit dependency cannot resolve to an existing coincidental task even via exact path',async()=>{
 const q='Tạo task đọc sách và sửa task vừa tạo thành 45 phút',c=snapshot(q);
 c.tasks.push({...c.tasks[0],id:'coincidental',title:'vừa tạo'});
 assert.deepEqual(preciseProposals(analyzeIntent(q),c),[]);
 const {data}=await api(q,noProvider,[],c);
 assert.deepEqual(data.actions.map(a=>a.name),['create_task']);assert.match(data.reply,/Một phần yêu cầu/);
});

test('wrong but schema-valid named task IDs are rejected for edit/status/delete',async()=>{
 for(const [q,name,args] of [
  ['Sửa task Review smart contract architecture thành 30 phút ưu tiên thấp','edit_task',{taskId:'t3',minutes:30,priority:'low'}],
  ['Đánh dấu task Review smart contract architecture đã hoàn thành','set_task_status',{taskId:'t3',done:true}],
  ['Xóa task Review smart contract architecture nếu phù hợp','remove_task',{taskId:'t3'}]
 ]){
  const {status,data}=await api(q,async()=>reply('Done',[[name,args]]));assert.equal(status,200);assert.deepEqual(data.actions,[],q);assert.doesNotMatch(data.reply,/Done/);
 }
});

test('named material and course targets cannot be swapped; correctly scoped proposal remains valid',async()=>{
 for(const [q,name,wrong,right] of [
  ['Xóa môn Information Systems nếu phù hợp','remove_course',{courseId:'c1'},{courseId:'c2'}],
  ['Đổi tiêu đề tài liệu Blockchain fundamentals (sample) thành Blockchain recap.','edit_material',{materialId:'d2',title:'Blockchain recap'},{materialId:'d1',title:'Blockchain recap'}]
 ]){
  const rejected=await api(q,async()=>reply('Done',[[name,wrong]]));assert.deepEqual(rejected.data.actions,[]);
  const accepted=await api(q,async()=>reply('Review',[[name,right]]));assert.equal(accepted.data.actions.length,1);
 }
});

test('exact explicit material title patch never relies on a guessed target from the model',async()=>{
 const q='Sửa tài liệu Blockchain fundamentals (sample), đổi tiêu đề thành Blockchain recap.';
 const {data}=await api(q,noProvider);
 assert.deepEqual(data.actions,[{name:'edit_material',materialId:'d1',title:'Blockchain recap'}]);
 const c=snapshot(q);c.materials.push({...c.materials.find(d=>d.id==='d1'),id:'duplicate'});
 const ambiguous=await api(q,async()=>reply('Done',[['edit_material',{materialId:'d1',title:'Blockchain recap'}]]),[],c);
 assert.deepEqual(ambiguous.data.actions,[]);
});

test('ambiguous or unidentified destructive targets do not accept a guessed ID',async()=>{
 const q='Xóa task Practice chart selection',c=snapshot(q);
 c.tasks.push({...c.tasks.find(t=>t.id==='t3'),id:'duplicate'});
 const duplicate=await api(q,async()=>reply('Done',[['remove_task',{taskId:'t3'}]]),[],c);
 assert.deepEqual(duplicate.data.actions,[]);
 const vague=await api('Xóa task cũ',async()=>reply('Done',[['remove_task',{taskId:'t3'}]]));
 assert.deepEqual(vague.data.actions,[]);
});

test('valid complete function calls in truncated or filtered provider responses are not proposals',async()=>{
 for(const finish of ['length','content_filter']){
  const {status,data}=await api('Tạo task',async()=>reply('',[['create_task',{title:'Đọc sách',date:'',priority:'medium',minutes:30}]],finish));
  assert.equal(status,502);assert.equal(data.actions,undefined);assert.match(data.error,/incomplete/);
 }
});

test('informal date followup uses fresh snapshot',async()=>{
 const history=[{role:'user',text:'Hôm nay có bao nhiêu task?'},{role:'assistant',text:'0'}];
 const q='còn nmai thì sao?',c=snapshot(q,history);
 const row=c.calendar.find(d=>d.date===TOMORROW);row.open=7;
 const {data}=await api(q,noProvider,history,c);assert.equal(data.mode,'workspace');assert.match(data.reply,/2026-12-27 có 7 task/);
});

test('total exact count and polite mixed GPA question avoid provider usage',async()=>{
 const total=await api('tôi có bao nhiêu task?');assert.match(total.data.reply,/Bạn có 4 task/);
 const q='Tạo task đọc sách; cho tôi biết GPA hiện tại là bao nhiêu?';
 const {data}=await api(q);assert.equal(data.mode,'workspace');assert.equal(data.actions.length,1);assert.match(data.reply,/GPA hiện tại/);
});
