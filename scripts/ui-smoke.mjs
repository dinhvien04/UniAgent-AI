// Optional browser regression suite. No provider credentials or network inference.
// npm install --no-save --package-lock=false playwright && npx playwright install chromium
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {existsSync, mkdirSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {crc32} from '../public/document-processing/docx-zip.js';
import {fileURLToPath,pathToFileURL} from 'node:url';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const base = process.env.UI_TEST_URL || 'http://127.0.0.1:4317';
const child = process.env.UI_TEST_URL ? null : spawn(process.execPath,['server.mjs'],{cwd:root,env:{PATH:process.env.PATH,PORT:'4317'},stdio:'ignore'});
const path = process.env.CHROMIUM_EXECUTABLE || (existsSync('/usr/lib/chromium/chromium')?'/usr/bin/chromium':undefined);
const screens = process.env.UI_SCREENSHOTS;
if(screens)mkdirSync(screens,{recursive:true});
let browser;
const pages=['dashboard','assistant','tasks','calendar','courses','library','review','settings'];
const errors=[];
const headingsVi={dashboard:'Tổng quan học tập',assistant:'Trợ lý AI',tasks:'Công việc và hạn nộp',calendar:'Lịch học',courses:'Môn học và điểm số',library:'Tài liệu học tập',review:'Luyện tập và ôn tập',settings:'Cài đặt và dữ liệu'};
const action=(p,a)=>p.locator('[data-action="'+a+'"]').first();
async function view(p,name){await p.goto(base+'/#'+name);await p.locator('#app[data-page="'+name+'"]').waitFor();await p.locator('#app h1').waitFor()}
async function click(p,a){await action(p,a).click()}
async function submit(p){await p.locator('#modal-form button[type=submit]').click();await p.locator('#modal').waitFor({state:'hidden'})}
async function screenshot(p,name){if(screens)await p.screenshot({path:screens+'/'+name+'.png',animations:'disabled'})}
const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
const para=s=>'<w:p><w:r><w:t>'+s+'</w:t></w:r></w:p>';
const body=s=>'<w:document xmlns:w="'+w+'"><w:body>'+s+'</w:body></w:document>';
function zip(xml,extras=[],ct=types){
 const entries=[['[Content_Types].xml',ct],['word/document.xml',xml],...extras],parts=[],central=[];let offset=0;
 for(const [name,text] of entries){
  const file=Buffer.from(name),raw=Buffer.from(text),data=deflateRawSync(raw),crc=crc32(raw);
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);local.writeUInt16LE(8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(file.length,26);
  const cd=Buffer.alloc(46);cd.writeUInt32LE(0x02014b50);cd.writeUInt16LE(20,4);cd.writeUInt16LE(20,6);cd.writeUInt16LE(0x800,8);cd.writeUInt16LE(8,10);cd.writeUInt32LE(crc,16);cd.writeUInt32LE(data.length,20);cd.writeUInt32LE(raw.length,24);cd.writeUInt16LE(file.length,28);cd.writeUInt32LE(offset,42);
  parts.push(local,file,data);central.push(cd,file);offset+=local.length+file.length+data.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(central.reduce((n,x)=>n+x.length,0),12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...parts,...central,end]);
}
function pdf(texts,action=false){
 const objs=['<< /Type /Catalog /Pages 2 0 R '+(action?'/OpenAction << /S /JavaScript /JS (app.alert\\(123\\)) >>':'')+' >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'],kids=[];
 for(const text of texts){const i=objs.length+1; kids.push(i+' 0 R');const stream=text?'BT /F1 12 Tf 50 700 Td ('+text.replace(/[()\\]/g,'\\$&')+') Tj ET':'';
  objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(i+1)+' 0 R >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream');}
 objs[1]='<< /Type /Pages /Count '+texts.length+' /Kids [ '+kids.join(' ')+' ] >>';
 return pdfObjects(objs);
}
function pdfObjects(objs){
 let out='%PDF-1.4\n';const offsets=[0];
 for(const [i,obj] of objs.entries()){offsets.push(Buffer.byteLength(out));out+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
 const xref=Buffer.byteLength(out);out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return Buffer.from(out);
}

try{
  for(let i=0;i<80;i++){try{if((await fetch(base+'/')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,executablePath:path,args:['--no-sandbox']});
  for(const [name,viewport] of [['desktop',{width:1440,height:1000}],['tablet-landscape',{width:1024,height:768}],['tablet-portrait',{width:768,height:1024}],['mobile',{width:390,height:844}],['small-mobile',{width:320,height:700}]]){
    const drawer=viewport.width<=900, fullWorkflow=name==='desktop'||name==='mobile';
    const ctx=await browser.newContext({viewport});
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
    await view(p,'dashboard');
    await p.locator('.focus-panel').waitFor();
    const fontEvidence=await p.evaluate(async()=>{
      const nfc='Cần, sắp, Nguyễn, Đặng, ẵ, ậ, ộ, ỡ, ự';
      const nfd=nfc.normalize('NFD');
      const faces=await document.fonts.load('400 32px Lora',nfc+nfd);
      await document.fonts.ready;
      const c=document.createElement('canvas').getContext('2d');c.font='400 32px Lora';
      return {loaded:faces.some(f=>f.family==='Lora'&&f.status==='loaded'),heading:getComputedStyle(document.querySelector('#app h1')).fontFamily,delta:Math.abs(c.measureText(nfc).width-c.measureText(nfd).width)};
    });
    assert.ok(fontEvidence.loaded&&fontEvidence.heading.includes('Lora'),name+' must render bundled Lora, not platform fallback');
    assert.ok(fontEvidence.delta<1,name+' composed/decomposed Vietnamese shaping mismatch: '+fontEvidence.delta);
    for(const language of ['en','vi']){
      await view(p,'settings');
      await p.locator('#settings-language').selectOption(language);
      assert.equal(await p.locator('html').getAttribute('lang'),language);
      for(const theme of ['light','dark']){
      if((await p.locator('body').evaluate(el=>el.classList.contains('theme-dark')))!==(theme==='dark'))await p.locator('#theme').click();
      for(const v of pages){
        await view(p,v);
        assert.equal(await p.locator('body').evaluate(el=>el.classList.contains('theme-dark')),theme==='dark');
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,name+' '+theme+' '+v+' overflows');
        assert.equal(await p.locator('[data-view="'+v+'"]').getAttribute('aria-current'),'page');
        assert.equal(await p.locator('html').getAttribute('lang'),language);
        if(language==='vi'){
          assert.equal(await p.locator('#app h1').textContent(),headingsVi[v]);
          assert.ok(await p.locator('#app h1').evaluate(el=>getComputedStyle(el).fontFamily.includes('Lora')));
        }
        if(viewport.width<=760&&v==='dashboard'){const main=await p.locator('.focus-main').boundingBox(),actions=await p.locator('.focus-actions').boundingBox();assert.ok(actions.y>=main.y+main.height,'mobile focus actions must not overlap study count');const note=await p.locator('.sample-notice > span').boundingBox(),cta=await p.locator('.sample-notice .button').boundingBox();assert.ok(note.width>=210&&note.height<=(language==='vi'?70:50)&&cta.y>=note.y+note.height-1,'mobile sample notice must remain readable and stack its action');}
        if(viewport.width<=760&&v==='calendar')assert.ok(await p.locator('.calendar-week').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'mobile agenda must not scroll horizontally');
        if(v==='dashboard'){assert.equal(await p.locator('.weekly-goal .goal-value strong').textContent(),language==='vi'?'215 phút':'215 min');assert.ok(await p.locator('.week-ahead .goal-value strong').textContent());assert.equal(await p.locator('.bar-pair').count(),7);assert.equal(await p.locator('.activity-values tbody tr').count(),7);await p.locator('.activity-values summary').click();assert.ok(await p.locator('.activity-values table').isVisible());assert.equal(await p.locator('.activity-values tbody tr').last().locator('td').first().textContent(),language==='vi'?'40 phút':'40 min');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await p.locator('.activity-values summary').click();assert.equal(await p.locator('.learning-pulse .pulse-metrics strong').first().textContent(),'1');}
        if(v==='review'){assert.equal(await p.locator('.practice-stats strong').first().textContent(),'—','no practice history is not 0% accuracy');assert.ok(await p.locator('.adaptive-review-queue').isVisible());assert.equal(await p.locator('.practice-jumps button').count(),5);assert.ok(await p.locator('.topic-evidence summary').isVisible());}
        if(v==='calendar'){assert.ok(await p.locator('.adaptive-plan').isVisible());assert.equal(await p.locator('.adaptive-metrics strong').first().textContent(),'—','unknown availability is not zero');assert.equal(await p.locator('.capacity-meter.unknown').count(),7);assert.equal(await p.locator('#f-forecastGoal').inputValue(),'');assert.equal(await p.locator('.goal-forecast').count(),0);assert.ok(await p.locator('.exam-plan').isVisible());assert.equal(await p.locator('.exam-results').count(),0);}
        if(v==='dashboard'){assert.equal(await p.locator('#app .focus-main h2').count(),1);assert.equal(await p.locator('.focus-number').textContent(),'1');assert.equal(await p.locator('.orbital-illustration').count(),0);}
        if(v==='assistant'){
          const chat=await p.locator('.chat-card').boundingBox(),rail=await p.locator('.assistant-shortcuts').boundingBox();
          assert.ok(viewport.width<=760?rail.y>=chat.y+chat.height-1:rail.x>=chat.x+chat.width-1,name+' conversation must come before the utility rail');
          assert.ok(await p.locator('.chat-send').isDisabled(),'empty prompt cannot be sent');
          assert.equal(await p.locator('.chat-starters button').count(),2);
          assert.ok(await p.locator('.chat-messages').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'conversation must not overflow');
        }
        if(v==='library'){assert.equal(await p.locator('#doc-upload').getAttribute('aria-label'),language==='vi'?'Nhập ghi chú hoặc mã nguồn':'Import notes or source code');assert.doesNotMatch(await p.locator('#doc-upload').getAttribute('accept'),/\.pdf|\.docx/i);assert.match(await p.locator('.import-panel').textContent(),/PDF\/DOCX/);assert.match(await p.locator('#private-doc-file').getAttribute('accept'),/\.pdf,\.docx/);}
        if(v==='tasks')assert.equal(await p.locator('.chip[aria-pressed=true]').count(),1);
        if(v==='settings')assert.equal(await p.locator('.theme-option[aria-pressed=true]').count(),1);
        if(fullWorkflow||v==='dashboard'||v==='calendar')await screenshot(p,name+'-'+language+'-'+theme+'-'+v);
      }
      }
    }
    // The language preference is independent from workspace data and persists after reload.
    const snapshot=await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1'));
    await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'vi');
    assert.equal(await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1')),snapshot);
    await view(p,'tasks');await click(p,'new-task');
    assert.equal(await p.locator('#modal-title').textContent(),'Thêm công việc');
    await p.getByRole('button',{name:'Hủy',exact:true}).click();
    if(fullWorkflow){
      await view(p,'assistant');
      await click(p,'chat-starter');assert.ok((await p.locator('#prompt').inputValue()).length>0);
      assert.equal(await p.locator('.chat-message.user').count(),0,'starter only prefills');
      await p.locator('#prompt').fill('   ');assert.ok(await p.locator('.chat-send').isDisabled());
      await p.locator('#prompt').fill('Bản nháp / draft');assert.equal(await p.locator('#prompt-count').textContent(),'16 / 3000');
      await p.locator('#theme').click();assert.equal(await p.locator('#prompt').inputValue(),'Bản nháp / draft');
      if(drawer)await p.locator('#menu').click();await p.locator('[data-view=tasks]').click();
      if(drawer)await p.locator('#menu').click();await p.locator('[data-view=assistant]').click();
      assert.equal(await p.locator('#prompt').inputValue(),'Bản nháp / draft','route navigation must retain the draft');
      if(drawer){await p.locator('#menu').click();await p.locator('#drawer-language').selectOption('en');await p.keyboard.press('Escape')}
      else await p.locator('#language').selectOption('en');
      assert.equal(await p.locator('#prompt').inputValue(),'Bản nháp / draft');
      assert.equal(await p.locator('html').getAttribute('lang'),'en');
      await view(p,'settings');await p.locator('#settings-language').selectOption('vi');
      await view(p,'tasks');await click(p,'new-task');await p.locator('#f-title').fill('Tasks');await submit(p);
      await p.locator('.task-row').filter({hasText:'Tasks'}).waitFor();
      assert.equal(await p.locator('.task-row .task-main strong').filter({hasText:/^Tasks$/}).count(),1);
    }
    await view(p,'settings');await p.locator('#settings-language').selectOption('en');
    await p.locator('#theme').click();
    if(!drawer){await p.locator('[data-view=dashboard]').click();await p.locator('#app[data-page=dashboard]').waitFor();assert.ok(await p.locator('#nav').evaluate(el=>getComputedStyle(el).display==='flex'),'desktop horizontal navigation');}
    if(drawer){
      await p.locator('#menu').click();
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'true');
      assert.ok(await p.locator('.main').evaluate(e=>e.inert),'drawer disables background');
      await p.locator('#drawer-close').focus();await p.keyboard.press('Shift+Tab');
      assert.equal(await p.evaluate(()=>document.activeElement.id),'drawer-language');
      await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'drawer-close');
      await p.locator('#drawer-close').click();assert.equal(await p.evaluate(()=>document.activeElement.id),'menu');
      await p.locator('#menu').click();await p.keyboard.press('Escape');
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'false');
      await p.locator('#menu').click();await p.locator('[data-view="dashboard"]').click();
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'false');
      await p.locator('#app[data-page="dashboard"]').waitFor();
      await p.locator('#menu').click();await p.locator('#nav-scrim').click({position:{x:viewport.width-5,y:Math.min(400,viewport.height-5)}});
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'false');
    }
    if(!fullWorkflow){await ctx.close();console.log('PASS '+name+': 8 views × 2 themes × 2 languages, responsive navigation');continue;}
    await view(p,'tasks');await click(p,'new-task');await p.locator('#f-title').fill('UI smoke task');await submit(p);
    const row=p.locator('.task-row').filter({hasText:'UI smoke task'});await row.waitFor();await row.locator('[data-action="toggle-task"]').click();assert.equal(await row.locator('[data-action="toggle-task"]').getAttribute('aria-pressed'),'true');
    await p.locator('[data-action="task-filter"][data-id="done"]').click();assert.equal(await p.locator('.chip[aria-pressed=true]').getAttribute('data-id'),'done');await row.waitFor();
    await row.locator('[data-action="delete-task"]').click();await p.locator('#modal').waitFor();await p.getByRole('button',{name:'Cancel',exact:true}).click();await row.waitFor();
    await p.reload();await row.waitFor();assert.equal(await row.locator('[data-action="toggle-task"]').getAttribute('aria-pressed'),'true');
    await view(p,'calendar');const week=await p.locator('.calendar-toolbar h2').textContent();await click(p,'next-week');assert.notEqual(await p.locator('.calendar-toolbar h2').textContent(),week);await click(p,'this-week');assert.equal(await p.locator('.calendar-toolbar h2').textContent(),week);
    const taskCount=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('uniagent-workspace-v1')).tasks.length);
    const before=await taskCount();await click(p,'new-plan');await p.locator('#f-topic').fill('Browser smoke plan');await p.locator('#modal-form button[type=submit]').click();await p.getByRole('heading',{name:'Review your plan'}).waitFor();assert.equal(await taskCount(),before,'preview must not mutate workspace');await p.locator('#modal-form button[type=submit]').click();await p.locator('#modal').waitFor({state:'hidden'});assert.ok(await taskCount()>before,'approved plan must persist');
    await view(p,'courses');await click(p,'new-course');await p.locator('#f-name').fill('UI smoke course');await p.locator('#f-code').fill('UI100');await p.locator('#f-grade').fill('4');await submit(p);await p.getByText('UI smoke course',{exact:true}).waitFor();
    await view(p,'library');await p.locator('#doc-search').fill('Blockchain');await p.getByText('Blockchain fundamentals (sample)',{exact:true}).waitFor();await p.locator('#knowledge-search').fill('blockchain');assert.ok(await p.locator('.knowledge-note').count()>0);
    await view(p,'review');await click(p,'new-practice');await submit(p);await p.locator('.flashcard').waitFor();assert.equal(await p.locator('.flashcard').getAttribute('aria-pressed'),'false');await click(p,'flip');assert.equal(await p.locator('.flashcard').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('.flash-back').getAttribute('aria-hidden'),'false');await screenshot(p,name+'-flashcard');await click(p,'quiz-answer');assert.ok(await p.locator('.quiz-option.correct').count());await click(p,'flash-known');
    await view(p,'assistant');
    // Always set local session explicitly, including when managed mode is configured.
    await view(p,'settings');await p.locator('#mode').selectOption('local');await p.locator('#ai-form button[type=submit]').click();
    // In-app navigation keeps the configured session, unlike a page reload.
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view="assistant"]').click();
    await p.locator('#prompt').fill('What is my GPA?');await p.locator('#prompt').press('Control+Enter');await p.locator('.chat-message.assistant').nth(1).waitFor();assert.match(await p.locator('.chat-message.assistant').nth(1).textContent(),/GPA/i);
    // AI-002: real local conversation, with no server inference or record mutation.
    const ask=async prompt=>{
      const replies=p.locator('.chat-message.assistant'),count=await replies.count();
      await p.locator('#prompt').fill(prompt);await p.locator('#chat-form button[type=submit]').click();
      await replies.nth(count).waitFor();return replies.nth(count).textContent();
    };
    const beforeChat=await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1'));
    const expectedTomorrow=await p.evaluate(()=>{
      const d=new Date();d.setDate(d.getDate()+1);
      const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
      const count=JSON.parse(localStorage.getItem('uniagent-workspace-v1')).tasks.filter(t=>!t.done&&t.date===day).length;
      return {day,count};
    });
    await ask('How many tasks are due today?');
    assert.ok((await ask('And tomorrow?')).includes(expectedTomorrow.count+' unfinished tasks due on '+expectedTomorrow.day));
    assert.match(await ask('Explain overfitting'),/Overfitting & underfitting/i);
    assert.match(await ask('Give an example'),/Overfitting & underfitting/i);
    assert.match(await ask('Explain further'),/Overfitting & underfitting/i);
    assert.match(await ask('Explain binary search'),/Binary search/i);
    assert.equal(await p.locator('.action-card').count(),0,'read-only multi-turn conversation must not propose mutations');
    assert.equal(await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1')),beforeChat);
    console.log('PASS '+name+': AI-002 task date follow-up, chained retrieval, subject switch and no workspace mutation');
    // Local Vietnamese command uses the real deterministic planner and approval card, no network.
    const localBefore=await taskCount();
    await p.locator('#prompt').fill('tao cv Browser local revision ngay mai 45p uu tien cao');await p.locator('#chat-form button[type=submit]').click();
    await p.locator('.action-card').last().waitFor();assert.match(await p.locator('.action-card').last().textContent(),/Browser local revision/);
    assert.equal(await taskCount(),localBefore,'local proposal must not mutate workspace');
    assert.equal(await p.locator('.action-card').last().getAttribute('data-status'),'pending');
    await screenshot(p,name+'-pending-approval');
    await p.locator('.action-card [data-action="apply-action"]').last().click();await p.getByRole('button',{name:'✓ Applied',exact:true}).last().waitFor();
    assert.equal(await taskCount(),localBefore+1);
    assert.equal(await p.locator('.action-card').last().getAttribute('data-status'),'applied');
    await ask('tao cv Browser dismissed revision ngay mai 45p uu tien cao');
    const dropped=p.locator('.action-card').last();await dropped.locator('[data-action=dismiss-action]').click();
    assert.equal(await dropped.getAttribute('data-status'),'dismissed');assert.equal(await taskCount(),localBefore+1);
    assert.ok(await dropped.locator('[data-action=apply-action]').isDisabled());
    await ask('Edit task "Browser local revision" to 25 minutes');
    const stale=p.locator('.action-card').last();assert.equal(await stale.getAttribute('data-status'),'pending');
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view=tasks]').click();
    await p.locator('[data-action=task-filter][data-id=all]').click();
    const changed=p.locator('.task-row').filter({hasText:'Browser local revision'});await changed.locator('[data-action=edit-task]').click();await p.locator('#f-minutes').fill('35');await submit(p);
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view=assistant]').click();
    await stale.locator('[data-action=apply-action]').click();assert.equal(await stale.getAttribute('data-status'),'failed');assert.ok(await stale.locator('[data-action=apply-action]').isDisabled());assert.match(await stale.textContent(),/Not applied/);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('uniagent-workspace-v1')).tasks.find(t=>t.title==='Browser local revision').minutes),35);
    // Mock only the server response: exercise real preview and approval logic without live keys/cost.
    let releaseResponse;const responseGate=new Promise(resolve=>{releaseResponse=resolve});
    await p.route('**/api/agent',async route=>{if(route.request().method()!=='POST')return route.continue();await responseGate;await route.fulfill({json:{mode:'ai',reply:'Sample test proposal <img src=x onerror=alert(1)>',actions:[{name:'create_task',title:'Browser approved task',courseId:'',date:new Date().toISOString().slice(0,10),priority:'medium',minutes:15}]}})});
    await view(p,'settings');await p.locator('#mode').selectOption('byok');await p.locator('#f-accountId').fill('0'.repeat(32));await p.locator('#f-token').fill('mock-test-token-not-a-secret');await p.locator('#ai-form button[type=submit]').click();
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view="assistant"]').click();const prior=await taskCount();await p.locator('#prompt').fill('Create a task for revision');await p.locator('#chat-form button[type=submit]').click();await p.locator('.thinking').waitFor();
    await p.locator('#prompt').fill('Next draft while waiting');assert.ok(await p.locator('.chat-send').isDisabled());
    await p.locator('#theme').click();assert.equal(await p.locator('#prompt').inputValue(),'Next draft while waiting');
    releaseResponse();await p.locator('.thinking').waitFor({state:'hidden'});await p.locator('.action-card').last().waitFor();
    assert.equal(await p.locator('#prompt').inputValue(),'Next draft while waiting');assert.ok(await p.locator('.chat-send').isEnabled());
    assert.equal(await p.locator('.bubble img').count(),0,'model output rendered as escaped text');
    assert.ok((await p.locator('.message-text').last().textContent()).includes('<img src=x onerror=alert(1)>'));
    assert.equal(await taskCount(),prior);await p.locator('.action-card [data-action="apply-action"]').last().click();await p.getByRole('button',{name:'✓ Applied',exact:true}).last().waitFor();assert.equal(await taskCount(),prior+1);
    await p.emulateMedia({reducedMotion:'reduce'});await view(p,'review');assert.equal(await p.locator('.flashcard-inner').evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    // Exercise backup export and safe reset confirmation using only the isolated sample workspace.
    await view(p,'settings');const download=p.waitForEvent('download');await click(p,'export');assert.match((await download).suggestedFilename(),/^uniagent-backup-/);
    await click(p,'clear-data');await p.locator('#modal').waitFor();assert.ok(await taskCount()>0);await p.getByRole('button',{name:'Cancel',exact:true}).click();assert.ok(await taskCount()>0);
    await click(p,'clear-data');await p.getByRole('button',{name:'Clear workspace',exact:true}).last().click();await p.locator('#app[data-page=dashboard]').waitFor();assert.equal(await taskCount(),0);assert.equal(await p.locator('.focus-number').textContent(),'0');await screenshot(p,name+'-empty-dashboard');
    // UI-008: guided, session-only demo must not touch normal workspace or goals.
    await click(p,'study-goal');await p.locator('#f-goal').fill('360');await submit(p);
    await p.reload();assert.equal(await p.locator('.weekly-goal progress').getAttribute('max'),'360');
    await p.locator('#quick-task').click();await p.locator('#f-title').fill('Private normal workspace task');await submit(p);
    const normalSnapshot=await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1'));
    const goalSnapshot=await p.evaluate(()=>localStorage.getItem('uniagent-ui-weekly-goal-v1'));
    // Public-mode UI contract: synthetic API only; real production is Tech Lead's live gate.
    await p.unroute('**/api/agent');
    const publicPosts=[];
    // Both locales must exercise the same *read-only* demo prompt contract.
    // Unexpected prompts fail explicitly; never give a task proposal to every
    // non-English/nonmatching prompt, which hid the Vietnamese source path.
    const knowledgePrompt=drawer?'Giải thích tìm kiếm nhị phân':'Explain binary search';
    const renamePrompt='Synthetic rename proposal',flashPrompt='Synthetic flashcard proposal',quizPrompt='Synthetic quiz proposal';
    const taskPrompt=drawer?'Tạo công việc Demo revision ngày mai 30 phút ưu tiên cao':'Create a task called Demo revision tomorrow for 30 minutes priority high';
    await p.route('**/api/agent',async route=>{
      if(route.request().method()==='GET')return route.fulfill({json:{public:{available:true},managed:true}});
      const body=route.request().postDataJSON();assert.deepEqual(body.config,{mode:'public'});publicPosts.push(body.prompt);
      if(body.prompt==='Public quota test')return route.fulfill({status:429,headers:{'Retry-After':'60'},json:{error:'Public AI quota reached. Please wait or try again after the daily reset.',code:'PUBLIC_QUOTA'}});
      if(body.prompt===knowledgePrompt)return route.fulfill({json:{mode:'ai',reply:['## Binary search','**Synthetic** provider response [K1]. Uncited [K2].','- Compare midpoint','- Narrow range','','```js','const result = values.find(x => x < 4); // '+ 'x'.repeat(160),'```','','| Step | Result |','| --- | ---: |','| 1 | Found |','','Use \\(x_1^2\\).','','$$','P(A)=\\frac{2}{5}\\times\\alpha','$$','','<img src=x onerror=alert(1)>'].join('\n'),sources:[{key:'K1',title:'Binary search',reference:'Sample reference',url:'https://www.openstax.org/'}],references:[{key:'K2',title:'Further reading',url:'https://www.openstax.org/'}],actions:[],retrieval:{strategy:'hybrid',model:'@cf/baai/bge-m3',dimensions:1024}}});
      if(body.prompt===renamePrompt)return route.fulfill({json:{mode:'workspace',inference:true,reply:'Review title-only proposal.',actions:[{name:'edit_material',materialId:'d1',title:'Demo blockchain renamed'}]}});
      if(body.prompt===flashPrompt)return route.fulfill({json:{mode:'ai',reply:'Review the proposed flashcards.',actions:[{name:'create_flashcards',cards:[{question:'Which data structure is FIFO?',answer:'Queue <img src=x onerror=alert(1)>',source:'Graph basics / Đồ thị'},{question:'What does BFS use?',answer:'Queue',source:'Graph basics / Đồ thị'}]}]}});
      if(body.prompt===quizPrompt)return route.fulfill({json:{mode:'ai',reply:'Review the proposed quiz.',actions:[{name:'create_practice',questions:[{question:'What does BFS use?',options:['Stack','Queue'],answer:'Queue',source:'Graph basics / Đồ thị'}]}]}});
      if(body.prompt===taskPrompt)return route.fulfill({json:{mode:'workspace',inference:true,reply:'Review the proposed task.',actions:[{name:'create_task',title:'Demo revision',courseId:'',date:new Date().toISOString().slice(0,10),priority:'high',minutes:30}]}});
      return route.fulfill({status:400,json:{error:'Unexpected synthetic demo prompt'}});
    });
    await p.locator('a[href="?demo=1#dashboard"]').click();await p.locator('.demo-guide').waitFor();
    if(drawer){await p.locator('#menu').click();await p.locator('#drawer-language').selectOption('vi');await p.keyboard.press('Escape');assert.equal(await p.locator('html').getAttribute('lang'),'vi');}
    assert.equal(await p.locator('.focus-number').textContent(),'1');
    assert.equal(await p.locator('.demo-checkpoints li.done').count(),0);
    assert.equal(await p.locator('.demo-tip small').textContent(),drawer?'Bước 1/4':'Step 1 of 4');
    assert.equal(await p.locator('.weekly-goal progress').getAttribute('max'),'300');
    assert.equal(await p.getByText('Private normal workspace task',{exact:true}).count(),0);
    await screenshot(p,name+'-demo-dashboard');
    await p.locator('.demo-tip [data-action=go-calendar]').click();
    assert.ok(await p.locator('.planner-insight').isVisible());const demoBefore=Number(await p.locator('#nav-count').textContent());
    assert.ok(await p.locator('.adaptive-plan').isVisible());await click(p,'demo-budget');assert.equal(await p.evaluate(()=>document.activeElement.id),'f-available');assert.equal(await p.locator('#f-available').inputValue(),'90');
    assert.ok(await p.locator('.capacity-warning').isVisible(),'sample 90 minute availability has a real 10 minute shortfall');
    assert.ok(await p.locator('.risk-detail').first().isVisible());
    assert.equal(await p.locator('#f-forecastGoal').inputValue(),'300');
    const originalDeadline=await p.locator('#f-forecastDeadline').inputValue();
    const extended=await p.evaluate(date=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+7);return d.toISOString().slice(0,10)},originalDeadline);
    await p.locator('#f-forecastDeadline').fill(extended);await p.locator('#adaptive-form button').click();
    assert.equal(await p.locator('.capacity-cell').count(),14);await p.locator('.extended-capacity summary').click();assert.ok(await p.locator('.extended-capacity .capacity-cell').last().isVisible());
    assert.equal(Number(await p.locator('#nav-count').textContent()),demoBefore);
    await p.locator('#f-forecastDeadline').fill(originalDeadline);await p.locator('#adaptive-form button').click();
    assert.equal(await p.locator('.capacity-cell').count(),7);assert.equal(await p.locator('.demo-checkpoints li.done').count(),1);
    await p.locator('.adaptive-risks [data-action=edit-task]').first().click();await p.locator('#modal').waitFor();assert.ok(await p.locator('#f-title').inputValue());await p.locator('#modal [data-action=close-modal]').last().click();assert.equal(Number(await p.locator('#nav-count').textContent()),demoBefore);
    assert.ok(await p.locator('.goal-forecast').isVisible());
    assert.equal(await p.locator('.goal-forecast .forecast-values strong').nth(1).textContent(),drawer?'260 phút':'260 min');
    await p.locator('#f-available').fill('120');await p.locator('#adaptive-form button').click();
    assert.equal(await p.locator('.capacity-warning').count(),0,'more availability must recompute the actual plan');assert.equal(await p.locator('.capacity-meter.unknown').count(),0);assert.equal(await p.locator('.capacity-strip .capacity-cell').count(),7);
    await p.locator('#f-forecastGoal').fill('1000');await p.locator('#adaptive-form button').click();
    assert.equal(await p.locator('.goal-forecast .forecast-values strong').nth(1).textContent(),drawer?'960 phút':'960 min');
    assert.match(await p.locator('.goal-forecast .forecast-head .tag').textContent(),drawer?/Thiếu thời gian/:/Capacity shortfall/);
    await p.locator('#f-forecastGoal').fill('300');await p.locator('#adaptive-form button').click();
    // The independent exam planner is an alternative preview, not appended to general review capacity.
    await click(p,'jump-exam');assert.equal(await p.evaluate(()=>document.activeElement.id),'f-examCourse');
    await p.locator('#f-examCourse').selectOption('c3');await p.locator('#f-examDeadline').fill(originalDeadline);await p.locator('#exam-form button').click();assert.equal(await p.locator('.exam-metrics strong').first().textContent(),'0 / —');assert.match(await p.locator('.exam-results .forecast-head .tag').textContent(),drawer?/Chưa có mục luyện tập/:/No exact current practice items/);
    await p.locator('#f-examCourse').selectOption('c1');await p.locator('#exam-form button').click();
    assert.equal(await p.locator('.exam-metrics strong').first().textContent(),'0 / 8');assert.equal(await p.locator('.exam-metrics strong').nth(1).textContent(),'8');
    assert.ok(await p.locator('.exam-results progress').count());assert.equal(await p.locator('.exam-results progress').evaluate(el=>getComputedStyle(el).backgroundColor!==getComputedStyle(el.parentElement).backgroundColor),true,'empty goal track must remain visible');await p.locator('.exam-topics summary').click();assert.match(await p.locator('.exam-topics').textContent(),/Blockchain fundamentals/);
    await p.locator('#f-examItems').fill('12');await p.locator('#exam-form button').click();assert.equal(await p.locator('.exam-metrics strong').first().textContent(),'0 / 12');assert.match(await p.locator('.exam-results .forecast-head .tag').textContent(),drawer?/Mục tiêu vượt/:/Target exceeds/);
    await p.locator('#f-examItems').fill('');await p.locator('#exam-form button').click();assert.equal(await p.locator('.exam-metrics strong').first().textContent(),'0 / 8');
    await p.locator('.exam-sessions summary').click();assert.equal(await p.locator('.exam-sessions .adaptive-session').count(),8);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await screenshot(p,name+'-demo-exam');
    await p.locator('#f-available').fill('240');await p.locator('#adaptive-form button').click();await click(p,'exam-review');
    assert.equal(await p.locator('#app').getAttribute('data-page'),'review');assert.equal(await p.locator('.practice-stats strong').first().textContent(),'—');assert.equal(await p.locator('.practice-stats strong').nth(1).textContent(),'0 / 0');
    await p.locator('.demo-steps [data-action=go-calendar]').click();await p.locator('#f-available').fill('120');await p.locator('#adaptive-form button').click();
    assert.equal(Number(await p.locator('#nav-count').textContent()),demoBefore,'adaptive preview must not add tasks');
    await p.locator('.adaptive-days summary').click();assert.ok(await p.locator('.adaptive-session').count()>0);
    await screenshot(p,name+'-demo-adaptive-plan');
    await click(p,'plan-task');assert.equal(await p.locator('#f-topic').inputValue(),'Review smart contract architecture');
    await p.locator('#modal-form button[type=submit]').click();await p.locator('.plan-preview-note').waitFor();
    assert.equal(Number(await p.locator('#nav-count').textContent()),demoBefore);
    await screenshot(p,name+'-demo-plan-preview');await submit(p);
    assert.ok(Number(await p.locator('#nav-count').textContent())>demoBefore);
    await p.locator('.demo-steps [data-action=go-review]').click();
    assert.equal(await p.locator('.practice-stats strong').nth(0).textContent(),'—');
    assert.ok(await p.locator('.more-reviews summary').isVisible());await p.locator('.more-reviews summary').click();assert.equal(await p.locator('.adaptive-review-queue [data-action=review-due]').count(),8);
    await click(p,'jump-quiz');assert.equal(await p.evaluate(()=>document.activeElement.closest('.quiz-panel')!==null),true);await click(p,'quiz-answer');assert.equal(await p.locator('.quiz-completion').getAttribute('aria-valuenow'),'1');assert.ok(await p.locator('.quiz-feedback').isVisible());assert.equal(await p.locator('.quiz-option.correct .option-result').count(),1);await click(p,'flip');await click(p,'flash-again');
    assert.notEqual(await p.locator('.practice-stats strong').nth(0).textContent(),'—');
    assert.equal(await p.locator('.practice-stats strong').nth(1).textContent(),'0 / 1');
    assert.ok(Number(await p.locator('.practice-stats strong').nth(2).textContent())>=1);
    assert.ok(await p.locator('.next-review-cta').isVisible());await p.locator('.next-review-cta [data-action=review-due]').click();
    assert.equal(await p.locator('.practice-stats strong').nth(1).textContent(),'0 / 1','opening a scheduled item cannot record a rating');
    assert.ok(await p.locator('.adaptive-review-queue .adaptive-weakness').isVisible(),'actual attempt evidence reaches module');
    assert.ok(await p.locator('.learning-profile .profile-metrics').count()>0,'v2 profile displays actual separate outcomes');
    const relearn=p.locator('[data-action=relearn-item]').first();assert.ok(await relearn.isVisible());
    await relearn.click();assert.equal(await p.locator('.practice-stats strong').nth(1).textContent(),'0 / 1','relearning navigation cannot rate a card');
    await screenshot(p,name+'-demo-review');
    assert.equal(await p.locator('.demo-checkpoints li.done').count(),2);
    await click(p,'jump-evidence');assert.equal(await p.locator('.topic-evidence').evaluate(el=>el.open),true);assert.ok(await p.locator('.topic-evidence .exam-topic').count()>0);assert.match(await p.locator('.topic-evidence').textContent(),/Blockchain fundamentals/);
    await p.locator('.demo-steps [data-action=go-dashboard]').click();assert.ok(await p.locator('.exam-pulse').isVisible());assert.match(await p.locator('.exam-pulse strong').textContent(),/\d+ \/ 8/);
    await p.locator('.demo-steps [data-action=go-review]').click();
    await p.locator('.demo-steps [data-action=go-assistant]').click();
    const demoTasks=Number(await p.locator('#nav-count').textContent());
    await click(p,'demo-source-prompt');
    assert.equal(await p.locator('#prompt').inputValue(),knowledgePrompt,'localized read starter must prefill the expected question');
    await p.locator('.chat-send').click();await p.locator('.chat-message.assistant').nth(1).waitFor();
    await p.locator('.source-list .source-item').first().waitFor();
    const response=p.locator('.markdown-answer').last();
    assert.equal(await response.locator('h3').textContent(),'Binary search');
    assert.equal(await response.locator('strong').textContent(),'Synthetic');
    assert.equal(await response.locator('li').count(),2);
    assert.equal(await response.locator('.inline-citation').count(),1,'uncited further reading must not become a citation');
    assert.equal(await response.locator('img').count(),0);
    assert.ok((await response.locator('pre code').textContent()).includes('x < 4'));
    assert.equal(await response.locator('table tbody td').count(),2);assert.equal(await response.locator('math mfrac').count(),1);assert.equal(await response.locator('math msubsup').count(),1);assert.equal(await response.locator('td.math-table-right').count(),1);assert.equal(await response.locator('math').first().evaluate(el=>el.namespaceURI),'http://www.w3.org/1998/Math/MathML');
    assert.ok(await p.locator('.chat-messages').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'long code cannot overflow the conversation');
    const cited=await response.locator('.inline-citation').getAttribute('data-id');
    await response.locator('.inline-citation').click();
    assert.equal(await p.evaluate(()=>document.activeElement.id),cited);
    await response.locator('.math-display').scrollIntoViewIfNeeded();await screenshot(p,name+'-demo-math');await click(p,'latest-reply');assert.match(await p.evaluate(()=>document.activeElement.id),/^message-\d+-author$/);await click(p,'chat-end');assert.equal(await p.evaluate(()=>document.activeElement.id),'prompt');await response.locator('.inline-citation').click();await screenshot(p,name+'-demo-markdown');
    assert.deepEqual(publicPosts,[knowledgePrompt],'public demo read prompt must reach the synthetic API unchanged');
    assert.equal(await p.locator('.action-card').count(),0,'read-only demo prompt must not propose a mutation');
    assert.equal(Number(await p.locator('#nav-count').textContent()),demoTasks);
    await click(p,'demo-task-prompt');assert.equal(await p.locator('#prompt').inputValue(),taskPrompt);assert.equal(publicPosts.length,1,'demo task prompt is draft only');
    await p.locator('.chat-send').click();await p.locator('.action-card[data-status=pending]').waitFor();await click(p,'pending-approval');assert.ok(await p.evaluate(()=>document.activeElement.matches('.action-card[data-status=pending]')));
    assert.equal(Number(await p.locator('#nav-count').textContent()),demoTasks);
    await p.locator('.action-card [data-action=apply-action]').last().click();
    assert.ok(await p.locator('.action-card[data-status=applied]').isVisible());
    assert.equal(Number(await p.locator('#nav-count').textContent()),demoTasks+1);
    assert.equal(await p.locator('.demo-checkpoints li.done').count(),4);
    assert.deepEqual(publicPosts,[knowledgePrompt,taskPrompt],'localized demo knowledge and task prompts must both reach the API');
    assert.match(await p.locator('.chat-header .pill').textContent(),drawer?/AI đã kết nối/:/AI connected/);
    await p.locator('#prompt').fill('Public quota test');await p.locator('.chat-send').click();
    await p.locator('.chat-error').last().waitFor();assert.deepEqual(publicPosts,[knowledgePrompt,taskPrompt,'Public quota test']);
    assert.match(await p.locator('.chat-header .pill').textContent(),drawer?/AI chưa khả dụng/:/AI unavailable/);
    assert.equal(await p.locator('.action-card').count(),1,'quota failure must not create local proposals');
    assert.ok((await p.locator('.error-recovery').innerText()).includes('60'));assert.match(await p.locator('.error-recovery').innerText(),drawer?/Có thể thử lại sau/:/Suggested retry after/);
    await p.locator('#prompt').fill('Keep this draft');
    await click(p,'restore-question');assert.equal(await p.locator('#prompt').inputValue(),'Keep this draft');
    await p.locator('#prompt').fill('');await click(p,'restore-question');
    assert.equal(await p.locator('#prompt').inputValue(),'Public quota test');
    assert.equal(publicPosts.length,3,'restore question only prefills, never auto retries');
    await p.locator('#prompt').fill('');
    const requestProposal=async prompt=>{await p.locator('#prompt').fill(prompt);await p.locator('.chat-send').click();const card=p.locator('.action-card[data-status=pending]').last();await card.waitFor();return card};
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view=library]').click();
    await p.locator('.document-row').filter({hasText:'Blockchain fundamentals (sample)'}).locator('[data-action=open-doc]').click();
    const textBefore=await p.locator('#f-text').inputValue(),courseBefore=await p.locator('#f-courseId').inputValue();
    await p.locator('#modal [data-action=close-modal]').last().click();
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view=assistant]').click();
    const rename=await requestProposal(renamePrompt);assert.match(await rename.textContent(),/Demo blockchain renamed/);assert.ok((await rename.locator('.notice').textContent()).includes(drawer?'giữ nguyên':'unchanged'));
    await rename.locator('[data-action=apply-action]').click();assert.equal(await p.locator('.action-card').last().getAttribute('data-status'),'applied');
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view=library]').click();
    await p.getByText('Demo blockchain renamed',{exact:true}).waitFor();await p.locator('.document-row').filter({hasText:'Demo blockchain renamed'}).locator('[data-action=open-doc]').click();
    const textAfter=await p.locator('#f-text').inputValue();assert.equal(textAfter,textBefore,'rename leaves all original note text unchanged');assert.equal(await p.locator('#f-courseId').inputValue(),courseBefore);await p.locator('#modal [data-action=close-modal]').last().click();
    if(drawer)await p.locator('#menu').click();await p.locator('[data-view=assistant]').click();
    const fq=await requestProposal(flashPrompt);await fq.locator('.practice-approval summary').click();assert.equal(await fq.locator('.practice-approval ol>li').count(),2);assert.equal(await fq.locator('.practice-approval img').count(),0);assert.match(await fq.locator('.practice-approval').textContent(),/Graph basics \/ Đồ thị/);assert.match(await fq.locator('.practice-approval').textContent(),/<img src=x/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await screenshot(p,name+'-demo-practice-approval');await fq.locator('[data-action=apply-action]').click();assert.equal(await p.locator('.action-card').last().getAttribute('data-status'),'applied');
    const qq=await requestProposal(quizPrompt);await qq.locator('.practice-approval summary').click();assert.equal(await qq.locator('.practice-approval .tag').count(),1);assert.match(await qq.locator('.practice-approval').textContent(),/Queue/);await qq.locator('[data-action=dismiss-action]').click();
    await p.locator('.demo-steps [data-action=go-review]').click();assert.match(await p.locator('.flashcard').getAttribute('aria-label'),/FIFO/);assert.match(await p.locator('.quiz-question').textContent(),/blockchain/i);
    await p.locator('.demo-steps [data-action=go-dashboard]').click();
    assert.equal(await p.locator('.learning-pulse .pulse-metrics strong').nth(1).textContent(),'2','learning pulse is updated by real quiz and flashcard attempts');
    await p.locator('.demo-steps [data-action=go-assistant]').click();
    await screenshot(p,name+'-demo-assistant');
    assert.equal(await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1')),normalSnapshot);
    assert.equal(await p.evaluate(()=>localStorage.getItem('uniagent-ui-weekly-goal-v1')),goalSnapshot);
    await p.reload();await p.locator('#app[data-page=assistant] h1').waitFor();assert.equal(Number(await p.locator('#nav-count').textContent()),3);assert.equal(await p.locator('.exam-pulse').count(),0);
    await p.locator('a[href="?demo=0#dashboard"]').click();await p.locator('#app[data-page=dashboard]').waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1')),normalSnapshot);
    assert.equal(await p.locator('.weekly-goal progress').getAttribute('max'),'360');
    assert.equal(await p.locator('html').getAttribute('lang'),'en','demo language does not overwrite normal preference');
    console.log('PASS '+name+': isolated guided demo, real goal, deadline plan, practice evidence, synthetic public AI response and quota/approval UI');
    await ctx.close();console.log('PASS '+name+': 8 views × 2 themes × 2 languages, workflows, backup, empty state, reduced motion, navigation');
  }
  // Real local browser PDF/DOCX parsing; no mocked parser, external requests or implicit storage.
  for(const [device,viewport] of [['desktop',{width:1440,height:1000}],['mobile',{width:390,height:844}]]){
    const ctx=await browser.newContext({viewport}),p=await ctx.newPage(),external=[],posts=[];
    p.on('pageerror',e=>errors.push(e.message));
    await ctx.route('**/*',r=>{const req=r.request();if(!req.url().startsWith(base+'/')){external.push(req.url());return r.abort()}if(req.method()!=='GET')posts.push(req.url());return r.continue()});
    await view(p,'library');assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>/knowledge-document-import|pdf\.min\.js|pdf\.worker/.test(r.name))),false,'private parser must remain lazy');
    const snapshot=await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1'));
    const count=await p.locator('.document-row').count();
    const upload=async(name,bytes)=>{await p.locator('#private-doc-file').setInputFiles({name,mimeType:name.endsWith('.pdf')?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:bytes});await p.getByText('Document ready for review',{exact:true}).waitFor({timeout:20000})};
    // Corrupt file rejected, then actual PDF with pages and source offsets.
    await p.locator('#private-doc-file').setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});
    await p.getByText('Invalid or unsupported PDF/DOCX file.',{exact:true}).waitFor();
    await click(p,'library-private');assert.ok(await p.evaluate(()=>document.activeElement.closest('.private-doc-panel')!==null));await upload('lecture.pdf',pdf(['Binary search is a technique that halves a sorted search interval.','An integral describes accumulated change.','Vectors represent displacement.','Matrices represent linear transforms.','A graph represents a network.','Probability measures uncertainty.','A set contains distinct elements.']));
    assert.match(await p.locator('.private-excerpt').first().textContent(),/Page 1.*Binary search/);assert.equal(await p.locator('.private-results .private-excerpt').count(),5);await click(p,'private-doc-next');assert.equal(await p.locator('.private-results .private-excerpt').count(),2);assert.match(await p.locator('.private-excerpt').first().textContent(),/Page 6/);await click(p,'private-doc-prev');assert.equal(await p.locator('.private-results .private-excerpt').count(),5);
    await p.locator('#private-query').fill('binary search');await p.locator('#private-search-form button').click();
    assert.equal(await p.locator('.private-results .private-excerpt').count(),1);
    await p.locator('#private-query').fill('binary search; unsupported zebracorn');await p.locator('#private-search-form button').click();assert.match(await p.locator('.private-coverage').textContent(),/Only part.*Matched terms: binary search.*No matching excerpt returned: unsupported zebracorn/s);await click(p,'private-doc-pack');assert.match(await p.locator('.private-study-pack').textContent(),/Partial search coverage/);
    await p.locator('#private-query').fill('binary search');await p.locator('#private-search-form button').click();assert.equal(await p.locator('.private-coverage').count(),0);
    await p.locator('#private-query').fill('unsubmitted draft');await click(p,'private-doc-pack');assert.match(await p.locator('.private-study-pack').textContent(),/Proposed answer: Binary search/);assert.match(await p.locator('.private-study-pack').textContent(),/Based on submitted search: binary search/);await click(p,'clear-private-search');assert.equal(await p.locator('#private-query').inputValue(),'');assert.equal(await p.locator('.private-excerpt').count(),5);
    assert.equal(await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1')),snapshot);
    assert.equal(await p.locator('.document-row').count(),count);
    await click(p,'save-private-excerpt');assert.match(await p.locator('#f-text').inputValue(),/Page 1.*\n\nBinary search/s);
    await click(p,'close-modal');assert.equal(await p.locator('.document-row').count(),count);
    // Actual Vietnamese DOCX and literal untrusted markup; no HTML interpretation.
    const docx=zip(body(para('Tìm kiếm nhị phân là kỹ thuật chia đôi phạm vi tìm kiếm. &lt;img src=x onerror=alert(1)&gt;')+para('Một đoạn văn về tích phân và diện tích.')+'<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Chương 2 &lt;img src=x&gt;</w:t></w:r></w:p>'+para('Ma trận và phép biến đổi tuyến tính.')));
    await upload('lecture.docx',docx);
    assert.match(await p.locator('.private-excerpt').first().textContent(),/Paragraph 1.*Tìm kiếm nhị phân/);
    assert.match(await p.locator('.private-excerpt').first().textContent(),/<img src=x onerror=alert\(1\)>/);
    assert.equal(await p.locator('.private-results img').count(),0);assert.match(await p.locator('.private-results .private-excerpt').last().textContent(),/Paragraph 4.*Document heading \(paragraph 3\): Chương 2 <img src=x>.*Ma trận/s);
    await p.locator('#private-query').fill('tim kiem nhi phan');await p.locator('#private-search-form button').click();
    assert.equal(await p.locator('.private-results .private-excerpt').count(),1);
    await click(p,'private-doc-pack');assert.match(await p.locator('.private-study-pack').textContent(),/Proposed answer: Tìm kiếm nhị phân/);
    assert.equal(await p.evaluate(()=>localStorage.getItem('uniagent-workspace-v1')),snapshot);
    await p.locator('#theme').click();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await p.locator('.private-results').scrollIntoViewIfNeeded();await screenshot(p,device+'-private-document');
    // Only the explicit material form persists the reviewed excerpt, not the binary or remaining preview.
    await click(p,'save-private-excerpt');assert.match(await p.locator('#f-text').inputValue(),/Tìm kiếm nhị phân/);
    await submit(p);assert.equal(await p.locator('.document-row').count(),count+1);
    await click(p,'clear-private-doc');assert.equal(await p.locator('.private-excerpt').count(),0);
    assert.equal(await p.locator('.document-row').count(),count+1);
    const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('uniagent-workspace-v1')));
    assert.ok(saved.docs.some(d=>d.title.startsWith('lecture.docx')&&d.text.includes('Tìm kiếm nhị phân')));
    assert.ok(!JSON.stringify(saved).includes('Một đoạn văn về tích phân'));
    await p.reload();await p.locator('#app[data-page=library] h1').waitFor();assert.equal(await p.locator('.private-excerpt').count(),0);
    assert.deepEqual(external,[]);assert.deepEqual(posts,[]);
    await ctx.close();console.log('PASS '+device+': real PDF/DOCX local extraction, search, source, cloze preview, unsafe text, explicit save, reload and no external requests');
  }
  // A late AI response must never be attached to a workspace replaced while waiting.
  {
    const ctx=await browser.newContext({viewport:{width:1024,height:768}}),p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    let release;const gate=new Promise(resolve=>{release=resolve});
    await p.route('**/api/agent',async route=>{
      if(route.request().method()==='GET')return route.fulfill({json:{public:{available:true},managed:false}});
      await gate;await route.fulfill({json:{mode:'ai',reply:'Stale response should not appear',sources:[],actions:[{name:'create_task',title:'Stale task',courseId:'',date:new Date().toISOString().slice(0,10),priority:'medium',minutes:15}]}});
    });
    await view(p,'assistant');await p.locator('#prompt').fill('Create task for old workspace');
    await p.locator('.chat-send').click();await p.locator('.thinking').waitFor();
    await p.locator('[data-view=settings]').click();await click(p,'clear-data');
    await p.getByRole('button',{name:'Clear workspace',exact:true}).last().click();await p.locator('#app[data-page=dashboard]').waitFor();
    await p.locator('[data-view=assistant]').click();
    release();await p.locator('.thinking').waitFor({state:'hidden'});
    assert.equal(await p.locator('.action-card').count(),0);
    assert.equal(await p.getByText('Stale response should not appear',{exact:true}).count(),0);
    assert.equal(await p.locator('#nav-count').textContent(),'0');
    await ctx.close();console.log('PASS late synthetic API response discarded after workspace replacement');
  }
  if(process.env.UI_PREVIEW_HTML){
    const ctx=await browser.newContext({viewport:{width:1440,height:1000}});
    const p=await ctx.newPage(),network=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    await p.goto(pathToFileURL(process.env.UI_PREVIEW_HTML).href);
    await p.locator('.focus-panel').waitFor();
    assert.ok(await p.evaluate(async()=> (await document.fonts.load('400 32px Lora','cần sắp Tiếng Việt')).some(f=>f.family==='Lora'&&f.status==='loaded')),'offline artifact must embed the font');
    for(const v of pages){await p.locator('[data-view="'+v+'"]').click();await p.locator('#app[data-page="'+v+'"]').waitFor();assert.equal(await p.locator('#app h1').count(),1);}
    assert.equal(await p.locator('#mode option[value=byok]').isDisabled(),true);await p.locator('[data-view=library]').click();assert.equal(await p.locator('#private-doc-file').count(),0);assert.match(await p.locator('.private-doc-panel').textContent(),/supported secure browser/);
    await p.locator('#theme').click();assert.equal(await p.locator('body').evaluate(e=>e.classList.contains('theme-dark')),true);
    await p.locator('[data-view="tasks"]').click();await click(p,'new-task');await p.locator('#f-title').fill('Offline preview task');await submit(p);await p.getByText('Offline preview task',{exact:true}).waitFor();
    assert.ok(await p.evaluate(()=>localStorage.getItem('uniagent-folio-offline-preview-v1')!==null));
    assert.deepEqual(network,[],'offline preview must not make automatic HTTP requests');
    await ctx.close();console.log('PASS offline review HTML: eight routes, theme and local task creation; no HTTP requests');
  }
  const parserTest=spawnSync(process.execPath,['--test','tests/document-browser.test.mjs'],{cwd:root,env:{...process.env,UNIAGENT_PLAYWRIGHT_MODULE:require.resolve('playwright'),UNIAGENT_CHROMIUM:path||chromium.executablePath()},stdio:'inherit'});assert.equal(parserTest.status,0,'real Chromium document adapter security regression');
  assert.deepEqual(errors,[]);console.log('PASS browser: 160 view/theme/language combinations; 2 workflow suites; loaded Lora + NFC/NFD shaping; no JS errors');
}finally{await browser?.close();child?.kill()}
