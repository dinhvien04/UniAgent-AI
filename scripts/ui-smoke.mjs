// Optional browser regression suite. No provider credentials or network inference.
// npm install --no-save --package-lock=false playwright && npx playwright install chromium
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {existsSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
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
const action=(p,a)=>p.locator('[data-action="'+a+'"]').first();
async function view(p,name){await p.goto(base+'/#'+name);await p.locator('#app[data-page="'+name+'"]').waitFor();await p.locator('#app h1').waitFor()}
async function click(p,a){await action(p,a).click()}
async function submit(p){await p.locator('#modal-form button[type=submit]').click();await p.locator('#modal').waitFor({state:'hidden'})}
async function screenshot(p,name){if(screens)await p.screenshot({path:screens+'/'+name+'.png',animations:'disabled'})}
try{
  for(let i=0;i<80;i++){try{if((await fetch(base+'/')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,executablePath:path,args:['--no-sandbox']});
  for(const [name,viewport] of [['desktop',{width:1440,height:1000}],['mobile',{width:390,height:844}]]){
    const ctx=await browser.newContext({viewport});
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
    await view(p,'dashboard');
    await p.waitForFunction(()=>{const i=document.querySelector('.orbital-illustration');return i?.complete&&i.naturalWidth>0});
    for(const theme of ['light','dark']){
      if(theme==='dark')await p.locator('#theme').click();
      for(const v of pages){
        await view(p,v);
        assert.equal(await p.locator('body').evaluate(el=>el.classList.contains('theme-dark')),theme==='dark');
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,name+' '+theme+' '+v+' overflows');
        assert.equal(await p.locator('[data-view="'+v+'"]').getAttribute('aria-current'),'page');
        if(name==='mobile'&&v==='dashboard'){const content=await p.locator('.hero-content').boundingBox(),art=await p.locator('.hero-art').boundingBox();assert.ok(art.height>=150 && art.y>=content.y+content.height,'mobile hero artwork must not overlap CTA');}
        if(v==='dashboard'||v==='assistant')await screenshot(p,name+'-'+theme+'-'+v);
      }
    }
    await p.locator('#theme').click();
    if(name==='mobile'){
      await p.locator('#menu').click();
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'true');
      await p.keyboard.press('Escape');
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'false');
      await p.locator('#menu').click();await p.locator('[data-view="dashboard"]').click();
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'false');
      await p.locator('#app[data-page="dashboard"]').waitFor();
      await p.locator('#menu').click();await p.locator('#nav-scrim').click({position:{x:380,y:400}});
      assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'false');
    }
    await view(p,'tasks');await click(p,'new-task');await p.locator('#f-title').fill('UI smoke task');await submit(p);
    const row=p.locator('.task-row').filter({hasText:'UI smoke task'});await row.waitFor();await row.locator('[data-action="toggle-task"]').click();assert.equal(await row.locator('[data-action="toggle-task"]').getAttribute('aria-pressed'),'true');
    await view(p,'calendar');const week=await p.locator('.calendar-toolbar h2').textContent();await click(p,'next-week');assert.notEqual(await p.locator('.calendar-toolbar h2').textContent(),week);await click(p,'this-week');assert.equal(await p.locator('.calendar-toolbar h2').textContent(),week);
    await view(p,'courses');await click(p,'new-course');await p.locator('#f-name').fill('UI smoke course');await p.locator('#f-code').fill('UI100');await p.locator('#f-grade').fill('4');await submit(p);await p.getByText('UI smoke course',{exact:true}).waitFor();
    await view(p,'library');await p.locator('#doc-search').fill('Blockchain');await p.getByText('Blockchain fundamentals (sample)',{exact:true}).waitFor();await p.locator('#knowledge-search').fill('blockchain');assert.ok(await p.locator('.knowledge-note').count()>0);
    await view(p,'review');await click(p,'new-practice');await submit(p);await p.locator('.flashcard').waitFor();assert.equal(await p.locator('.flashcard').getAttribute('aria-pressed'),'false');await click(p,'flip');assert.equal(await p.locator('.flashcard').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('.flash-back').getAttribute('aria-hidden'),'false');await screenshot(p,name+'-flashcard');await click(p,'quiz-answer');assert.ok(await p.locator('.quiz-option.correct').count());await click(p,'flash-known');
    await view(p,'assistant');
    // Always set local session explicitly, including when managed mode is configured.
    await view(p,'settings');await p.locator('#mode').selectOption('local');await p.locator('#ai-form button[type=submit]').click();
    // In-app navigation keeps the configured session, unlike a page reload.
    if(name==='mobile')await p.locator('#menu').click();await p.locator('[data-view="assistant"]').click();
    await p.locator('#prompt').fill('What is my GPA?');await p.locator('#chat-form button[type=submit]').click();await p.locator('.chat-message.assistant').nth(1).waitFor();assert.match(await p.locator('.chat-message.assistant').nth(1).textContent(),/GPA/i);
    await p.emulateMedia({reducedMotion:'reduce'});await view(p,'review');assert.equal(await p.locator('.flashcard-inner').evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await ctx.close();console.log('PASS '+name+': 8 views × 2 themes, workflows, reduced motion, navigation');
  }
  assert.deepEqual(errors,[]);console.log('PASS browser: 32 view/theme combinations; 2 workflow suites; no JS errors');
}finally{await browser?.close();child?.kill()}
