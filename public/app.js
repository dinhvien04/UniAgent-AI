import {translate,readLanguage,writeLanguage,languageLocale} from './i18n.js';
import {icon,metricIcons,studyWindow,reviewEvidence,validStudyGoal,citationTargets,renderAssistantMarkdown} from './ui.js';
import {KNOWLEDGE,REFERENCES,CATEGORIES,searchKnowledge,knowledgeSources,knowledgeFallback} from './knowledge.js';
import {referenceQuery,boundedHistory} from './conversation.js';
import {preciseProposals} from './precise-agent.js';
import {workspaceContext,materialSearch,prepareAction,applyWorkspaceAction,recordPractice,deterministicAnswer,workspaceAnswer,routeIntent,analyzeIntent} from './workspace-agent.js';
import {COLORS,newId,dateKey,addDays,daysBetween,validDate,fmtDate as coreFmtDate,dueLabel as coreDueLabel,clean,makeTask,initialState,sampleState,weightedGPA,makePlan,retrieve,makeFlashcards,makeQuiz,completeTask,validateImport} from './core.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const key='uniagent-workspace-v1', app=$('#app'), modal=$('#modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const safeColor=s=>/^#[0-9a-f]{6}$/i.test(s||'')?s:COLORS[0];
const today=()=>dateKey();
let language='en';
try{language=readLanguage(localStorage)}catch{}
const tr=(message,values)=>translate(language,message,values);
const locale=()=>languageLocale(language);
const fmtDate=s=>language==='en'?coreFmtDate(s):validDate(s)?new Intl.DateTimeFormat(locale(),{month:'short',day:'numeric'}).format(new Date(s+'T12:00:00')):tr('No date');
function dueLabel(s){
 if(language==='en')return coreDueLabel(s);
 if(!s)return tr('No date');
 const n=daysBetween(today(),s);
 return n===0?tr('Today'):n===1?tr('Tomorrow'):n<0?tr('{n}d overdue',{n:Math.abs(n)}):fmtDate(s);
}
const unit=(n,name)=>n+' '+tr(name);

const demoMode=new URLSearchParams(location.search).get('demo')==='1';
const intelligence=location.protocol==='file:'?null:await import('./study-intelligence.js').catch(()=>null);
let dailyBudget=demoMode?90:null,reviewBudget=demoMode?5:null,forecastGoal=demoMode?300:null,adaptiveSnapshot=null;
let forecastDeadline=null,forecastStart=null,demoPreviewUpdated=false,examConfig=null,examSnapshot=null,topicSnapshot=null;
const examReady=()=>intelligence?.EXAM_INTELLIGENCE_VERSION===1;
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
function examData(){
 if(!examReady()||!examConfig)return null;
 try{return intelligence.createExamPlan(state,{today:today(),timeZone:zone(),horizonDays:Math.max(1,Math.min(30,daysBetween(today(),examConfig.deadline)+1)),availability:{defaultMinutes:dailyBudget},reviewMinutesPerItem:reviewBudget,examGoal:examConfig})}catch{return null}
}
function topicData(){
 if(!examReady())return null;
 try{return intelligence.analyzeStudyTopics(state,{today:today(),timeZone:zone(),windowDays:30})}catch{return null}
}
const planDeadline=()=>forecastDeadline||addDays(today(),6);
const previewDays=()=>Math.max(1,Math.min(30,daysBetween(today(),planDeadline())+1));
function adaptiveData(){
 if(!intelligence)return null;
 try{return intelligence.analyzeProgress(state,{today:today(),horizonDays:intelligence.STUDY_INTELLIGENCE_VERSION>=2?previewDays():7,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',availability:{defaultMinutes:dailyBudget},reviewMinutesPerItem:reviewBudget,...(intelligence.STUDY_INTELLIGENCE_VERSION>=2?{studyGoal:forecastGoal===null?null:{startDate:forecastStart||today(),deadline:planDeadline(),minutes:forecastGoal}}:{})})}
 catch{return null}
}
const goalKey='uniagent-ui-weekly-goal-v1';
function demoState(){
 const sample=sampleState();
 sample.quiz=makeQuiz(sample.docs[0],4);sample.flashcards=makeFlashcards(sample.docs[0],4);
 return sample;
}
let state,weeklyGoal=0;
if(demoMode){state=demoState();weeklyGoal=300}
else{
 try{const raw=localStorage.getItem(key);state=raw?validateImport(JSON.parse(raw)):sampleState()}catch{state=sampleState()}
 try{weeklyGoal=validStudyGoal(localStorage.getItem(goalKey))}catch{}
}
let view='dashboard',taskFilter='all',weekOffset=0,quizIndex=0,quizAnswers={},flashIndex=0,flipped=false,docSearch='',modalHandler=null,busy=false,sessionAI={mode:location.protocol==='file:'?'local':'public'},managedAvailable=false,publicAvailable=null,aiConnection='unverified';
let knowledgeQuery='',knowledgeCategory='all',knowledgePage=1;
let chat=[{role:'assistant',ui:true,text:'Ask about your notes, deadlines or grades. Start with a suggestion below, or write your own question.'}];
let toastTimer, flashMotion=false, chatDraft='', followChat=false, workspaceEpoch=0;
// Private binary documents are isolated from workspace storage, AI context and backups.
let documentModule=null,privateDoc=null,privateRows=[],privatePack=null,privateQuery='',privateResultQuery='',privateRetrieval=null,privateBrowsePage=0,privateStatus='',documentJob=null;
const documentAvailable=()=>location.protocol!=='file:'&&globalThis.isSecureContext&&typeof Worker==='function'&&!!globalThis.crypto?.subtle;
const documentErrors=Object.freeze({'DOCUMENT_LIMIT':'The document exceeds supported size or structure limits.','INVALID_DOCUMENT':'Invalid or unsupported PDF/DOCX file.','UNSAFE_DOCUMENT':'Protected or unsafe document rejected.','NO_EXTRACTABLE_TEXT':'No extractable text found. Scanned images need OCR before import.','EXTRACTOR_UNAVAILABLE':'Local document parser unavailable in this browser.','DOCUMENT_TIMEOUT':'Local document parsing timed out.','DOCUMENT_CANCELLED':'Document import cancelled.'});
function resetPrivateDocument(){
 documentJob?.controller.abort();privateDoc=null;privateRows=[];privatePack=null;privateQuery='';privateResultQuery='';privateRetrieval=null;privateBrowsePage=0;privateStatus='';
}
async function importPrivateFile(file){
 if(!file||documentJob||!documentAvailable())return;
 resetPrivateDocument();const job={controller:new AbortController(),epoch:workspaceEpoch};documentJob=job;privateStatus='reading';renderPrivateDocument();
 try{
  documentModule??=await import('./knowledge-document-import.js');
  const doc=await documentModule.importBrowserDocument(file,{signal:job.controller.signal});
  if(job.epoch===workspaceEpoch&&!job.controller.signal.aborted){privateDoc=doc;privateRows=doc.chunks.slice(0,5);privateStatus='ready'}
 }catch(e){if(job.epoch===workspaceEpoch)privateStatus=Object.hasOwn(documentErrors,e?.code)?e.code:'EXTRACTOR_UNAVAILABLE'}
 finally{if(documentJob===job){documentJob=null;if(job.epoch===workspaceEpoch&&job.controller.signal.aborted)privateStatus='DOCUMENT_CANCELLED';renderPrivateDocument()}}
}
function documentLocation(location){
 const page=Number.isInteger(location?.page),n=page?location.page:location?.paragraph;
 return tr(page?'Page {n}':'Paragraph {n}',{n})+' · '+tr('Text offsets {start}–{end}',{start:location?.start,end:location?.end});
}
function documentProvenance(location){
 const base=documentLocation(location),section=location?.section;if(!section)return base;
 const headingPage=section.kind==='pdf-explicit-heading';
 return base+' · '+tr(headingPage?'Detected heading (page {n}): {title}':'Document heading (paragraph {n}): {title}',{n:headingPage?section.page:section.paragraph,title:section.title});
}
function privateDocumentPanel(){
 if(!documentAvailable())return '<section class="card private-doc-panel">'+sectionHead(tr('Private PDF / DOCX'),tr('Local extraction requires a supported secure browser. You can still paste extracted text.'))+'</section>';
 return '<section class="card private-doc-panel">'+sectionHead(tr('Private PDF / DOCX'),tr('Read and search documents inside this browser. No automatic save or AI request.'))+
 '<div class="private-doc-controls"><label class="file-label">'+icon('upload')+'<span>'+esc(tr('Choose PDF or DOCX'))+'</span><input id="private-doc-file" type="file" class="visually-hidden" aria-label="'+esc(tr('Choose PDF or DOCX'))+'" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"><small>'+esc(tr('Up to 10 MiB · text only · one document at a time'))+'</small></label><div><p class="muted">'+esc(tr('Private preview resets on reload or workspace replacement. No OCR; extraction may omit layout, tables or formulas. A new file replaces the preview.'))+'</p><div id="private-doc-status" role="status" aria-live="polite"></div><div id="private-doc-actions" class="actions"></div></div></div><div id="private-doc-content"></div></section>';
}
// File names, excerpts and practice text are never interpolated into HTML.
function privateNode(tag,content,cls=''){
 const node=document.createElement(tag);if(cls)node.className=cls;if(content!==undefined)node.textContent=String(content);return node;
}
function privateButton(action,label,index=null){
 const b=privateNode('button',tr(label),'button small');b.type='button';b.dataset.action=action;if(index!==null)b.dataset.id=String(index);return b;
}
function renderPrivateDocument(){
 const status=$('#private-doc-status'),actions=$('#private-doc-actions'),content=$('#private-doc-content'),input=$('#private-doc-file');
 if(!status||!actions||!content||!input)return;
 input.disabled=!!documentJob;input.closest('.file-label')?.classList.toggle('disabled',!!documentJob);actions.replaceChildren();content.replaceChildren();
 status.className=Object.hasOwn(documentErrors,privateStatus)?'notice warning':'private-status';
 status.textContent=documentJob?tr(documentJob.controller.signal.aborted?'Cancelling document import…':'Extracting document text locally…'):privateStatus==='ready'?tr('Document ready for review'):Object.hasOwn(documentErrors,privateStatus)?tr(documentErrors[privateStatus]):'';
 if(documentJob){const cancel=privateButton('cancel-private-doc','Cancel import');cancel.disabled=documentJob.controller.signal.aborted;actions.append(cancel);return}
 if(!privateDoc)return;
 actions.append(privateButton('clear-private-doc','Remove private preview'));
 const head=privateNode('div',undefined,'private-document-head');head.append(privateNode('h3',privateDoc.name),privateNode('small',tr('{n} extracted text characters · {chunks} excerpts',{n:privateDoc.characters,chunks:privateDoc.chunks.length}),'muted'));content.append(head);
 const form=privateNode('form',undefined,'private-search');form.id='private-search-form';
 const label=privateNode('label',tr('Search within this document'));label.htmlFor='private-query';const query=privateNode('input');query.id='private-query';query.name='query';query.maxLength=2500;query.value=privateQuery;query.placeholder=tr('Enter keywords');query.className='search';label.append(query);
 const search=privateNode('button',tr('Search excerpts'),'button');search.type='submit';form.append(label,search);content.append(form);if(privateResultQuery.trim())content.append(privateButton('clear-private-search','Clear document search'));
 content.append(privateButton('private-doc-pack','Preview extractive study pack'));
 const list=privateNode('div',undefined,'private-results');const searching=!!privateResultQuery.trim(),start=privateBrowsePage*5;list.append(privateNode('h3',tr(searching?'Matching private excerpts':'Browse private excerpts')));list.append(privateNode('p',searching?tr('{n} returned excerpts · up to 5 matches',{n:privateRows.length}):tr('Excerpts {start}–{end} of {n}',{start:start+1,end:start+privateRows.length,n:privateDoc.chunks.length}),'muted'));
 if(searching&&privateRetrieval?.coverage==='partial'){
  const coverage=privateNode('div',undefined,'notice warning private-coverage');coverage.setAttribute('role','status');coverage.append(privateNode('strong',tr('Only part of this search has matching excerpts.')));
  const parts=privateNode('ul',undefined,'private-coverage-parts');
  for(const part of privateRetrieval.parts??[])parts.append(privateNode('li',tr(part.evidence?'Matched terms: {query}':'No matching excerpt returned: {query}',{query:part.query})));coverage.append(parts);list.append(coverage);
 }
 if(!privateRows.length)list.append(privateNode('p',tr('No supported excerpt for this query. Try another keyword.'),'muted'));
 privateRows.forEach((row,i)=>{const item=privateNode('article',undefined,'private-excerpt');item.append(privateNode('small',documentProvenance(row.location),'muted'),privateNode('p',row.text),privateButton('save-private-excerpt','Review & save excerpt',i));list.append(item)});
 if(!searching&&privateDoc.chunks.length>5){const controls=privateNode('div',undefined,'private-paging');const prev=privateButton('private-doc-prev','Previous excerpts'),next=privateButton('private-doc-next','Next excerpts');prev.disabled=privateBrowsePage===0;next.disabled=start+privateRows.length>=privateDoc.chunks.length;controls.append(prev,next);list.append(controls)}
 content.append(list);
 if(privatePack){const pack=privateNode('section',undefined,'private-study-pack');pack.append(privateNode('h3',tr('Extractive study-pack preview')),privateNode('small',privateResultQuery.trim()?tr('Based on submitted search: {query}',{query:privateResultQuery}):tr('Based on first document excerpts'),'muted'),privateNode('p',tr('Exact source sentences and cloze answers only. Review them; nothing is saved or sent to AI.'),'muted'));
  if(privatePack.coverage==='partial')pack.append(privateNode('p',tr('Partial search coverage: review the quotes; some requested topics are not represented.'),'notice warning'));
  if(privatePack.status!=='supported')pack.append(privateNode('p',tr('No complete supported sentences for this query.'),'muted'));
  for(const row of privatePack.summary){const entry=privateNode('div',undefined,'private-excerpt');entry.append(privateNode('small',documentProvenance(row.source.location),'muted'),privateNode('p',row.text));pack.append(entry)}
  if(privatePack.questions.length){pack.append(privateNode('h3',tr('Cloze flashcard preview')));for(const q of privatePack.questions){const entry=privateNode('div',undefined,'private-excerpt');entry.append(privateNode('strong',q.question),privateNode('p',tr('Proposed answer')+': '+q.answer),privateNode('small',documentProvenance(q.source.location),'muted'));pack.append(entry)}}
  content.append(pack);
 }
}
function searchPrivateDocument(){
 if(!privateDoc||!documentModule)return;
 try{const query=privateQuery.trim(),result=query?documentModule.retrieveDocumentChunks(privateDoc,query,{limit:5}):null;privateRetrieval=result;privateRows=result?result.rows:privateDoc.chunks.slice(0,5);privateResultQuery=query;privateBrowsePage=0;privatePack=null;renderPrivateDocument();$('#private-query')?.focus({preventScroll:true})}catch{toast(tr('Unable to search this document.'))}
}
function browsePrivateDocument(delta){
 if(!privateDoc||privateResultQuery.trim())return;
 privateBrowsePage=Math.max(0,Math.min(Math.ceil(privateDoc.chunks.length/5)-1,privateBrowsePage+delta));privateRows=privateDoc.chunks.slice(privateBrowsePage*5,privateBrowsePage*5+5);renderPrivateDocument();const heading=$('.private-results h3');heading?.setAttribute('tabindex','-1');heading?.focus();
}
function savePrivateExcerpt(index){
 const row=privateRows[index],current=privateDoc?.chunks.find(c=>c.id===row?.id&&c.text===row.text);
 if(!current)return;
 // Existing explicit material-save form; use value properties for untrusted text.
 docModal();$('#f-title').value=(privateDoc.name+' · '+documentLocation(current.location)).slice(0,120);
 $('#f-text').value=documentProvenance(current.location)+'\n\n'+current.text;
 const warn=privateNode('p',tr('Saving this reviewed excerpt creates an ordinary local material. Later AI requests may share relevant excerpts; select Local tools to keep chat on-device.'),'notice warning');$('#modal-form .modal-footer').before(warn);
}
const mobileNav=matchMedia('(max-width: 900px)');
function setNav(open,restoreFocus=false){
 const sidebar=$('#sidebar'),menu=$('#menu'),scrim=$('#nav-scrim'),active=mobileNav.matches&&open;
 sidebar.classList.toggle('open',active);sidebar.inert=mobileNav.matches&&!active;scrim.hidden=!active;
 $('.main').inert=active;$('.topbar').inert=active;$('.skip-link').inert=active;
 if(active){sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');sidebar.setAttribute('aria-label',tr('Workspace'));sidebar.querySelector('[aria-current="page"]')?.focus()}
 else{sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');sidebar.removeAttribute('aria-label')}
 menu.setAttribute('aria-expanded',String(active));menu.setAttribute('aria-label',active?tr('Close navigation menu'):tr('Open navigation menu'));
 if(restoreFocus&&mobileNav.matches)menu.focus();
}
function hydrateIcons(){$$('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon)})}
const titles={dashboard:'Overview',assistant:'AI Assistant',tasks:'Tasks',calendar:'Study planner',courses:'Courses & grades',library:'Study materials',review:'Practice & review',settings:'Settings & data'};
function save(){if(demoMode)return true;try{localStorage.setItem(key,JSON.stringify(state));return true}catch{toast(tr('Storage is full or unavailable. Export a backup before closing.'));return false}}
function toast(msg){$('#toast').textContent=tr(msg);$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
function log(text){state.activity.unshift({text,date:new Date().toISOString()});state.activity=state.activity.slice(0,30);save()}
function rerender(){save();render()}
function go(v){if(!Object.hasOwn(titles,v))v='dashboard';view=v;location.hash=v;setNav(false);render();app.focus({preventScroll:true});window.scrollTo(0,0)}
function title(h,d,extra=''){return '<div class="page-head"><div><h1>'+esc(h)+'</h1><p>'+esc(d)+'</p></div>'+extra+'</div>'}
function button(text,action,classes='button',extra=''){return '<button class="'+classes+'" data-action="'+action+'" '+extra+'>'+esc(text)+'</button>'}
function empty(head,body){return '<div class="empty"><span class="empty-icon">'+icon('inbox')+'</span><strong>'+esc(head)+'</strong><span>'+esc(body)+'</span></div>'}
function iconButton(text,action,glyph,classes='button',extra=''){return '<button type="button" class="'+classes+'" data-action="'+action+'" '+extra+'>'+icon(glyph)+'<span>'+esc(text)+'</span></button>'}
function courseName(id){return state.courses.find(c=>c.id===id)?.name||tr('General')}
function courseOptions(sel=''){return ('<option value="">'+esc(tr("General / no course"))+'</option>')+state.courses.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===sel?'selected':'')+'>'+esc(c.name)+'</option>').join('')}
function docOptions(){return state.docs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.title)+'</option>').join('')}
function tasksSorted(tasks){return [...tasks].sort((a,b)=>Number(a.done)-Number(b.done)||(a.date||'9999').localeCompare(b.date||'9999')||({high:0,medium:1,low:2}[a.priority]??1)-({high:0,medium:1,low:2}[b.priority]??1))}
function taskRow(t,extra=true){return '<div class="task-row '+(t.done?'done':'')+'"><button class="check '+(t.done?'checked':'')+'" data-action="toggle-task" data-id="'+esc(t.id)+'" aria-label="'+(t.done?tr('Mark incomplete'):tr('Complete task'))+'" aria-pressed="'+t.done+'">'+(t.done?icon('check'):'')+'</button><div class="task-main"><strong>'+esc(t.title)+'</strong><small>'+esc(courseName(t.courseId))+' · '+esc(dueLabel(t.date))+(t.minutes?' · '+esc(unit(t.minutes,'min')):'')+'</small></div><span class="tag '+esc(t.priority)+'">'+esc(tr(t.priority))+'</span>'+(extra?'<div class="row-actions"><button class="mini" data-action="edit-task" data-id="'+esc(t.id)+('" title="'+esc(tr("Edit task"))+'" aria-label="'+esc(tr("Edit task"))+'">')+icon('edit')+'</button><button class="mini" data-action="delete-task" data-id="'+esc(t.id)+('" title="'+esc(tr("Delete task"))+'" aria-label="'+esc(tr("Delete task"))+'">')+icon('trash')+'</button></div>':'')+'</div>'}
function metric(label,symbol,num,note,color=''){return '<div class="metric '+color+'"><div class="metric-top"><div class="metric-icon '+color+'">'+icon(metricIcons[symbol]||'overview')+'</div><span>'+esc(label)+'</span></div><strong>'+esc(num)+'</strong><small>'+esc(note)+'</small></div>'}
function sectionHead(h,sub,extra=''){return '<div class="card-head"><div><h2>'+esc(h)+'</h2>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+extra+'</div>'}
function courseCard(c){const tasks=state.tasks.filter(t=>t.courseId===c.id),done=tasks.filter(t=>t.done).length,perc=tasks.length?Math.round(100*done/tasks.length):0;return '<div class="course-card" style="--course-color:'+safeColor(c.color)+'"><div class="course-identity"><div class="course-icon">'+esc(c.code?.slice(0,2)||c.name.slice(0,1))+'</div><div><h3>'+esc(c.name)+'</h3><p class="muted">'+esc(c.code||tr('Course'))+' · '+esc(c.credits)+(' '+esc(tr("credits"))+'</p></div></div><div class="course-progress"><small>'+esc(tr("Task progress ·"))+' ')+done+' / '+tasks.length+'</small><div class="progress-line"><div class="progress-track"><div class="progress-fill" style="width:'+perc+'%;background:'+safeColor(c.color)+'"></div></div><small>'+perc+('%</small></div></div><div class="course-grade"><small>'+esc(tr("Grade"))+'</small><strong>')+(c.grade==null?'—':esc(Number(c.grade).toFixed(2)))+'</strong><small>'+(c.grade==null?tr('Not graded'):tr('out of 4.0'))+'</small></div><div class="actions">'+button(tr('Edit'),'edit-course','button small','data-id="'+esc(c.id)+'"')+button(tr('Remove'),'delete-course','button ghost small danger','data-id="'+esc(c.id)+'"')+'</div></div>'}
function goalPanel(logged){
 const percent=weeklyGoal?Math.round(logged/weeklyGoal*100):0;
 return `<section class="card weekly-goal">${sectionHead(tr('Weekly study goal'),tr('Last 7 days'),button(tr(weeklyGoal?'Edit goal':'Set goal'),'study-goal','button ghost small'))}
  <div class="goal-value"><strong>${esc(unit(logged,'min'))}</strong><span>${esc(weeklyGoal?tr('of {n} min target',{n:weeklyGoal}):tr('No target set'))}</span></div>
  ${weeklyGoal?`<progress class="goal-track" max="${weeklyGoal}" value="${Math.min(weeklyGoal,logged)}" aria-label="${esc(tr('Weekly study goal'))}"></progress><p class="muted">${esc(tr('{n}% of goal',{n:percent}))} · ${esc(logged>=weeklyGoal?tr('Goal reached'):tr('{n} min remaining',{n:weeklyGoal-logged}))}</p>`:'<p class="muted">'+esc(tr('Set your own time target to track recorded study sessions.'))+'</p>'}
 </section>`;
}
function nextRecommendation(report){
 const choices={
  'enter-availability':['Set your available study time','go-calendar','calendar'],
  'estimate-task-effort':['Estimate unfinished task effort','go-tasks','tasks'],
  'replan-overdue':['Replan overdue work','go-calendar','calendar'],
  'reallocate-deadline-capacity':['Adjust time before your deadline','go-calendar','calendar'],
  'protect-deadline-buffer':['Check your deadline buffer','go-calendar','calendar'],
  'spaced-review':['Review due questions','go-review','review'],
  'target-weak-source':['Practice your weaker material','go-review','review'],
  'confirm-weak-source':['Collect more practice evidence','go-review','review'],
  'collect-practice-evidence':['Start a practice session','go-review','review'],
  'record-study-time':['Record study time','log-time','progress'],
  'review-study-consistency':['Review your study schedule','go-calendar','calendar'],
  'relearn-item':['Review due questions','go-review','review'],
  'revisit-material':['Practice your weaker material','go-review','review'],
  'review-study-goal':['Check your study-time forecast','go-calendar','calendar']
 };
 const recommendation=report?.recommendations?.find(r=>Object.hasOwn(choices,r.code));
 if(!recommendation)return '';
 const [label,action,glyph]=choices[recommendation.code];
 return '<div class="next-recommendation"><span>'+esc(tr('Suggested next step'))+'</span>'+iconButton(tr(label),action,glyph,'button small')+'</div>';
}
function learningPulse(report){
 if(!report?.progress)return '';
 const {tasks,practice}=report.progress;
 return `<section class="card learning-pulse">${sectionHead(tr('Learning pulse'),tr('Recorded activity · last 7 days'))}
 <div class="pulse-metrics"><div><strong>${tasks.completedLast7}</strong><span>${esc(tr('Tasks completed'))}</span></div><div><strong>${practice.current.attempts}</strong><span>${esc(tr('Quiz answers + flashcard ratings'))}</span></div><div><strong>${report.reviews.due.length}</strong><span>${esc(tr('Due or new review items'))}</span></div></div>
 <div class="pulse-links"><span>${esc(tr('Review your actual answers and self-ratings, not an inferred mastery score.'))}</span>${button(tr('Practice & review'),'go-review','button small')}</div>
 ${examSnapshot?'<div class="exam-pulse"><div><small>'+esc(tr('Exam review goal'))+' · '+esc(courseName(examSnapshot.goal.courseId))+'</small><strong>'+esc(examSnapshot.progress.targetItems===null?'—':tr('{done} / {target} clean reviewed items',{done:examSnapshot.progress.recordedCleanItems,target:examSnapshot.progress.targetItems}))+'</strong><small>'+esc(tr('Latest recorded day in goal period has no missed answer or recall.'))+'</small></div>'+button(tr('Exam preview'),'go-calendar','button small')+'</div>':''}
 ${diagnosticsNote(report)}</section>`;
}
function aheadPanel(){
 const next=Array.from({length:7},(_,i)=>addDays(today(),i)),w=studyWindow(state,next);
 return `<section class="card week-ahead">${sectionHead(tr('Week ahead'),tr('Today through the next 6 days'),button(tr('Study planner'),'go-calendar','button ghost small'))}
  <div class="goal-value"><strong>${esc(unit(w.pendingMinutes,'min'))}</strong><span>${esc(tr('planned time remaining'))}</span></div>
  <div class="insight-pairs"><span>${esc(tr('Upcoming tasks'))}<strong>${w.pending}</strong></span><span>${esc(tr('Completed'))}<strong>${w.completed}</strong></span></div>
  ${adaptiveSnapshot?'<div class="adaptive-dashboard"><small>'+esc(tr('Adaptive preview through {date}',{date:fmtDate(adaptiveSnapshot.plan.through)}))+'</small><span>'+esc(adaptiveSnapshot.plan.summary.unknownAvailabilityDays?tr('Set availability to check deadline capacity'):adaptiveSnapshot.plan.summary.maxKnownPrefixShortfall?tr('At least {n} extra min needed by a deadline',{n:adaptiveSnapshot.plan.summary.maxKnownPrefixShortfall}):tr('No known deadline deficit in this preview'))+'</span><button class="button ghost small" data-action="go-review">'+esc(tr('{n} due or new reviews',{n:adaptiveSnapshot.reviews.due.length}))+'</button></div>':''}
  ${nextRecommendation(adaptiveSnapshot)}
 </section>`;
}
function workspaceBanner(){
 if(!demoMode)return state.sample&&view!=='dashboard'?'<div class="workspace-ribbon"><span>'+icon('info')+esc(tr('Sample workspace — explore with example data.'))+'</span></div>':'';
 const steps=[['dashboard','Overview','overview'],['calendar','Planner','calendar'],['review','Practice','review'],['assistant','Assistant','spark']];
 const tips={dashboard:'Check the sample deadlines and study goal. Continue to Planner to create a real schedule.',calendar:'Change 90 to 120 minutes per day, then update the preview. Watch the deadline warning change.',review:'Answer one quiz question or rate a flashcard. Check the live review queue and practice evidence.',assistant:'Ask about binary search, inspect returned sources, then try a task proposal and approve it manually.'};
 const stepIndex=steps.findIndex(([route])=>route===view),next=stepIndex>=0?steps[stepIndex+1]:null;
 const didPractice=(state.practiceHistory||[]).length>0;
 const aiReply=chat.some(m=>m.role==='assistant'&&!m.error&&(m.mode==='ai'||m.inference===true));
 const returnedSources=chat.some(m=>m.role==='assistant'&&!m.error&&(m.mode==='ai'||m.inference===true)&&Array.isArray(m.sources)&&m.sources.length);
 const approved=chat.some(m=>m.actions?.some(a=>a.applied));
 const checks=[['Preview updated',demoPreviewUpdated],['Practice recorded',didPractice],['AI response with source',aiReply&&returnedSources],['Proposal applied',approved]];
 const checked=checks.filter(([,done])=>done).length;
 const demoAction=view==='calendar'?['Set availability','demo-budget']:view==='review'&&state.quiz.length?['Try a quiz question','jump-quiz']:view==='assistant'&&!returnedSources?['Prepare source question','demo-source-prompt']:view==='assistant'&&!approved?['Prepare task proposal','demo-task-prompt']:null;
 return `<section class="demo-guide" aria-label="${esc(tr('Guided demo'))}"><div class="demo-head"><div><strong>${esc(tr(state.sample?'Guided demo · sample workspace':'Guided demo · isolated workspace'))}</strong><span class="demo-duration">${esc(tr('2–3 minute tour'))}</span><p>${esc(tr('Changes stay in this tab and reset on reload. Public AI has limited quota.'))}</p></div><a class="button small" href="?demo=0#dashboard">${esc(tr('Exit demo'))}</a></div>
 <nav class="demo-steps" aria-label="${esc(tr('Demo steps'))}">${steps.map(([route,label,glyph])=>iconButton(tr(label),'go-'+route,glyph,'button demo-step',route===view?'aria-current="step"':'')).join('')}</nav><details class="demo-checkpoints"><summary>${esc(tr('{n} of 4 actions experienced',{n:checked}))}</summary><ul>${checks.map(([label,done])=>'<li class="'+(done?'done':'')+'">'+icon(done?'check':'info')+'<span>'+esc(tr(label))+'</span><small>'+esc(tr(done?'Done':'Not yet'))+'</small></li>').join('')}</ul></details>${tips[view]?'<div class="demo-tip"><div><small>'+esc(tr('Step {n} of 4',{n:stepIndex+1}))+'</small><p>'+esc(tr(tips[view]))+'</p></div><div class="demo-tip-actions">'+(demoAction?button(tr(demoAction[0]),demoAction[1],'button small'):'')+(next?iconButton(tr('Next: {step}',{step:tr(next[1])}),'go-'+next[0],'arrow','button small primary'):iconButton(tr('Back to overview'),'go-dashboard','overview','button small'))+'</div></div>':''}</section>`;
}
function demoLink(){return '<a class="button" href="?demo=1#dashboard">'+icon('spark')+esc(tr('Try guided demo'))+'</a>'}
function plannerContext(week){
 const w=studyWindow(state,week);
 const priority=tasksSorted(state.tasks.filter(t=>!t.done&&t.date&&week.includes(t.date)))[0];
 return `<section class="card planner-insight"><div><h2>${esc(tr('Weekly workload'))}</h2><p class="muted">${esc(tr('Based on tasks in the selected week'))}</p></div><div class="insight-pairs"><span>${esc(tr('Scheduled tasks'))}<strong>${w.scheduled}</strong></span><span>${esc(tr('Completed'))}<strong>${w.completed}</strong></span><span>${esc(tr('Time remaining'))}<strong>${esc(unit(w.pendingMinutes,'min'))}</strong></span></div>${priority?`<div class="planner-next"><div><small>${esc(tr('Next scheduled task'))}</small><strong>${esc(priority.title)}</strong><small>${esc(fmtDate(priority.date))} · ${esc(courseName(priority.courseId))}</small></div>${button(tr('Plan around this task'),'plan-task','button','data-id="'+esc(priority.id)+'"')}</div>`:''}</section>`;
}
const riskLabels=Object.freeze({'overdue':'Overdue','unknown-effort':'Effort not estimated','undated':'No deadline','outside-horizon':'Outside preview','shortfall':'Capacity shortfall','capacity-unknown':'Availability unknown','incomplete-estimates':'Other efforts unknown','tight':'Limited buffer','fits-known-capacity':'Fits known capacity'});
const reviewStatuses=Object.freeze({new:'New',due:'Due today',overdue:'Overdue',scheduled:'Scheduled'});
const weaknessLabels=Object.freeze({'limited-evidence':'Limited evidence','needs-review':'Needs review','watch':'Watch','no-recent-errors':'No recent errors'});
function diagnosticsNote(result){
 const d=result?.diagnostics;if(!d)return '';
 const omitted=(d.invalidTasks||0)+(d.invalidLogs||0)+(d.invalidAttempts||0)+(d.duplicateLinkedLogs||0);
 return omitted||d.truncated?.length?'<p class="notice warning adaptive-diagnostic">'+esc(tr('Some records were excluded or bounded. Review your data before relying on these estimates.'))+'</p>':'';
}
const goalRiskLabels=Object.freeze({'achieved-recorded':'Recorded goal achieved','expired-recorded-shortfall':'Goal ended below target','outside-horizon':'Goal outside preview','capacity-unknown':'Availability unknown','shortfall':'Capacity shortfall','unplanned':'Study time not yet planned','tight':'Limited buffer','fits-known-plan':'Fits known plan'});
const learningSignals=Object.freeze({'insufficient-evidence':'Not enough evidence','needs-relearning':'Needs relearning','mixed-evidence':'Mixed evidence','consistent-success':'Consistent recent success'});
const reviewPriorityLabels=Object.freeze({relearn:'Relearn',reinforce:'Reinforce',routine:'Routine',new:'New'});
const intervalLabels=Object.freeze({'new-item':'New item','failed-review':'Last review missed','same-day-relearning':'Relearned today','spaced-success':'Spaced successful review','repeat-lapse-cap':'Interval limited by repeated misses'});
function goalForecastPanel(f){
 if(!f)return '';
 return `<div class="goal-forecast"><div class="forecast-head"><h3>${esc(tr('Study-time goal forecast'))}</h3><span class="tag ${['shortfall','expired-recorded-shortfall'].includes(f.risk)?'high':f.risk==='achieved-recorded'?'low':'medium'}">${esc(tr(goalRiskLabels[f.risk]||'Not enough evidence'))}</span></div>
 <p class="muted">${esc(fmtDate(f.startDate))} — ${esc(fmtDate(f.deadline))} · ${esc(tr('Advisory, based on declared availability and recorded time'))}</p>
 <div class="insight-pairs forecast-values"><span>${esc(tr('Recorded'))}<strong>${esc(unit(f.recordedMinutes,'min'))}</strong></span><span>${esc(tr('Remaining goal'))}<strong>${esc(unit(f.remainingMinutes,'min'))}</strong></span><span>${esc(tr('Planned toward goal'))}<strong>${esc(unit(f.plannedMinutes,'min'))}</strong></span></div>
 <progress class="goal-track" max="${f.minutes}" value="${Math.min(f.minutes,f.recordedMinutes)}" aria-label="${esc(tr('Recorded progress toward exam study-time goal'))}"></progress>
 ${f.confidence==='incomplete'?'<p class="notice warning">'+esc(tr('Forecast inputs are incomplete. Known totals are not a guarantee.'))+'</p>':''}
 ${f.additionalKnownMinutesNeeded>0&&!f.unknownAvailabilityDays?'<p class="muted">'+esc(tr('{n} additional minutes beyond known capacity',{n:f.additionalKnownMinutesNeeded}))+'</p>':''}
 ${f.suggestedSlots.length?'<details><summary>'+esc(tr('Suggested free study slots'))+'</summary><ul>'+f.suggestedSlots.map(slot=>'<li>'+esc(fmtDate(slot.date))+' · '+esc(unit(slot.minutes,'min'))+'</li>').join('')+'</ul><p class="muted">'+esc(tr('These suggestions do not create tasks or study logs.'))+'</p></details>':''}
 </div>`;
}
function taskRiskDetail(t){
 const d=t.riskExplanation;if(!d)return '';
 const facts=[];
 if(d.estimatedMinutes!==null)facts.push(tr('{n} min estimated',{n:d.estimatedMinutes}));
 if(d.remainingMinutes!==null)facts.push(tr('{n} min unallocated',{n:d.remainingMinutes}));
 if(d.knownWorkThroughDeadline!==null&&d.knownCapacityThroughDeadline!==null)facts.push(tr('{work} min work / {capacity} min known capacity by deadline',{work:d.knownWorkThroughDeadline,capacity:d.knownCapacityThroughDeadline}));
 if(d.unknownAvailabilityDays>0)facts.push(tr('{n} days without availability',{n:d.unknownAvailabilityDays}));
 if(d.confidence==='incomplete')facts.push(tr('Incomplete inputs'));
 if(t.learningSignal==='needs-relearning')facts.push(tr('Focus blocks up to {n} min',{n:t.focusMinutes}));
 return facts.length?'<small class="risk-detail">'+esc(facts.join(' · '))+'</small>':'';
}
function capacityStrip(days){
 return `<div class="capacity-summary"><h3>${esc(tr('Daily study capacity'))}</h3><div class="capacity-strip">${days.map(d=>{
  const known=d.capacityMinutes!==null,amount=known&&d.capacityMinutes>0?Math.min(d.allocatedMinutes/d.capacityMinutes,1):0;
  return '<div class="capacity-cell"><strong>'+esc(fmtDate(d.date))+'</strong>'+(known?'<div class="capacity-meter" role="img" aria-label="'+esc(tr('{used} / {total} min allocated',{used:d.allocatedMinutes,total:d.capacityMinutes}))+'"><span style="width:'+amount*100+'%"></span></div><small>'+esc(d.allocatedMinutes+' / '+d.capacityMinutes+' '+tr('min'))+'</small>':'<div class="capacity-meter unknown" aria-hidden="true"></div><small>'+esc(tr('Unknown'))+'</small>')+'</div>';
 }).join('')}</div></div>`;
}
function riskRow(t){
 return '<div class="adaptive-risk"><span>'+esc(t.title)+taskRiskDetail(t)+'</span><div class="risk-actions"><span class="risk-label">'+esc(tr(riskLabels[t.risk]||'Needs review'))+'</span>'+button(tr('Edit task'),'edit-task','button small','data-id="'+esc(t.id)+'"')+'</div></div>';
}
function adaptivePlanner(){
 if(!adaptiveSnapshot)return '<div class="notice adaptive-unavailable">'+esc(tr('Adaptive preview is unavailable here. The standard planner still works.'))+'</div>';
 const p=adaptiveSnapshot.plan,s=p.summary,risks=p.tasks.filter(t=>t.risk!=='fits-known-capacity');
 return `<section class="card adaptive-plan">${sectionHead(tr('Adaptive study plan'),tr('Advisory preview through {date} · no tasks or deadlines are changed',{date:fmtDate(p.through)}),examReady()?button(tr('Exam preview'),'jump-exam','button small'):'')}
  <form id="adaptive-form" class="adaptive-controls">
   ${field(tr('Available minutes per day'),'available','number',dailyBudget??'','min="0" max="1440" step="1" placeholder="—"')}
   ${field(tr('Minutes per review item (optional)'),'reviewMinutes','number',reviewBudget??'','min="1" max="60" step="1" placeholder="—"')}
   ${adaptiveSnapshot.version>=2?field(tr('Exam / target date'),'forecastDeadline','date',planDeadline(),'min="'+today()+'" max="'+addDays(today(),29)+'" required')+field(tr('Study-time goal (optional)'),'forecastGoal','number',forecastGoal??'','min="1" max="43200" step="1" placeholder="—"'):''}
   <button class="button primary" type="submit">${esc(tr('Update preview'))}</button>
  </form><p class="muted adaptive-note">${esc(demoMode?tr('Sample availability is editable; estimates use the current sample records.'):tr('Availability and exam target are for this session (up to 30 days). Leave minutes blank if unknown; enter 0 for no study time.'))}</p>
  <div class="insight-pairs adaptive-metrics"><span>${esc(tr('Known available capacity'))}<strong>${s.unknownAvailabilityDays?'—':esc(unit(s.knownCapacityMinutes,'min'))}</strong><small>${esc(s.unknownAvailabilityDays?tr('{n} days without availability',{n:s.unknownAvailabilityDays}):tr('After recorded time today'))}</small></span>
   <span>${esc(tr('Allocated task time'))}<strong>${esc(unit(s.scheduledTaskMinutes,'min'))}</strong><small>${esc(tr('{n} min of known task effort',{n:s.totalTaskMinutes}))}</small></span>
   <span>${esc(tr('Unallocated task effort'))}<strong>${esc(unit(s.remainingTaskMinutes,'min'))}</strong><small>${esc(tr('{n} tasks lack estimates',{n:s.unknownEffortTasks}))}</small></span>
   <span>${esc(tr('Review time allocated'))}<strong>${reviewBudget===null?'—':esc(unit(s.reviewMinutes,'min'))}</strong><small>${esc(reviewBudget===null?tr('Review duration not set'):tr('{n} review items allocated',{n:s.reviewItemsScheduled}))}</small></span></div>
  ${s.maxKnownPrefixShortfall>0?'<div class="notice warning capacity-warning">'+esc(tr('At least {n} extra min needed by a deadline',{n:s.maxKnownPrefixShortfall}))+'</div>':''}
  ${risks.length?'<div class="adaptive-risks">'+risks.slice(0,3).map(riskRow).join('')+(risks.length>3?'<details><summary>'+esc(tr('{n} additional tasks to check',{n:risks.length-3}))+'</summary>'+risks.slice(3).map(riskRow).join('')+'</details>':'')+'</div>':''}
  ${capacityStrip(p.days.slice(0,7))}${p.days.length>7?'<details class="extended-capacity"><summary>'+esc(tr('{n} more preview days',{n:p.days.length-7}))+'</summary>'+capacityStrip(p.days.slice(7))+'</details>':''}
  ${goalForecastPanel(adaptiveSnapshot.goalForecast)}
  <details class="adaptive-days"><summary>${esc(tr('View schedule by day'))}</summary>
   ${p.days.map(d=>{const grouped=new Map();for(const session of d.sessions){const key=session.kind==='task'?session.taskId:session.reviewKey;const previous=grouped.get(key);if(previous)previous.minutes+=session.minutes;else grouped.set(key,{...session})}const sessions=[...grouped.values()];return '<div class="adaptive-day"><div><strong>'+esc(fmtDate(d.date))+'</strong><small>'+esc(d.capacityMinutes===null?tr('Availability unknown'):tr('{used} / {total} min allocated',{used:d.allocatedMinutes,total:d.capacityMinutes}))+'</small></div><div>'+ (sessions.length?sessions.slice(0,8).map(item=>'<div class="adaptive-session"><span>'+esc(item.kind==='task'?item.title:tr('Review: {source}',{source:item.source||tr('General')}))+(item.recovery?' · '+esc(tr('Overdue')):'')+'</span><strong>'+esc(unit(item.minutes,'min'))+'</strong></div>').join('')+(sessions.length>8?'<small>'+esc(tr('{n} additional sessions',{n:sessions.length-8}))+'</small>':''):'<small>'+esc(tr('No allocated sessions'))+'</small>')+'</div></div>'}).join('')}
  </details>${diagnosticsNote(adaptiveSnapshot)}
 </section>`;
}
const examRisks=Object.freeze({'no-current-practice':'No exact current practice items','achieved-recorded':'Recorded exam review goal achieved','expired-recorded-shortfall':'Exam goal ended below target','target-exceeds-catalog':'Target exceeds current practice set','outside-horizon':'Exam deadline outside preview','review-duration-unknown':'Review duration not set','capacity-unknown':'Availability unknown','opportunity-shortfall':'Not enough review opportunities','opportunities-fit':'Review opportunities fit'});
const examReasons=Object.freeze({'no-exact-current-items':'No exact linked practice items','catalog-gap':'Not enough distinct current items','deadline-passed':'Exam deadline passed','deadline-outside-preview':'Extend preview to exam date','missing-review-duration':'Set minutes per review item above','unknown-availability':'Enter known availability above','unestimated-task-effort':'Some tasks lack effort estimates','not-enough-known-minutes':'Not enough known spare minutes','fragmented-capacity':'Spare time may be split into blocks too small for review','review-date-constraint':'Review dates limit available slots','incomplete-inputs':'Incomplete or unlinked records'});
const examSessionReasons=Object.freeze({'relearn-missed-item':'Relearn missed item','reinforce-after-lapse':'Reinforce after lapse','target-observed-errors':'Target observed errors','diagnostic-practice':'Collect practice evidence','spaced-recall':'Spaced recall'});
const topicTrends=Object.freeze({'insufficient-comparable-evidence':'Not enough comparable evidence','fewer-observed-errors':'Fewer observed errors','more-observed-errors':'More observed errors','unchanged-observed-error-rate':'Observed error rate unchanged'});
function examPlanPanel(){
 if(!examReady())return '';
 const e=examSnapshot,courseId=examConfig?.courseId||(demoMode?state.courses[0]?.id:'')||'';
 const opts='<option value="">'+esc(tr('Choose a course'))+'</option>'+state.courses.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===courseId?'selected':'')+'>'+esc(c.name)+'</option>').join('');
 const summary=e?examResults(e):examConfig?'<p class="notice warning">'+esc(tr('Exam selection changed or is unavailable. Choose a current course and date again.'))+'</p>':'<p class="muted">'+esc(tr('Choose a course and exam date to preview reviews from its exact linked practice items.'))+'</p>';
 return '<section class="card exam-plan" id="exam-plan">'+sectionHead(tr('Exam review goal by course'),tr('Alternative preview · review only within spare capacity after task commitments'))+
 '<p class="notice">'+esc(tr('Do not combine this preview with the general plan above. It replaces the general review allocation in the preview only; no records change.'))+'</p>'+
 '<form id="exam-form" class="exam-controls">'+selectField(tr('Course'),'examCourse',opts)+field(tr('Exam deadline'),'examDeadline','date',examConfig?.deadline||(demoMode?planDeadline():''),'required min="'+today()+'" max="'+addDays(today(),29)+'"')+field(tr('Distinct item target (optional)'),'examItems','number',examConfig?.targetItems??'','min="1" max="2000" step="1" placeholder="—"')+
 '<button class="button primary" type="submit">'+esc(tr('Preview exam reviews'))+'</button></form><p class="muted">'+esc(tr('Goal starts {date}. Uses the availability and review duration entered above. Blank item target uses the exact current set.',{date:fmtDate(examConfig?.startDate||today())}))+'</p>'+summary+(examConfig?button(tr('Clear exam preview'),'clear-exam','button small'):'')+'</section>';
}
function examResults(e){
 const p=e.progress,f=e.forecast,next=e.actions.find(a=>a.code==='review-next-exam-item'),suggestions=e.practiceSuggestions;
 return '<div class="exam-results"><div class="forecast-head"><h3>'+esc(courseName(e.goal.courseId))+' <span class="exam-deadline">· '+esc(fmtDate(e.goal.deadline))+'</span></h3><span class="tag '+(f.risk==='achieved-recorded'?'low':f.risk==='opportunities-fit'?'medium':'high')+'">'+esc(tr(examRisks[f.risk]||'Not enough evidence'))+'</span></div>'+
 '<div class="exam-metrics"><div><small>'+esc(tr('Clean reviewed items'))+'</small><strong>'+esc(p.recordedCleanItems)+' / '+esc(p.targetItems??'—')+'</strong></div><div><small>'+esc(tr('Review opportunities planned'))+'</small><strong>'+esc(f.plannedDistinctItems)+'</strong><small>'+esc(unit(f.plannedMinutes,'min'))+'</small></div><div><small>'+esc(tr('Remaining distinct items'))+'</small><strong>'+esc(p.remainingItems??'—')+'</strong></div></div>'+
 (p.targetItems!==null?'<progress class="goal-track" value="'+Math.min(p.targetItems,p.recordedCleanItems)+'" max="'+p.targetItems+'" aria-label="'+esc(tr('Recorded exam item progress'))+'"></progress>':'')+
 '<p class="muted">'+esc(tr('Only a recorded error-free latest item-day in the goal period counts. Planned opportunities are not successful reviews or exam scores.'))+'</p>'+
 '<div class="exam-kind"><span>'+esc(tr('Quiz answers'))+' <strong>'+p.quiz.recordedCleanItems+' / '+p.quiz.currentItems+'</strong></span><span>'+esc(tr('Flashcard self-ratings'))+' <strong>'+p.flashcards.recordedCleanItems+' / '+p.flashcards.currentItems+'</strong></span></div>'+
 (f.confidence==='incomplete'?'<p class="notice warning">'+esc(tr('Forecast inputs are incomplete. Known totals are not a guarantee.'))+'</p>':'')+
 (f.reasons.length?'<ul class="exam-reasons">'+f.reasons.map(r=>'<li>'+esc(tr(examReasons[r.code]||'Incomplete inputs'))+'</li>').join('')+'</ul>':'')+
 (f.additionalMinutesAtLeast>0?'<p class="muted">'+esc(tr('At least {n} additional known minutes needed',{n:f.additionalMinutesAtLeast}))+'</p>':'')+
 (next?iconButton(tr('Review next exam item'),'exam-review','review','button primary small','data-kind="'+esc(next.item.kind)+'" data-id="'+next.item.index+'"'):'')+
 (e.actions.some(a=>a.code==='link-course-materials')?button(tr('Manage study materials'),'go-library','button small'):'')+
 (suggestions.length?'<details class="exam-suggestions"><summary>'+esc(tr('Prepare missing practice'))+'</summary>'+suggestions.map(s=>'<div class="review-suggestion"><div><strong>'+esc(s.topicLabel)+'</strong><small>'+esc(tr(s.kind))+' · '+esc(tr(s.reason==='revisit-observed-errors'?'Revisit observed errors':'Collect practice evidence'))+'</small></div>'+button(tr('Prepare practice'),'exam-material','button small','data-id="'+esc(s.materialId)+'" data-kind="'+esc(s.kind)+'"')+'</div>').join('')+'</details>':'')+
 (e.topicProgress.length?'<details class="exam-topics"><summary>'+esc(tr('Current practice coverage by material'))+'</summary>'+e.topicProgress.map(t=>'<div class="exam-topic"><strong>'+esc(t.topicLabel)+'</strong><small>'+esc(tr('{done} / {total} clean reviewed items',{done:t.recordedCleanItems,total:t.currentItems}))+' · '+esc(tr('{n} planned opportunities',{n:t.plannedItems}))+'</small></div>').join('')+'</details>':'')+
 (f.plannedDistinctItems?'<details class="exam-sessions"><summary>'+esc(tr('Inspect exam review opportunities'))+'</summary>'+e.days.filter(d=>d.sessions.length).map(d=>'<div class="exam-day"><strong>'+esc(fmtDate(d.date))+' · '+esc(unit(d.allocatedMinutes,'min'))+'</strong>'+d.sessions.map(i=>'<div class="adaptive-session"><span>'+esc(i.topicLabel)+' · '+esc(tr(i.item.kind))+'<small>'+esc(tr(examSessionReasons[i.reason]||'Spaced recall'))+(i.timing==='exam-check-before-due'?' · '+esc(tr('Early exam check, not spaced success')):'')+'</small></span><strong>'+esc(unit(i.minutes,'min'))+'</strong></div>').join('')+'</div>').join('')+'</details>':'')+'</div>';
}
function topicEvidencePanel(r){
 if(!r)return '';
 const metric=(v,label)=>'<div><small>'+esc(tr(label))+'</small><strong>'+esc(v.current.observations?tr('{failed} / {total} item-days missed',{failed:v.current.failedObservations,total:v.current.observations}):tr('Not enough evidence'))+'</strong><small>'+esc(tr(topicTrends[v.trend.direction]||'Not enough comparable evidence'))+'</small></div>';
 const rows=r.topics.map(t=>'<div class="exam-topic"><strong>'+esc(t.label)+'</strong><small>'+esc(tr('{done} / {total} current items practiced',{done:t.coverage.practicedCurrentItems,total:t.coverage.currentItems}))+'</small><div class="profile-metrics">'+metric(t.quiz,'Quiz answers')+metric(t.flashcards,'Flashcard self-ratings')+'</div></div>').join('');
 const d=r.diagnostics,omitted=d.unlinkedAttempts||d.unlinkedCurrentItems||d.unlinkedMaterials||d.invalidItems||d.duplicateItems||d.truncated?.length;
 return '<details class="card topic-evidence"><summary>'+esc(tr('Learning evidence by linked material'))+'</summary><p class="muted">'+esc(tr('Last 30 days vs previous 30 days. Trends use comparable exact items only; coverage is not mastery.'))+'</p>'+
 (rows||'<p class="muted">'+esc(tr('No uniquely linked materials yet.'))+'</p>')+(omitted?'<p class="notice warning">'+esc(tr('Ambiguous or unlinked records are excluded from topic comparisons.'))+'</p>':'')+'</details>';
}
function evidenceProfile(report){
 const profile=report.learningProfile;if(!profile)return '';
 const rows=profile.courses.filter(c=>c.quiz.attempts||c.flashcards.attempts);
 const sourceRows=profile.sources.filter(c=>(!c.courseId)&&(c.quiz.attempts||c.flashcards.attempts));
 const units=[...rows.map(c=>({...c,label:c.name})),...sourceRows.map(c=>({...c,label:c.source||tr('General')}))];
 const evidence=(m,kind)=>'<div><small>'+esc(tr(kind))+'</small><strong>'+esc(m.attempts?m.correct+' / '+m.attempts:'—')+'</strong><small>'+esc(tr(learningSignals[m.signal]||'Not enough evidence'))+'</small><small>'+esc(tr('{failed} of {total} item-day observations had errors or missed recall',{failed:m.failedObservations,total:m.observations}))+'</small></div>';
 const recs=report.recommendations.filter(r=>r.code==='relearn-item'||r.code==='revisit-material').slice(0,4);
 return '<div class="adaptive-weakness learning-profile"><h3>'+esc(tr('Learning evidence · last 30 days'))+'</h3><p class="muted">'+esc(tr('Quiz correctness and flashcard self-ratings are separate; neither is a mastery score.'))+'</p>'+
 (units.length?units.slice(0,5).map(u=>'<div class="profile-row"><strong>'+esc(u.label)+'</strong><div class="profile-metrics">'+evidence(u.quiz,'Quiz answers')+evidence(u.flashcards,'Flashcard self-ratings')+'</div></div>').join(''):'<p class="muted">'+esc(tr('Not enough evidence yet. Complete practice to personalize recommendations.'))+'</p>')+
 (recs.length?'<h3>'+esc(tr('Recommended relearning'))+'</h3>'+recs.map(rec=>{
  if(rec.code==='relearn-item'){const item=report.reviews.items.find(i=>i.kind===rec.item.kind&&i.index===rec.item.index&&i.key===rec.item.key);if(!item)return '';
   return '<div class="review-suggestion"><div><strong>'+esc(item.question)+'</strong><small>'+esc(tr('{failed} of {total} item-day observations had errors or missed recall',{failed:rec.failedObservations,total:rec.observations}))+'</small></div>'+button(tr('Review item'),'relearn-item','button small','data-id="'+item.index+'" data-kind="'+item.kind+'"')+'</div>'}
  return '<div class="review-suggestion"><div><strong>'+esc(rec.source||tr('General'))+'</strong><small>'+esc(tr('{failed} of {total} item-day observations had errors or missed recall',{failed:rec.failedObservations,total:rec.observations}))+'</small></div>'+button(tr('Practice this material'),'revisit-material','button small','data-id="'+esc(rec.materialId)+'"')+'</div>';
 }).join(''):'')+'</div>';
}
function adaptiveReview(){
 if(!adaptiveSnapshot)return '<p class="muted review-hint">'+esc(tr('Adaptive preview is unavailable here. The standard planner still works.'))+'</p>';
 const {reviews,weaknesses}=adaptiveSnapshot;
 const queue=reviews.due.length?reviews.due:reviews.items;
 const row=item=>'<div class="review-suggestion"><div><strong>'+esc(item.question)+'</strong><small>'+esc(item.source||tr('General'))+' · '+esc(tr(item.kind))+' · '+esc(tr(reviewStatuses[item.status]))+' · '+esc(fmtDate(item.dueDate))+'</small>'+(item.reviewPriority?'<small>'+esc(tr(reviewPriorityLabels[item.reviewPriority]||'Routine'))+' · '+esc(tr(intervalLabels[item.intervalReason]||'New item'))+(item.intervalDays>0?' · '+esc(tr('{n} day interval',{n:item.intervalDays})):'')+'</small>':'')+'</div>'+button(tr('Review item'),'review-due','button small','data-id="'+item.index+'" data-kind="'+item.kind+'"')+'</div>';
 return `<div class="review-suggestions adaptive-review-queue"><h3>${esc(tr('Spaced review queue'))}</h3><p class="muted">${esc(tr('{n} due or new reviews',{n:reviews.due.length}))} · ${esc(tr('{n} scheduled later',{n:reviews.counts.scheduled}))}</p>
  ${queue.length?queue.slice(0,4).map(row).join('')+(queue.length>4?'<details class="more-reviews"><summary>'+esc(tr('{n} more review items',{n:queue.length-4}))+'</summary>'+queue.slice(4).map(row).join('')+'</details>':''):'<p class="muted">'+esc(tr('Generate practice to build a review schedule.'))+'</p>'}
  ${adaptiveSnapshot.learningProfile?evidenceProfile(adaptiveSnapshot):weaknesses.sources.length?'<div class="adaptive-weakness"><h3>'+esc(tr('Practice evidence · last 30 days'))+'</h3>'+weaknesses.sources.slice(0,3).map(source=>{const docs=state.docs.filter(d=>d.title===source.source);return '<div class="review-suggestion"><div><strong>'+esc(source.source||tr('General'))+'</strong><small>'+esc(tr(weaknessLabels[source.signal]||'Limited evidence'))+' · '+esc(tr('{failed} of {total} item-day observations had errors or missed recall',{failed:source.failedObservations,total:source.observations}))+'</small></div>'+(docs.length===1?button(tr('Practice this material'),'review-source','button small','data-id="'+esc(docs[0].id)+'"'):'')+'</div>'}).join('')+'</div>':''}
  ${diagnosticsNote(adaptiveSnapshot)}
 </div>`;
}
function openScheduledReview(kind,index){
 if(!['quiz','flashcard'].includes(kind)||!Number.isInteger(index))return;
 const previous=adaptiveSnapshot?.reviews.items.find(i=>i.kind===kind&&i.index===index);
 const current=adaptiveData()?.reviews.items.find(i=>i.kind===kind&&i.index===index);
 if(!previous||!current||current.key!==previous.key){toast(tr('Practice changed. Select a current review item.'));render();return}
 if(kind==='quiz'){quizIndex=index;delete quizAnswers[index]}
 else{flashIndex=index;flipped=false}
 render();
 const panel=$(kind==='quiz'?'.quiz-panel':'.flash-panel');panel?.scrollIntoView({block:'start',behavior:'instant'});(kind==='quiz'?panel?.querySelector('.quiz-option'):panel?.querySelector('.flashcard'))?.focus({preventScroll:true});
}
function reviewPanel(){
 const evidence=reviewEvidence(state.practiceHistory),accuracy=evidence.quizAttempts?Math.round(evidence.quizCorrect/evidence.quizAttempts*100)+'%':'—';
 return `<section class="card review-insight">${sectionHead(tr('Your practice insights'),tr('Based on saved answers and flashcard self-ratings'))}
  <div class="insight-pairs practice-stats"><span>${esc(tr('Quiz accuracy'))}<strong>${accuracy}</strong><small>${esc(tr('{correct} correct of {answered} answered',{correct:evidence.quizCorrect,answered:evidence.quizAttempts}))}</small></span><span>${esc(tr('Flashcards marked known'))}<strong>${evidence.flashKnown} / ${evidence.flashRatings}</strong><small>${esc(tr('Self-rated, not a quiz score'))}</small></span><span>${esc(tr(adaptiveSnapshot?'Review queue':'Items to revisit'))}<strong>${adaptiveSnapshot?adaptiveSnapshot.reviews.due.length:evidence.needsReview.length}</strong><small>${esc(tr(adaptiveSnapshot?'Due and new current items':'Latest result per question'))}</small></span></div>
  <div class="practice-jumps">${iconButton(tr('Start quiz'),'jump-quiz','review','button small')}${iconButton(tr('Study flashcards'),'jump-flash','library','button small')}${iconButton(tr('Review queue'),'jump-queue','calendar','button small')}${topicSnapshot?iconButton(tr('Learning evidence'),'jump-evidence','trend','button small'):''}${examReady()?iconButton(tr('Exam goal'),'review-exam','calendar','button small'):''}</div>${adaptiveSnapshot?.reviews.due.length?'<div class="next-review-cta"><div><small>'+esc(tr('Next review from your queue'))+'</small><strong>'+esc(adaptiveSnapshot.reviews.due[0].question)+'</strong><small>'+esc(adaptiveSnapshot.reviews.due[0].source||tr('General'))+' · '+esc(tr(adaptiveSnapshot.reviews.due[0].kind))+'</small></div>'+button(tr('Review item'),'review-due','button primary small','data-id="'+adaptiveSnapshot.reviews.due[0].index+'" data-kind="'+esc(adaptiveSnapshot.reviews.due[0].kind)+'"')+'</div>':''}
 </section>`;
}
function reviewQueuePanel(){
 const evidence=reviewEvidence(state.practiceHistory);
 return `<section class="card review-queue-panel">${sectionHead(tr('Review schedule'),tr('Choose an item to practice from your existing set.'))}
${adaptiveSnapshot?adaptiveReview():evidence.needsReview.length?`<div class="review-suggestions"><h3>${esc(tr('Review again'))}</h3>${evidence.needsReview.slice(0,3).map(row=>{const matches=state.docs.filter(d=>d.title===row.source),doc=matches.length===1?matches[0]:null;return '<div class="review-suggestion"><div><strong>'+esc(row.question)+'</strong><small>'+esc(row.source||tr('General'))+' · '+esc(tr(row.kind))+'</small></div>'+(doc?button(tr('Practice this material'),'review-source','button small','data-id="'+esc(doc.id)+'"'):'')+'</div>'}).join('')}</div>`:'<p class="muted review-hint">'+esc(evidence.quizAttempts||evidence.flashRatings?tr('No latest missed items in your saved history.'):tr('Answer a quiz or rate a flashcard to personalize this view.'))+'</p>'}
 </section>`;
}
function activityValues(bars){
 return '<details class="activity-values"><summary>'+esc(tr('Daily minutes · both periods'))+'</summary><table><thead><tr><th scope="col">'+esc(tr('Date'))+'</th><th scope="col">'+esc(tr('This period'))+'</th><th scope="col">'+esc(tr('Previous period'))+'</th></tr></thead><tbody>'+bars.map(b=>'<tr><th scope="row">'+esc(fmtDate(b.d))+'</th><td>'+esc(unit(b.m,'min'))+'</td><td>'+esc(unit(b.p,'min'))+'<small>'+esc(fmtDate(b.previousDate))+'</small></td></tr>').join('')+'</tbody></table></details>';
}
function dashboard(){let open=state.tasks.filter(t=>!t.done),due=open.filter(t=>t.date&&t.date<=today()),done=state.tasks.filter(t=>t.done).length,gpa=weightedGPA(state.courses),week=Array.from({length:7},(_,i)=>addDays(today(),i-6)),total=studyWindow(state,week).logged,percent=state.tasks.length?Math.round(done/state.tasks.length*100):0;
const previous=studyWindow(state,week.map(date=>addDays(date,-7))),previousLog=previous.logged;
const bars=studyWindow(state,week).perDay.map(({date,minutes},i)=>({d:date,m:minutes,p:previous.perDay[i].minutes,previousDate:previous.perDay[i].date})),max=Math.max(60,...bars.flatMap(b=>[b.m,b.p]));
return title(tr('Your study overview'),tr('A clear view of your time, coursework and progress.'),demoMode?'':demoLink())+
(state.sample&&!demoMode?'<div class="notice sample-notice">'+icon('info')+('<span>'+esc(tr("Sample workspace — explore with example data."))+'</span>')+button(tr('Start with my own data'),'clear-sample','button ghost small')+'</div>':'')+
('<div class="dashboard-top"><section class="focus-panel" aria-label="'+esc(tr("Study focus"))+'"><div class="focus-top"><span>')+icon('calendar')+(' '+esc(tr("Today’s focus"))+'</span><span class="focus-date">')+esc(new Intl.DateTimeFormat(locale(),{month:'long',day:'numeric'}).format(new Date()))+'</span></div><div class="focus-main"><strong class="focus-number">'+due.length+'</strong><div><h2>'+(due.length?tr(due.length===1?'{n} task needs your attention':'{n} tasks need your attention',{n:due.length}):open.length?tr('Make progress on your next task'):tr('You’re ready for a fresh start'))+'</h2><p>'+(due.length?tr('Due today or overdue. Start with your priorities.'):open.length?tr('Plan time around your upcoming deadlines.'):tr('Add coursework or plan your semester.'))+'</p></div></div><div class="focus-actions">'+iconButton(tr('Ask your assistant'),'go-assistant','spark','button focus-primary')+iconButton(tr('Study planner'),'go-calendar','calendar','button focus-secondary')+'</div></section>'+
'<section class="card activity-panel">'+sectionHead(tr('Study activity'),tr('Last 7 days'),button(tr('Log time'),'log-time','button ghost small'))+'<div class="activity-total"><strong>'+(language==='vi'?(total/60).toLocaleString(locale(),{minimumFractionDigits:1,maximumFractionDigits:1}):(total/60).toFixed(1))+(language==='vi'?' ':'')+('<small>'+esc(tr("h"))+'</small></strong><span>'+esc(tr("study time logged"))+'</span></div><div class="bar-chart">')+bars.map(b=>'<div class="bar-col" title="'+esc(fmtDate(b.d))+' — '+esc(unit(b.m,'min'))+' · '+esc(fmtDate(b.previousDate))+' — '+esc(unit(b.p,'min'))+'"><small class="bar-value">'+esc(b.m)+'</small><div class="bar-pair" aria-hidden="true"><div class="bar-track previous-track"><div class="bar-fill previous-fill" style="height:'+b.p/max*100+'%"></div></div><div class="bar-track"><div class="bar-fill" style="height:'+b.m/max*100+'%"></div></div></div><small>'+new Date(b.d+'T12:00:00').toLocaleDateString(locale(),{weekday:'short'})+'</small><span class="visually-hidden">'+esc(tr('{date}: {n} min; previous {previous} min',{date:fmtDate(b.d),n:b.m,previous:b.p}))+'</span></div>').join('')+('</div><div class="chart-legend comparison-legend"><span><i class="legend-dot"></i>'+esc(tr('This 7-day period'))+'</span><span><i class="legend-dot previous-dot"></i>'+esc(tr('Previous 7 days'))+'</span></div><p class="activity-comparison">'+esc(tr("{n} of 7 days logged · Previous 7 days: {minutes} min",{n:bars.filter(b=>b.m>0).length,minutes:previousLog}))+'</p><small>'+esc(tr('Completed task time and manual logs'))+'</small>'+activityValues(bars)+'</section></div>')+
'<div class="metrics dashboard-metrics">'+metric(tr('Active courses'),'▤',state.courses.length,tr('Manage your semester'))+metric(tr('Tasks to do'),'✓',open.length,tr('{n} due today or overdue',{n:due.length}),'orange')+metric(tr('Completion'),'◉',state.tasks.length?percent+'%':'—',tr(done===1?'{n} task completed':'{n} tasks completed',{n:done}),'green')+metric(tr('Weighted GPA'),'↗',gpa===null?'—':gpa.toFixed(2),tr('4.0 scale · graded courses'),'blue')+'</div>'+
'<div class="dashboard-insights">'+goalPanel(total)+aheadPanel()+'</div>'+learningPulse(adaptiveSnapshot)+
'<div class="dashboard-grid"><section class="card deadlines-card">'+sectionHead(tr('Upcoming deadlines'),tr('Your next priorities'),button(tr('View all →'),'go-tasks','button ghost small'))+'<div class="list">'+(open.length?tasksSorted(open).slice(0,4).map(t=>taskRow(t,false)).join(''):empty(tr('All caught up'),tr('Add a task to get started.')))+'</div></section>'+
'<section class="card dashboard-courses">'+sectionHead(tr('Your courses'),tr('Progress by course'),button(tr('Manage →'),'go-courses','button ghost small'))+'<div class="list">'+(state.courses.length?state.courses.map(c=>{const tt=state.tasks.filter(t=>t.courseId===c.id),dc=tt.filter(t=>t.done).length,p=tt.length?Math.round(dc/tt.length*100):0;return '<div class="course-summary"><div class="course-icon" style="--course-color:'+safeColor(c.color)+'">'+esc(c.code?.slice(0,2)||c.name.slice(0,1))+'</div><div class="task-main"><strong>'+esc(c.name)+'</strong><small>'+esc(c.code)+' · '+esc(c.credits)+(' '+esc(tr("credits"))+'</small><div class="progress-line"><div class="progress-track"><div class="progress-fill" style="width:')+p+'%;background:'+safeColor(c.color)+'"></div></div><small>'+(tt.length?p+'%':'—')+'</small></div></div></div>'}).join(''):empty(tr('No courses yet'),tr('Add your first course before managing your semester.')))+'</div></section></div>'
}
function tasks(){const filters=[['all',tr('All tasks')],['open',tr('To do')],['due',tr('Due / overdue')],['done',tr('Completed')]],matches=(t,k)=>k==='all'||k==='open'&&!t.done||k==='done'&&t.done||k==='due'&&!t.done&&t.date&&t.date<=today(),list=tasksSorted(state.tasks).filter(t=>matches(t,taskFilter)),completed=state.tasks.filter(t=>t.done).length,percent=state.tasks.length?Math.round(completed/state.tasks.length*100):0;return title(tr('Tasks & deadlines'),tr('Stay ahead of coursework, one task at a time.'),iconButton(tr('New task'),'new-task','plus','button primary'))+('<div class="task-layout"><aside class="card task-insight"><h2>'+esc(tr("Task status"))+'</h2><div class="task-completion"><strong>')+percent+'%</strong><small>'+esc(tr('{done} of {total} completed',{done:completed,total:state.tasks.length}))+'</small><div class="progress-track"><div class="progress-fill" style="width:'+percent+('%"></div></div></div><div class="task-filters" role="group" aria-label="'+esc(tr("Filter tasks"))+'">')+filters.map(([k,l])=>'<button class="chip '+(taskFilter===k?'active':'')+'" data-action="task-filter" data-id="'+k+'" aria-pressed="'+(taskFilter===k)+'">'+l+'<span class="filter-count">'+state.tasks.filter(t=>matches(t,k)).length+'</span></button>').join('')+'</div></aside><section class="card task-board"><div class="task-toolbar"><h2>'+filters.find(([k])=>k===taskFilter)[1]+'</h2><span class="result-count" aria-live="polite">'+esc(tr(list.length===1?'{n} task':'{n} tasks',{n:list.length}))+('</span></div><div class="task-table-head" aria-hidden="true"><span>'+esc(tr("Task / course"))+'</span><span>'+esc(tr("Priority"))+'</span><span>'+esc(tr("Actions"))+'</span></div><div class="list task-list">')+(list.length?list.map(t=>taskRow(t)).join(''):empty(tr('No matching tasks'),tr('Create a task or try another filter.')))+'</div></section></div>'}
function calendar(){const d=new Date(today()+'T12:00:00');const start=addDays(today(),-((d.getDay()+6)%7)+weekOffset*7),week=Array.from({length:7},(_,i)=>addDays(start,i));return title(tr('Study planner'),tr('Build a realistic schedule around your deadlines.'),iconButton(tr('Generate plan'),'new-plan','plus','button primary'))+'<div class="planner-layout">'+plannerContext(week)+adaptivePlanner()+examPlanPanel()+'<section class="card calendar-sheet"><div class="calendar-toolbar"><div><h2>'+esc(fmtDate(start))+' — '+esc(fmtDate(week[6]))+('</h2><small>'+esc(tr("Weekly calendar"))+'</small></div><div class="actions">')+iconButton(tr('Previous week'),'prev-week','chevron-left','button small calendar-direction')+button(tr('Today'),'this-week','button small')+iconButton(tr('Next week'),'next-week','chevron-right','button small calendar-direction')+'</div></div><div class="scroll-table"><div class="calendar-week">'+week.map(date=>'<div class="day-cell '+(date===today()?'today':'')+'"><div class="day-heading"><div class="day-name">'+new Date(date+'T12:00:00').toLocaleDateString(locale(),{weekday:'short'})+'</div><div class="day-number" aria-label="'+esc(fmtDate(date))+'">'+date.slice(-2)+'</div>'+(date===today()?('<span class="day-today">'+esc(tr("Today"))+'</span>'):'')+'</div><div class="day-items">'+tasksSorted(state.tasks.filter(t=>t.date===date)).map(t=>'<button class="calendar-task '+(t.done?'done':'')+'" data-action="edit-task" data-id="'+esc(t.id)+'" style="width:100%;text-align:left;color:var(--ink)">'+esc(t.title)+'</button>').join('')+'<button class="day-add" data-action="new-task" data-date="'+date+'" aria-label="'+esc(tr('Add task on {date}',{date:fmtDate(date)}))+'">'+icon('plus')+'</button></div></div>').join('')+'</div></div></section><section class="card planner-generator"><div class="planner-symbol">'+icon('calendar')+'</div>'+sectionHead(tr('Study plan generator'),tr('Choose a topic, exam date and the minutes you can study per day.'))+button(tr('Create a daily plan'),'new-plan','button primary')+('<p class="muted" style="margin-top:12px">'+esc(tr("The local planner suggests a sequence of review, practice, active recall and final recap. You approve tasks before they are added."))+'</p></section></div>')}
function courses(){const gpa=weightedGPA(state.courses);return title(tr('Courses & grades'),tr('Keep your subjects, credits and academic progress organized.'),iconButton(tr('Add course'),'new-course','plus','button primary'))+'<div class="metrics">'+metric(tr('Courses'),'▤',state.courses.length,tr('Active subjects'))+metric(tr('Credits'),'◇',state.courses.reduce((n,c)=>n+Number(c.credits),0),tr('All courses'),'blue')+metric(tr('Graded courses'),'✓',state.courses.filter(c=>c.grade!=null).length,tr('With 4.0 grades'),'green')+metric(tr('Weighted GPA'),'↗',gpa===null?'—':gpa.toFixed(2),tr('Grade × credits'),'orange')+'</div><section class="card course-ledger">'+sectionHead(tr('Your subjects'),tr('{n} enrolled courses',{n:state.courses.length}))+'<div class="course-grid">'+(state.courses.length?state.courses.map(courseCard).join(''):empty(tr('No courses'),tr('Add a course to get started.')))+'</div></section>'}
function sourceLinks(items,label,targets=new Map()){
 if(!Array.isArray(items)||!items.length)return '';
 return '<div class="source-list"><small>'+esc(label)+' · '+items.length+'</small>'+items.map(s=>{
  const known=Object.values(REFERENCES).find(r=>r.url===s.url),target=typeof s.key==='string'?targets.get(s.key.toUpperCase()):null;
  const label=(s.key?'['+s.key+'] ':'')+s.title+(s.kind==='workspace'?' · §'+s.section:'');
  const type=s.kind==='workspace'?tr('Saved material excerpt'):s.kind==='knowledge'?tr('Academic reference note'):'';
  return '<div class="source-entry"'+(target?' id="'+esc(target)+'" tabindex="-1"':'')+'>'+(known?'<a class="source-item" href="'+esc(known.url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'<small>'+esc(known.name)+' ↗</small></a>':'<span class="source-item">'+esc(label)+(type?'<small>'+esc(type)+'</small>':'')+'</span>')+'</div>';
 }).join('')+'</div>';
}
function knowledgeLibrary(){
 const q=knowledgeQuery.trim(),hits=q?searchKnowledge(q,{limit:8}).map(r=>KNOWLEDGE.find(k=>k.id===r.id)):KNOWLEDGE.filter(k=>knowledgeCategory==='all'||k.category===knowledgeCategory);
 return '<section class="card knowledge-card">'+sectionHead(tr('Academic knowledge base'),tr('{n} original study notes · {subjects} subjects · Available without AI · keyword search',{n:KNOWLEDGE.length,subjects:CATEGORIES.length}))+
 ('<div class="knowledge-controls"><input id="knowledge-search" class="search" placeholder="'+esc(tr("Search: blockchain, ERD, p-value…"))+'" value="')+esc(knowledgeQuery)+('" aria-label="'+esc(tr("Search academic knowledge"))+'"><select id="knowledge-category" aria-label="'+esc(tr("Filter knowledge subject"))+'"><option value="all">'+esc(tr("All subjects"))+'</option>')+CATEGORIES.map(c=>'<option value="'+esc(c.name)+'" '+(knowledgeCategory===c.name?'selected':'')+'>'+esc(c.name)+' ('+c.count+')</option>').join('')+'</select></div>'+
 '<div id="knowledge-results">'+knowledgeResults(hits,q)+'</div></section>';
}
function knowledgeResults(hits,q){
 const filtered=hits.filter(k=>knowledgeCategory==='all'||k.category===knowledgeCategory),visible=filtered.slice(0,knowledgePage*24);
 return '<small class="muted">'+filtered.length+' '+tr(q?'matching notes':'notes')+'</small><div class="knowledge-grid">'+(filtered.length?visible.map(k=>'<article class="knowledge-note"><small class="muted">'+esc(k.category)+'</small><h3>'+esc(k.title)+'</h3><p>'+esc(k.text)+'</p><a href="'+esc(REFERENCES[k.reference].url)+'" target="_blank" rel="noopener noreferrer">'+esc(REFERENCES[k.reference].name)+' ↗</a><div class="actions">'+button(tr('Ask AI about this'),'ask-knowledge','button small','data-id="'+esc(k.id)+'"')+'</div></article>').join(''):empty(tr('No matching topics'),tr('Try another keyword or subject.')))+'</div>'+(visible.length<filtered.length?'<div class="actions" style="margin-top:14px">'+button(tr('Show more (')+visible.length+' / '+filtered.length+')','knowledge-more','button')+'</div>':'');
}
function updateKnowledgeResults(){
 const el=$('#knowledge-results');if(!el)return;
 const q=knowledgeQuery.trim(),hits=q?searchKnowledge(q,{limit:8}).map(r=>KNOWLEDGE.find(k=>k.id===r.id)):KNOWLEDGE;
 el.innerHTML=knowledgeResults(hits,q);
}
function library(){const docs=state.docs.filter(d=>[d.title,d.text].some(v=>v.toLowerCase().includes(docSearch.toLowerCase())));return title(tr('Study materials'),tr('Keep notes and searchable learning sources together.'),iconButton(tr('Add material'),'new-doc','plus','button primary'))+'<nav class="library-jumps" aria-label="'+esc(tr('Material sections'))+'">'+button(tr('Saved materials'),'library-saved','button small')+button(tr('Private PDF / DOCX'),'library-private','button small')+button(tr('Academic knowledge base'),'library-knowledge','button small')+'</nav><div class="split library-layout"><section class="card personal-library">'+sectionHead(tr('Your library'),tr('{n} saved materials',{n:state.docs.length}))+('<input id="doc-search" class="search" placeholder="'+esc(tr("Search titles and notes…"))+'" value="')+esc(docSearch)+('" aria-label="'+esc(tr("Search materials"))+'"><div class="spacer"></div><div class="list">')+(docs.length?docs.map(d=>'<div class="document-row"><div class="doc-mark">'+icon('file')+'</div><div><strong>'+esc(d.title)+'</strong><small style="display:block">'+esc(courseName(d.courseId))+' · '+d.text.length.toLocaleString(locale())+(' '+esc(tr("characters"))+'</small></div><button class="mini" data-action="open-doc" data-id="')+esc(d.id)+('" title="'+esc(tr("Open material"))+'" aria-label="'+esc(tr("Open material"))+'">')+icon('arrow')+'</button><button class="mini" data-action="delete-doc" data-id="'+esc(d.id)+('" title="'+esc(tr("Delete material"))+'" aria-label="'+esc(tr("Delete material"))+'">')+icon('trash')+'</button></div>').join(''):empty(tr('No matching materials'),tr('Add a note or import a text document.')))+'</div></section><section class="card import-panel">'+sectionHead(tr('From notes to knowledge'),tr('Import UTF-8 notes, source code or tabular text. Use the separate private preview for PDF/DOCX.'))+'<label class="file-label">'+icon('upload')+('<span>'+esc(tr("Import notes or source code"))+'</span><input id="doc-upload" type="file" class="visually-hidden" aria-label="'+esc(tr("Import notes or source code"))+'" accept=".txt,.md,.markdown,.csv,.json,.py,.js,.ts,.html,.css,.sql,.java,.cpp,.c,.php,.sol,text/plain,text/markdown"><small>'+esc(tr("Max 100 KB · text only; no secrets"))+'</small></label><div class="spacer"></div>')+button(tr('Paste notes manually'),'new-doc','button primary')+('<div class="spacer"></div><div class="notice">'+esc(tr("Your materials stay on this device. When you send a message in AI mode, bounded workspace context and relevant excerpts are sent to Cloudflare. Choose Local tools in Settings to keep chat offline."))+'</div></section></div><div class="spacer"></div>')+privateDocumentPanel()+ '<div class="spacer"></div>'+knowledgeLibrary()}
function flashcardMarkup(f){return '<button type="button" class="flashcard '+(flipped?'is-flipped ':'')+(flashMotion?'is-animating':'')+'" data-action="flip" aria-pressed="'+flipped+'" aria-label="'+esc((flipped?tr('Answer: ')+f.answer+tr('. Show question'):tr('Question: ')+f.question+tr('. Reveal answer')))+'"><span class="flashcard-inner"><span class="flash-face flash-front" aria-hidden="'+flipped+('"><span class="flash-label">'+esc(tr("Question"))+'</span><span class="flash-text">')+esc(f.question)+('</span><span class="flash-hint">'+esc(tr("Click to reveal answer"))+'</span></span><span class="flash-face flash-back" aria-hidden="')+!flipped+('"><span class="flash-label">'+esc(tr("Answer"))+'</span><span class="flash-text">')+esc(f.answer)+('</span><span class="flash-hint">'+esc(tr("Click to return to question"))+'</span></span></span></button>')}
function review(){const q=state.quiz[quizIndex],f=state.flashcards[flashIndex],n=Object.keys(quizAnswers).length,correct=Object.entries(quizAnswers).filter(([i,v])=>state.quiz[Number(i)]?.answer===v).length;return title(tr('Practice & review'),tr('Turn your learning materials into active recall exercises.'),iconButton(tr('Generate practice'),'new-practice','plus','button primary'))+reviewPanel()+'<div class="split practice-layout"><section class="card quiz-panel">'+sectionHead(tr('Practice quiz'),tr('Check what you remember'))+(q?('<div class="quiz-meta"><span class="count-badge">'+esc(tr("Question"))+' ')+(quizIndex+1)+' / '+state.quiz.length+'</span><small>'+esc(tr('{correct} correct of {answered} answered',{correct,answered:n}))+'</small></div><div class="progress-track quiz-completion" role="progressbar" aria-label="'+esc(tr('Quiz questions answered'))+'" aria-valuemin="0" aria-valuemax="'+state.quiz.length+'" aria-valuenow="'+n+'"><div class="progress-fill" style="width:'+Math.round(n/state.quiz.length*100)+'%"></div></div><div class="quiz-question">'+esc(q.question)+'</div>'+q.options.map((o,i)=>'<button class="quiz-option '+(quizAnswers[quizIndex]?(o===q.answer?'correct':quizAnswers[quizIndex]===o?'incorrect':''):'')+'" data-action="quiz-answer" data-value="'+esc(o)+'" '+(quizAnswers[quizIndex]?'disabled':'')+'><span class="option-letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(o)+'</span>'+(quizAnswers[quizIndex]&&o===q.answer?'<span class="option-result">'+esc(tr('Correct answer'))+'</span>':quizAnswers[quizIndex]===o?'<span class="option-result">'+esc(tr('Your answer'))+'</span>':'')+'</button>').join('')+(quizAnswers[quizIndex]?'<div class="notice quiz-feedback" role="status" tabindex="-1">'+(quizAnswers[quizIndex]===q.answer?tr('Correct!'):tr('Answer: ')+esc(q.answer))+('<br><small>'+esc(tr("Source:"))+' ')+esc(q.source||tr('Study material'))+'</small></div>':'')+'<div class="actions" style="justify-content:space-between;margin-top:15px">'+button(tr('‹ Previous'),'quiz-prev','button small',quizIndex===0?'disabled':'')+button(tr('Next →'),'quiz-next','button small',quizIndex===state.quiz.length-1?'disabled':'')+'</div>':empty(tr('No quiz generated'),tr('Select a study material to generate practice questions.')))+'</section><section class="card flash-panel">'+sectionHead(tr('Flashcards'),tr('Flip to reveal the answer'))+(f?('<div class="quiz-meta"><span class="count-badge">'+esc(tr("Card"))+' ')+(flashIndex+1)+' / '+state.flashcards.length+('</span><small>'+esc(tr("Click to flip"))+'</small></div>')+flashcardMarkup(f)+'<p class="flash-source">'+esc(tr('Source:'))+' '+esc(f.source||tr('Study material'))+'</p>'+(flipped?'<div class="actions" style="margin-top:12px">'+button(tr('Review again'),'flash-again','button small')+button(tr('I knew it'),'flash-known','button primary small')+'</div>':'')+'<div class="actions" style="justify-content:space-between;margin-top:15px">'+button(tr('‹ Previous'),'flash-prev','button small',flashIndex===0?'disabled':'')+button(tr('Next →'),'flash-next','button small',flashIndex===state.flashcards.length-1?'disabled':'')+'</div>':empty(tr('No flashcards generated'),tr('Generate a practice set from your saved documents.')))+('</section></div><div class="spacer"></div>'+reviewQueuePanel()+topicEvidencePanel(topicSnapshot)+'<div class="spacer"></div><div class="notice">'+esc(tr("Local practice uses automatically extracted fill-in-the-blank questions from the source. AI mode can additionally generate contextual multiple-choice practice and flashcards. Verify AI-generated answers against your material."))+'</div>')+'<div class="spacer"></div><section class="card history-panel">'+sectionHead(tr('Review history'),tr('Saved on this device · available to the assistant'))+((state.practiceHistory||[]).length?'<div class="list">'+state.practiceHistory.slice(-8).reverse().map(a=>'<div class="task-row"><span class="tag '+(a.correct?'low':'high')+'">'+tr(a.kind==='quiz'?(a.correct?'Correct!':'Incorrect'):(a.correct?'Known':'Review again'))+'</span><div class="task-main"><strong>'+esc(a.question)+'</strong><small>'+esc(a.source||tr('General'))+' · '+esc(tr(a.kind))+' · '+esc(a.date.slice(0,10))+'</small></div></div>').join('')+'</div>':empty(tr('No review history yet'),tr('Answer a quiz question or rate a flashcard to build your study history.')))+'</section>'}
const chatStarters=Object.freeze([
 ['tasks','What is due today?','Which tasks are due today?'],
 ['courses','Check my GPA','What is my GPA?'],
 ...(demoMode?[['library','Explain binary search','Explain binary search'],['tasks','Try a task proposal','Create a task called Demo revision tomorrow for 30 minutes priority high']]:[])
]);
function practiceApprovalPreview(a){
 const rows=a.name==='create_practice'?a.questions:a.name==='create_flashcards'?a.cards:null;
 if(!Array.isArray(rows)||!rows.length)return '';
 return '<details class="practice-approval"><summary>'+esc(tr('Inspect {n} proposed practice items',{n:rows.length}))+'</summary><p class="muted">'+esc(tr('Check answers and source labels before replacing your current set. Source labels do not prove factual correctness.'))+'</p><ol>'+rows.map(row=>'<li><strong>'+esc(row.question)+'</strong>'+(Array.isArray(row.options)?'<ul>'+row.options.map(o=>'<li>'+esc(o)+(o===row.answer?' <span class="tag low">'+esc(tr('Proposed correct answer'))+'</span>':'')+'</li>').join('')+'</ul>':'<p><span class="muted">'+esc(tr('Proposed answer'))+': </span>'+esc(row.answer)+'</p>')+'<small>'+esc(tr('Source label'))+': '+esc(!row.source||row.source==='AI-generated (verify)'?tr('AI-generated (verify)'):row.source)+'</small></li>').join('')+'</ol></details>';
}
function approvalCard(a){
 const status=a.applied?'applied':a.failed?'failed':a.dismissed?'dismissed':'pending';
 const done=status!=='pending';
 return `<section class="action-card" data-status="${status}" data-proposal="${esc(a.id)}" tabindex="-1">
  <div class="approval-head"><strong>${esc(actionLabel(a))}</strong><span class="approval-state">${esc(tr(a.applied?'Applied':a.failed?'Not applied':a.dismissed?'Dismissed':'Awaiting approval'))}</span></div>
  <p class="action-preview">${esc(actionDetail(a))}</p>
  ${a.name==='edit_material'&&Object.hasOwn(a,'title')&&!Object.hasOwn(a,'text')&&!Object.hasOwn(a,'courseId')?'<p class="notice">'+esc(tr('Title only · original material text and course are unchanged.'))+'</p>':''}
  ${practiceApprovalPreview(a)}
  ${a.failed?'<p class="notice warning">'+esc(a.failed)+'</p>':''}
  ${done?'':'<small class="approval-note">'+esc(tr('No change until you approve.'))+'</small>'}
  <div class="quick-row">${button(a.applied?tr('✓ Applied'):tr('Approve & apply'),'apply-action','button primary small','data-id="'+esc(a.id)+'" '+(done?'disabled':''))}
  ${button(a.failed?tr('Not applied'):a.dismissed?tr('Dismissed'):tr('Dismiss'),'dismiss-action','button small','data-id="'+esc(a.id)+'" '+(done?'disabled':''))}</div>
 </section>`;
}
function chatMessage(m,index){
 const user=m.role==='user';
 const evidence=m.mode==='ai'?tr('Cloudflare Workers AI response'):m.inference?tr('Cloudflare responded · verified system result'):m.mode==='workspace'?tr('[Workspace data · verified logic]'):m.mode==='knowledge'?tr('[Knowledge base · no model response]'):'';
 const retrieval=m.retrieval?.strategy==='hybrid'?(m.retrieval.dimensions===1024&&m.retrieval.model==='@cf/baai/bge-m3'?tr('✦ Semantic retrieval · BGE-M3 · 1,024 dimensions'):tr('Semantic retrieval')):m.retrieval?.strategy==='lexical-fallback'?tr('Keyword retrieval · embedding unavailable'):'';
 const targets=citationTargets(m.sources,index);
 const markdown=!user&&!m.error&&m.mode==='ai';
 const body=markdown?renderAssistantMarkdown(m.text,{targets,copyLabel:tr('Copy code'),codeLabel:tr('Code')}):esc(m.ui?tr(m.text):m.text);
 return `<div class="chat-message ${user?'user':'assistant'}${m.error?' chat-error':''}">
  ${user?'':'<div class="agent-avatar">'+icon('spark')+'</div>'}
  <div class="bubble"><div class="message-author" id="message-${index}-author" tabindex="-1">${esc(user?tr('You'):'UniAgent')}${m.error?' · '+esc(tr(m.quota?'Quota or request limit':'Connection error')):''}</div><div class="message-text${markdown?' markdown-answer':''}">${body}</div>
   ${!user&&!m.ui&&!m.error?'<div class="message-tools">'+button(tr('Copy response'),'copy-response','button ghost small','data-id="'+index+'"')+'</div>':''}
   ${m.partialFailure?'<div class="notice warning response-warning">'+esc(tr('Some requests failed. Only the proposals shown are available for approval.'))+'</div>':''}
   ${evidence?'<div class="message-evidence">'+esc(evidence)+'</div>':''}
   ${retrieval?'<div class="retrieval-tag">'+esc(retrieval)+'</div>':''}
   ${sourceLinks(m.sources,tr('Returned sources / notes'),targets)}${sourceLinks(m.references,tr('Further reading · retrieved, not cited'))}
   ${m.error&&m.failedPrompt?'<div class="error-recovery">'+(Number.isFinite(m.retryAfter)&&m.retryAfter>0?'<small>'+esc(tr('Server requested a wait of {n} seconds before retrying.',{n:m.retryAfter}))+' '+esc(tr('Suggested retry after {time}; availability is not guaranteed.',{time:new Intl.DateTimeFormat(locale(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(m.retryAt))}))+'</small>':'')+button(tr('Restore question'),'restore-question','button small','data-id="'+index+'" '+(busy?'disabled':''))+'</div>':''}
  </div>
 </div>${m.actions?.length?'<div class="proposal-summary">'+esc(tr('{n} proposals · {pending} awaiting approval',{n:m.actions.length,pending:m.actions.filter(a=>!a.applied&&!a.dismissed).length}))+'</div>':''}${(m.actions||[]).map(approvalCard).join('')}`;
}
function aiStatus(){
 if(sessionAI.mode==='local')return {label:'Local mode',detail:'Local tools · no language model',active:false};
 if(aiConnection==='partial')return {label:'Partial response',detail:'Some AI operations failed · review available results',active:false};
 if(aiConnection==='error')return {label:'AI unavailable',detail:'Last AI request failed · no local fallback',active:false};
 if(aiConnection==='confirmed')return {label:'AI connected',detail:'Cloudflare Workers AI · last request succeeded',active:true};
 if(sessionAI.mode==='public')return publicAvailable===null?{label:'Checking AI',detail:'Checking public AI availability',active:false}:publicAvailable?{label:'Public AI',detail:'Cloudflare Workers AI · limited server quota',active:false}:{label:'AI unavailable',detail:'Public AI unavailable · no local fallback',active:false};
 return {label:'AI configured',detail:'Cloudflare Workers AI · configured for this session',active:false};
}
function renderConnectionBadge(){$('.status-indicator').dataset.aiStatus=sessionAI.mode==='local'?'local':aiStatus().active?'connected':(['error','partial'].includes(aiConnection)||sessionAI.mode==='public'&&publicAvailable===false)?'error':'unverified';$('#mode-label').textContent=demoMode?tr('Demo workspace'):tr(sessionAI.mode==='local'?'Local workspace':aiStatus().label);$('#mode-sub').textContent=demoMode?tr(aiStatus().label):sessionAI.mode==='local'?tr('Saved on this device'):'Cloudflare Workers AI';}
function assistant(){
 const isAI=sessionAI.mode!=='local';
 const intro=chat.length===1,status=aiStatus(),pending=chat.reduce((n,m)=>n+(m.actions||[]).filter(a=>!a.applied&&!a.dismissed&&!a.failed).length,0),latest=chat.findLastIndex(m=>m.role==='assistant'&&!m.ui);
 return title(tr('AI Assistant'),tr('Your study companion, with explicit approval for workspace actions.'),button(tr('AI settings'),'go-settings','button'))+
 `<div class="main-grid assistant-grid"><section class="card chat-card">
  <div class="chat-header"><div class="agent-name"><div class="agent-avatar">${icon('folio')}</div><div><strong>UniAgent</strong><small>${esc(tr(status.detail))}</small></div></div><span class="pill connection-pill ${status.active?'active':''}" data-status="${esc(aiConnection)}" role="status">${esc(tr(status.label))}</span></div>
  ${!intro?'<div class="conversation-tools" role="group" aria-label="'+esc(tr('Conversation navigation'))+'">'+(latest>=0?button(tr('Latest reply'),'latest-reply','button ghost small','data-id="'+latest+'"'):'')+button(tr('Latest message'),'chat-end','button ghost small')+(pending?button(tr('{n} pending approvals',{n:pending}),'pending-approval','button small'):'')+'</div>':''}
  <div class="chat-messages" id="messages" role="log" aria-label="${esc(tr('Conversation'))}" aria-busy="${busy}">
   ${intro?'<div class="chat-intro"><h2>'+esc(tr('What are you studying?'))+'</h2></div>':''}
   ${chat.map(chatMessage).join('')}
   ${intro?'<div class="chat-starters">'+chatStarters.map(([glyph,label,prompt],index)=>iconButton(tr(label),'chat-starter',glyph,'button starter-button','data-id="'+index+'"')).join('')+'</div>':''}
   ${busy?'<div class="thinking" role="status"><span class="thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span>'+esc(tr(isAI?'Waiting for AI response…':'UniAgent is thinking…'))+'</div>':''}
  </div>
  <form class="chat-form" id="chat-form">
   <div class="chat-input"><textarea name="prompt" id="prompt" aria-label="${esc(tr('Message UniAgent'))}" placeholder="${esc(tr('Ask about your notes or plan your exam…'))}" maxlength="3000" rows="2" required>${esc(chatDraft)}</textarea>
    <div class="composer-controls"><small id="prompt-count">${chatDraft.length} / 3000</small><button class="button primary chat-send" type="submit" aria-busy="${busy}" ${busy||!chatDraft.trim()?'disabled':''}>${esc(tr(busy?'Sending…':'Send ↑'))}</button></div></div>
   <div class="composer-meta"><small>${esc(isAI?tr('Sending a message shares bounded workspace facts and relevant excerpts with Cloudflare. Hybrid retrieval supports answers; you approve changes.'):tr('Local mode searches notes and offers deterministic planning tools.'))}</small><small class="composer-key">${esc(tr('Ctrl / ⌘ + Enter to send'))}</small></div>
  </form>`+'</section><div class="stack"><section class="card assistant-shortcuts">'+sectionHead(tr('Quick actions'),tr('Start with a concrete task'))+'<div class="assistant-actions">'+iconButton(tr('Create a study plan'),'new-plan','calendar')+iconButton(tr('Add an academic task'),'new-task','tasks')+iconButton(tr('Generate practice from notes'),'new-practice','review')+iconButton(tr('Search my materials'),'ask-notes','library')+'</div></section><section class="card assistant-context">'+sectionHead(tr('Workspace context'),tr('Available to your assistant'))+'<dl class="context-list"><div><dt>'+icon('courses')+(esc(tr("Courses"))+'</dt><dd>')+state.courses.length+'</dd></div><div><dt>'+icon('tasks')+(esc(tr("Pending tasks"))+'</dt><dd>')+state.tasks.filter(t=>!t.done).length+'</dd></div><div><dt>'+icon('file')+(esc(tr("Materials"))+'</dt><dd>')+state.docs.length+'</dd></div><div><dt>'+icon('library')+(esc(tr("Reference notes"))+'</dt><dd>')+KNOWLEDGE.length+'</dd></div></dl><p class="context-note">'+icon('spark')+(esc(tr("Semantic search in configured AI mode"))+'</p><div class="spacer"></div><div class="notice">'+esc(tr("Agent suggestions are validated and require your approval. Read-only answers use workspace facts. All changes, including removal, require individual approval."))+'</div></section></div></div>')}
function settings(){return title(tr('Settings & data'),tr('Manage AI connectivity and keep control of your workspace.'))+'<div class="settings-layout"><section class="card connection-panel">'+sectionHead(tr('AI connection'),'Cloudflare Workers AI')+('<form id="ai-form"><div class="field"><label for="mode">'+esc(tr("Connection mode"))+'</label><select id="mode" name="mode"><option value="public" '+(sessionAI.mode==='public'?'selected':'')+(location.protocol==='file:'?' disabled':'')+'>'+esc(tr('Public AI (limited, no access code)'))+'</option><option value="local" ')+(sessionAI.mode==='local'?'selected':'')+('>'+esc(tr("Local tools (no API)"))+'</option><option value="byok" ')+(sessionAI.mode==='byok'?'selected':'')+(demoMode?' disabled':'')+('>'+esc(tr("Use my Workers AI token"))+'</option><option value="managed" ')+(sessionAI.mode==='managed'?'selected':'')+' '+(managedAvailable&&!demoMode?'':'disabled')+('>'+esc(tr("Managed workspace AI")))+(managedAvailable?'':tr(' (not configured)'))+('</option></select></div><div id="ai-fields"></div><button type="submit" class="button primary">'+esc(tr("Save session settings"))+'</button></form><div class="spacer"></div><div class="notice">'+esc(tr("AI credentials are held in memory for the current page session, never saved in browser storage. Requests go through this app to Cloudflare. API use may consume your provider quota."))+'</div><div class="spacer"></div><a href="https://developers.cloudflare.com/workers-ai/get-started/rest-api/" target="_blank" rel="noopener noreferrer">'+esc(tr("How to obtain a Workers AI token ↗"))+'</a></section><section class="card data-panel">')+sectionHead(tr('Your data'),tr('Local-first workspace'))+('<p class="muted">'+esc(demoMode?tr("Demo data exists only for this tab session."):tr("Courses, tasks, notes and practice sets are stored in this browser. There is no account sync or shared database in this version."))+'</p><div class="spacer"></div><div class="actions">')+button(tr('Export JSON backup'),'export','button primary')+(demoMode?'':'<label class="button file-trigger">'+icon('upload')+esc(tr("Import backup"))+'<input id="import-backup" type="file" accept=".json,application/json" class="visually-hidden" aria-label="'+esc(tr("Import backup"))+'"></label>')+('</div></section><section class="card appearance-panel"><h2>'+esc(tr("Appearance"))+'</h2><div class="actions theme-options" role="group" aria-label="'+esc(tr("Appearance"))+'">')+iconButton(tr('Light mode'),'light-theme','sun','button theme-option','aria-pressed="'+(state.theme==='light')+'"')+iconButton(tr('Dark mode'),'dark-theme','moon','button theme-option','aria-pressed="'+(state.theme==='dark')+'"')+('</div><div class="language-setting"><label for="settings-language">'+esc(tr('Interface language'))+'</label><select id="settings-language" class="language-switch" aria-label="'+esc(tr('Language'))+'"><option value="en" lang="en">English</option><option value="vi" lang="vi">Tiếng Việt</option></select><small>'+esc(tr('Language preference is saved on this device.'))+'</small></div></section><section class="card danger-zone"><h2>'+esc(tr("Replace workspace data"))+'</h2><div class="actions">')+button(tr('Load sample workspace'),'load-sample','button')+button(tr('Clear workspace'),'clear-data','button danger')+('</div><div class="spacer"></div><div class="notice warning">'+esc(tr("Replacing or clearing data affects only this browser. Export your backup first."))+'</div></section></div>')}
const views={dashboard,tasks,calendar,courses,library,review,assistant,settings};
// Localize only source-owned shell labels, never content entered by users.
function renderLanguage(){
 document.documentElement.lang=language;
 document.title=location.protocol==='file:'?'UniAgent AI — Folio offline preview':tr('UniAgent AI — Your academic workspace');
 $$('[data-i18n]').forEach(el=>{el.textContent=tr(el.dataset.i18n)});
 $$('[data-i18n-label]').forEach(el=>el.setAttribute('aria-label',tr(el.dataset.i18nLabel)));
 if($('#sidebar').classList.contains('open'))$('#sidebar').setAttribute('aria-label',tr('Workspace'));
 $('#menu').setAttribute('aria-label',tr($('#sidebar').classList.contains('open')?'Close navigation menu':'Open navigation menu'));
 $$('.language-switch').forEach(el=>{el.value=language});
}
function changeLanguage(value,source){
 let next=value==='vi'?'vi':'en';
 if(!demoMode)try{next=writeLanguage(localStorage,next)}catch{}
 if(next===language)return;
 // Preserve the current route, form draft and unsaved session configuration.
 const config=$('#ai-form')?Object.fromEntries(new FormData($('#ai-form'))):null;
 language=next;render();
 if(config&&$('#ai-form')){
  $('#mode').value=config.mode;renderAIFields();
  for(const [name,value] of Object.entries(config)){const field=$('#ai-form').elements.namedItem(name);if(field&&name!=='mode')field.value=value}
 }
 if(source==='settings-language')$('#settings-language')?.focus({preventScroll:true});
}
function render(){
 const previousLog=$('#messages'), previousTop=previousLog?.scrollTop||0;
 const stickToEnd=!previousLog||followChat||previousLog.scrollHeight-previousLog.clientHeight-previousTop<56;
 const focusedPrompt=document.activeElement?.id==='prompt'?document.activeElement:null;
 const caret=focusedPrompt?[focusedPrompt.selectionStart,focusedPrompt.selectionEnd]:null;
 document.body.classList.toggle('theme-dark',state.theme==='dark');$('#theme').innerHTML=icon(state.theme==='dark'?'sun':'moon');$('#theme').setAttribute('aria-pressed',String(state.theme==='dark'));$('#theme').setAttribute('aria-label',state.theme==='dark'?tr('Switch to light mode'):tr('Switch to dark mode'));document.querySelector('meta[name=theme-color]').content=state.theme==='dark'?'#171d18':'#f5f3ed';$('#crumb').textContent=tr(titles[view]);$$('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});$('#nav-count').textContent=state.tasks.filter(t=>!t.done).length;renderConnectionBadge();$('#today').textContent=new Intl.DateTimeFormat(locale(),{weekday:'short',month:'short',day:'numeric'}).format(new Date());app.dataset.page=view;adaptiveSnapshot=['dashboard','calendar','review'].includes(view)?adaptiveData():null;examSnapshot=['dashboard','calendar','review'].includes(view)?examData():null;topicSnapshot=view==='review'?topicData():null;app.innerHTML=workspaceBanner()+views[view]();if(view==='library')renderPrivateDocument();flashMotion=false;if(view==='assistant'){const messages=$('#messages');messages.scrollTop=stickToEnd?messages.scrollHeight:previousTop;if(caret){$('#prompt').focus({preventScroll:true});$('#prompt').setSelectionRange(...caret)}}followChat=false;if(view==='settings')renderAIFields();renderLanguage()}
function field(label,name,type='text',value='',extra=''){return '<div class="field"><label for="f-'+name+'">'+esc(label)+'</label><input id="f-'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></div>'}
function selectField(label,name,opts){return '<div class="field"><label for="f-'+name+'">'+esc(label)+'</label><select id="f-'+name+'" name="'+name+'">'+opts+'</select></div>'}
function textareaField(label,name,value='',extra=''){return '<div class="field"><label for="f-'+name+'">'+esc(label)+'</label><textarea id="f-'+name+'" name="'+name+'" '+extra+'>'+esc(value)+'</textarea></div>'}
function modalOpen(heading,html,handle,submit=tr('Save')){modalHandler=handle;$('#modal-content').innerHTML='<div class="modal-head"><h2 id="modal-title">'+esc(heading)+('</h2><button type="button" class="icon-btn" data-action="close-modal" aria-label="'+esc(tr("Close"))+'">')+icon('close')+'</button></div><form id="modal-form">'+html+'<div class="modal-footer">'+button(tr('Cancel'),'close-modal','button','type="button"')+'<button type="submit" class="button primary">'+esc(submit)+'</button></div></form>';if(!modal.open)modal.showModal()}
function closeModal(){if(modal.open)modal.close();modalHandler=null}
function confirmModal(heading,message,action,label=tr('Confirm')){modalOpen(heading,'<p>'+esc(message)+'</p>',()=>action(),label)}
function taskModal(id,date=''){const t=state.tasks.find(t=>t.id===id);modalOpen(t?tr('Edit task'):tr('New task'),field(tr('Task name'),'title','text',t?.title||'',('required maxlength="140" placeholder="'+esc(tr("Review lecture notes"))+'"'))+selectField(tr('Course'),'courseId',courseOptions(t?.courseId))+ '<div class="form-grid">'+field(tr('Due date'),'date','date',t?.date||date)+field(tr('Study minutes'),'minutes','number',t?.minutes||30,'min="0" max="480"')+'</div>'+selectField(tr('Priority'),'priority',['low','medium','high'].map(p=>'<option value="'+p+'" '+(p===(t?.priority||'medium')?'selected':'')+'>'+esc(tr(p))+'</option>').join('')),data=>{const x=makeTask(data);if(t){Object.assign(t,{title:x.title,courseId:x.courseId,date:x.date,priority:x.priority,minutes:x.minutes});if(t.done){state.studyLog=state.studyLog.filter(l=>l.taskId!==t.id);if(t.minutes)state.studyLog.push({date:t.completedAt||today(),minutes:t.minutes,taskId:t.id})}}else state.tasks.push(x);log(t?'Task updated':'Task created');toast(t?'Task updated':tr('Task added'))})}
function courseModal(id){const c=state.courses.find(c=>c.id===id);modalOpen(c?tr('Edit course'):tr('New course'),field(tr('Course name'),'name','text',c?.name||'','required maxlength="100"')+'<div class="form-grid">'+field(tr('Course code'),'code','text',c?.code||'','maxlength="16"')+field(tr('Credits'),'credits','number',c?.credits||3,'min="1" max="30" required')+'</div>'+field(tr('Grade (4.0 scale, optional)'),'grade','number',c?.grade??'','min="0" max="4" step="0.01"'),data=>{if(!clean(data.name,100))throw Error(tr('Course name is required.'));const o={name:clean(data.name,100),code:clean(data.code,16),credits:Number(data.credits),grade:data.grade===''?null:Number(data.grade)};if(c)Object.assign(c,o);else state.courses.push({id:newId(),color:COLORS[state.courses.length%COLORS.length],...o});log('Course saved');toast('Course saved')})}
function goalModal(){
 modalOpen(tr('Weekly study goal'),field(tr('Target minutes in 7 days'),'goal','number',weeklyGoal||300,'required min="15" max="10080" step="1"')+'<div class="notice">'+esc(tr('This is a personal target, not an AI estimate. It compares with recorded study time in the last 7 days.'))+'</div>',data=>{
  const goal=validStudyGoal(data.goal);if(!goal)throw Error(tr('Enter a target from 15 to 10080 minutes.'));
  weeklyGoal=goal;if(!demoMode)try{localStorage.setItem(goalKey,String(goal))}catch{toast(tr('Goal set for this session only.'))}
 });
}
function planModal(task=null){modalOpen(tr('Create a study plan'),field(tr('Study topic'),'topic','text',task?.title.slice(0,90)||'',('required maxlength="90" placeholder="'+esc(tr("Blockchain final exam"))+'"'))+selectField(tr('Course'),'courseId',courseOptions(task?.courseId||''))+field(tr('Exam / deadline date'),'deadline','date',task?.date?(task.date<today()?today():task.date):addDays(today(),6),'min="'+today()+'" required')+field(tr('Minutes per day'),'minutes','number',task?.minutes>=15&&task.minutes<=480?task.minutes:60,'min="15" max="480" required')+('<div class="notice">'+esc(tr("Creates up to 21 days of structured daily tasks. Preview and approve before saving."))+'</div>'),data=>{let items=makePlan({...data,minutes:Number(data.minutes),today:today()});closeModal();setTimeout(()=>modalOpen(tr('Review your plan'),'<p style="margin-bottom:12px">'+esc(tr(items.length===1?'{n} study session, {minutes} minutes.':'{n} study sessions, {minutes} minutes each.',{n:items.length,minutes:items[0].minutes}))+'</p><div class="notice plan-preview-note">'+esc(tr('Existing tasks are not moved. Compare already planned minutes before approving.'))+'</div><div class="list">'+items.map(t=>'<div class="task-row"><div class="task-main"><strong>'+esc(t.title)+'</strong><small>'+fmtDate(t.date)+' · '+esc(tr('{n} min already planned',{n:studyWindow(state,[t.date]).pendingMinutes}))+'</small></div><span class="tag">'+t.minutes+(' '+esc(tr("min"))+'</span></div>')).join('')+'</div>',()=>{state.tasks.push(...items);log('Study plan created');toast(tr('{n} sessions added',{n:items.length}));go('calendar')},tr(items.length===1?'Add {n} session':'Add {n} sessions',{n:items.length})),0);return false},tr('Preview plan'))}
function docModal(existing=null,preset={}){modalOpen(existing?tr('View / edit material'):tr('Add study material'),field(tr('Title'),'title','text',existing?.title||preset.title||'','required maxlength="120"')+selectField(tr('Course'),'courseId',courseOptions(existing?.courseId))+textareaField(tr('Text content'),'text',existing?.text||preset.text||'',('required maxlength="100000" rows="7" placeholder="'+esc(tr("Paste your lecture notes…"))+'"')),data=>{const o={title:clean(data.title,120),text:clean(data.text,100000),courseId:data.courseId};if(!o.title||!o.text)throw Error(tr('Title and text are required.'));if(existing)Object.assign(existing,o);else state.docs.push({id:newId(),...o,createdAt:today()});log('Material saved');toast(tr('Study material saved'));go('library')})}
function practiceModal(docId=''){if(!state.docs.length){toast(tr('Add a study material first.'));go('library');return}modalOpen(tr('Generate practice'),selectField(tr('Study material'),'doc',state.docs.map(d=>'<option value="'+esc(d.id)+'" '+(d.id===docId?'selected':'')+'>'+esc(d.title)+'</option>').join(''))+field(tr('Number of questions'),'count','number',6,'required min="1" max="12"')+('<div class="notice">'+esc(tr("Local practice creates fill-in-the-blank questions and flashcards. Existing practice sets will be replaced."))+'</div>'),data=>{const d=state.docs.find(x=>x.id===data.doc);if(!d)throw Error(tr('Choose a valid material.'));const q=makeQuiz(d,Number(data.count)),f=makeFlashcards(d,Number(data.count));if(!f.length)throw Error(tr('Add more complete sentences to this material.'));state.quiz=q;state.flashcards=f;quizIndex=flashIndex=0;quizAnswers={};flipped=false;log('Practice generated from '+d.title);toast(tr('Practice set ready'));go('review')},tr('Generate'))}
function renderAIFields(){const m=$('#mode')?.value,fields=$('#ai-fields');if(!fields)return;if(m==='byok')fields.innerHTML=field(tr('Cloudflare account ID'),'accountId','text',sessionAI.mode==='byok'?sessionAI.accountId:'','required maxlength="32" autocomplete="off"')+field(tr('Workers AI API token'),'token','password','','required maxlength="512" autocomplete="off"')+field(tr('Model ID'),'model','text',sessionAI.model||'@cf/meta/llama-3.3-70b-instruct-fp8-fast','required maxlength="105"');else if(m==='managed')fields.innerHTML=field(tr('Workspace access code'),'accessCode','password','','required autocomplete="off"');else fields.innerHTML=('<div class="notice" style="margin-bottom:12px">'+esc(tr(m==='public'?'Public AI uses server credentials and a limited shared quota. No token or code is needed.':'Planning, material retrieval and local practice work without any API key.'))+'</div>')}
const ACTION_LABELS={create_task:'Proposed task',edit_task:'Edit task',set_task_status:'Change task status',remove_task:'Remove task',reschedule_day:'Reschedule tasks',create_course:'Add course',edit_course:'Edit course / grade',remove_course:'Remove course',create_study_plan:'Study plan preview',add_material:'Save material',edit_material:'Edit material',remove_material:'Remove material',create_practice:'Replace quiz',create_flashcards:'Replace flashcards',generate_from_material:'Generate source-based practice',log_study_time:'Log study time',open_page:'Open workspace page',set_theme:'Change theme',export_backup:'Download backup'};
function actionLabel(a){return tr(ACTION_LABELS[a.name]||'Proposed action')}
function actionDetail(a){
 if(a.name==='create_practice')return tr('Replace the current quiz with {n} proposed questions; review history remains.',{n:a.questions.length});
 if(a.name==='create_flashcards')return tr('Replace the current flashcards with {n} proposed cards; review history remains.',{n:a.cards.length});
 return a.detail||'';
}
function applyAction(id,dismiss=false){
 const a=chat.flatMap(m=>m.actions||[]).find(a=>a.id===id);if(!a||a.applied||a.dismissed)return;
 if(dismiss){a.dismissed=true;render();return}
 try{
  const result=applyWorkspaceAction(a,state,a.signature,today());
  state=result.state;
  if(result.resetQuiz){quizIndex=0;quizAnswers={}}
  if(result.resetFlash){flashIndex=0;flipped=false}
  a.applied=true;log(actionLabel(a)+' approved');toast(tr('Action applied to your workspace'));
  if(result.exportBackup)exportData();
  if(result.navigate)go(result.navigate);else render();
 }catch(e){a.failed=tr(e.message);a.dismissed=true;toast(e.message);chat.push({role:'assistant',text:tr(e.message)});render()}
}
function localReply(prompt,sources,ctx){
 const fact=deterministicAnswer(prompt,ctx);if(fact)return fact;
 if(/deadline|task|due|schedule|lịch|bài tập|công việc/i.test(prompt)){const tasks=tasksSorted(state.tasks.filter(t=>!t.done)).slice(0,12);return tasks.length?tr('Your pending tasks:')+'\n'+tasks.map(t=>'• '+t.title+' — '+dueLabel(t.date)+' · '+unit(t.minutes,'min')).join('\n'):tr('No pending tasks. Use the New task button or Study planner.')}
 if(sources.length)return tr('Related saved material (local search):')+'\n\n'+sources.map(s=>'['+s.title+' §'+s.section+']\n'+s.text).join('\n\n');
 return tr('Local mode can search your materials, list tasks and calculate GPA from saved records. Use the workspace pages to make changes, or enable Workers AI for natural-language actions.');
}
function chatHistory(){
 return boundedHistory(chat.slice(-8).map(m=>({role:m.role,text:(m.text+(m.actions?.length?'\nProposals: '+m.actions.map(a=>actionLabel(a)+' — '+a.detail.slice(0,350)+' ['+(a.applied?'approved':a.failed?'not applied':a.dismissed?'dismissed':'pending approval')+']').join('; '):''))})));
}
async function sendChat(prompt){
 if(busy||typeof prompt!=='string'||!prompt.trim())return;
 const config=sessionAI,history=chatHistory(),epoch=workspaceEpoch;chat.push({role:'user',text:prompt});busy=true;render();
 // Only explicitly referential questions inherit a bounded topic (workspaceContext).
 const ctx=workspaceContext(state,prompt,{today:today(),history,page:view,mode:config.mode});
 try{
  const exact=config.mode==='local'?workspaceAnswer(prompt,state,ctx):null;
  if(exact){chat.push({role:'assistant',text:exact,sources:[],mode:'workspace'})}
  else if(config.mode==='local'){
   const intent=analyzeIntent(prompt,history),proposals=preciseProposals(intent,ctx);
   if(intent.overflow)chat.push({role:'assistant',text:language==='vi'?'Tối đa 8 yêu cầu độc lập trong một lượt. Hãy chia thành các lượt nhỏ hơn.':'Please split requests into at most 8 independent operations per turn.',sources:[]});
   else if(proposals.length){
    const actions=[],errors=[];
    for(const raw of proposals){try{const p=prepareAction(raw,state,today());actions.push({...p.action,id:newId(),detail:p.detail,signature:p.signature})}catch(e){errors.push(tr(e.message))}}
    chat.push({role:'assistant',text:(language==='vi'?'Đề xuất từ dữ liệu cục bộ; chưa thay đổi dữ liệu. Hãy kiểm tra và xác nhận.':'Local proposals only; no data has changed. Review and approve each proposal.')+(errors.length?'\n\n'+errors.join(' '):''),sources:[],actions,mode:'workspace'});
   }else{
   const kb=searchKnowledge(referenceQuery(prompt,history),{limit:4});
   const useKb=kb.length&&!ctx.sources.length&&routeIntent(prompt,history).kind==='read';
   chat.push(useKb?{role:'assistant',text:knowledgeFallback(kb,prompt),sources:knowledgeSources(kb),mode:'knowledge'}:{role:'assistant',text:localReply(prompt,ctx.sources,ctx),sources:[]})
   }
  }
  else{
   const r=await fetch('/api/agent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,config,context:ctx})});
   const data=await r.json();if(epoch!==workspaceEpoch)return;
   if(!r.ok){const error=Error(tr(data.error||'AI request failed.'));const retry=r.headers.get('Retry-After');if(r.status===429){error.quota=true;if(retry&&/^\d{1,8}$/.test(retry))error.retryAfter=Number(retry)}throw error}
   if(data.fallback||!['ai','workspace','knowledge'].includes(data.mode)||(config.mode==='public'&&data.mode!=='ai'&&data.inference!==true))throw Error(tr('AI did not return a connected response. No automatic local fallback.'));
   if(sessionAI===config)aiConnection=data.partialFailure?'partial':data.mode==='ai'||data.inference===true?'confirmed':'unverified';
   const errors=[],actions=[];
   for(const raw of data.actions||[]){try{const p=prepareAction(raw,state,today());actions.push({...p.action,id:newId(),detail:p.detail,signature:p.signature})}catch(e){errors.push(e.message)}}
   chat.push({role:'assistant',text:data.reply+(errors.length?'\n\n'+tr('Unable to prepare: ')+[...new Set(errors)].map(e=>tr(e)).join(' '):''),sources:data.sources,references:data.references,actions,mode:data.mode,inference:data.inference,retrieval:data.retrieval,partialFailure:data.partialFailure});
  }
 }catch(e){if(epoch!==workspaceEpoch)return;if(sessionAI===config&&config.mode!=='local')aiConnection='error';chat.push({role:'assistant',error:true,failedPrompt:prompt,quota:e.quota===true,retryAfter:e.retryAfter,retryAt:Number.isFinite(e.retryAfter)?Date.now()+e.retryAfter*1000:null,text:tr('AI connection error: ')+e.message+tr(' Your workspace is unchanged. You can switch to local mode in Settings.')})}
 finally{busy=false;render()}
}
function clearData(sample=false){workspaceEpoch++;resetPrivateDocument();demoPreviewUpdated=false;examConfig=null;chatDraft='';const theme=state.theme;state=sample?(demoMode?demoState():sampleState()):initialState();state.theme=theme;quizIndex=flashIndex=0;quizAnswers={};flipped=false;chat=[{role:'assistant',ui:true,text:'Workspace reset. How can I help you study?'}];save();toast(sample?'Sample workspace loaded':'Workspace cleared');go('dashboard')}
function exportData(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='uniagent-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(tr('Backup exported'))}
document.addEventListener('click',e=>{const more=e.target.closest('[data-action="knowledge-more"]');if(more){knowledgePage++;updateKnowledgeResults();return}const kbButton=e.target.closest('[data-action="ask-knowledge"]');if(kbButton){const topic=KNOWLEDGE.find(k=>k.id===kbButton.dataset.id);if(topic){go('assistant');prefillChat(tr('Explain {topic} with a practical example.',{topic:topic.title}))}return}
 const nav=e.target.closest('[data-view]');if(nav){go(nav.dataset.view);return}
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;if(b.closest('form')&&b.type!=='submit')e.preventDefault();const a=b.dataset.action,id=b.dataset.id;
 if(a.startsWith('go-')){go(a.slice(3));return}
 switch(a){
 case'new-task':taskModal(null,b.dataset.date);break;case'edit-task':taskModal(id);break;case'toggle-task':completeTask(state,id);rerender();break;
 case'delete-task':confirmModal(tr('Delete this task?'),tr('This also removes time logged by completing the task.'),()=>{state.tasks=state.tasks.filter(t=>t.id!==id);state.studyLog=state.studyLog.filter(s=>s.taskId!==id);log('Task deleted');toast('Task deleted')},tr('Delete'));break;
 case'task-filter':taskFilter=id;render();break;case'new-course':courseModal();break;case'edit-course':courseModal(id);break;
 case'delete-course':confirmModal(tr('Remove this course?'),tr('Tasks and materials will remain, but will no longer be associated with this course.'),()=>{state.courses=state.courses.filter(c=>c.id!==id);state.tasks.forEach(t=>{if(t.courseId===id)t.courseId=''});state.docs.forEach(d=>{if(d.courseId===id)d.courseId=''});log('Course removed');toast('Course removed')},tr('Remove'));break;
 case'prev-week':weekOffset--;render();break;case'next-week':weekOffset++;render();break;case'this-week':weekOffset=0;render();break;case'new-plan':planModal();break;case'plan-task':{const task=state.tasks.find(t=>t.id===id&&!t.done);if(task)planModal(task);break}case'study-goal':goalModal();break;
 case'cancel-private-doc':documentJob?.controller.abort();renderPrivateDocument();break;
 case'clear-private-doc':if(!documentJob){resetPrivateDocument();renderPrivateDocument();$('#private-doc-file')?.focus()}break;
 case'private-doc-pack':if(privateDoc&&documentModule){try{privatePack=documentModule.createDocumentStudyPack(privateDoc,{query:privateResultQuery,limit:5});renderPrivateDocument();$('.private-study-pack h3')?.setAttribute('tabindex','-1');$('.private-study-pack h3')?.focus()}catch{toast(tr('Unable to prepare a study-pack preview.'))}}break;
 case'private-doc-prev':case'private-doc-next':browsePrivateDocument(a==='private-doc-next'?1:-1);break;
 case'clear-private-search':privateQuery='';searchPrivateDocument();break;
 case'save-private-excerpt':savePrivateExcerpt(Number(id));break;
 case'library-saved':case'library-private':case'library-knowledge':{const panel=$(a==='library-saved'?'.personal-library':a==='library-private'?'.private-doc-panel':'.knowledge-card');const heading=panel?.querySelector('h2');panel?.scrollIntoView({block:'start'});heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true});break}
 case'new-doc':docModal();break;case'open-doc':docModal(state.docs.find(d=>d.id===id));break;case'delete-doc':confirmModal(tr('Delete material?'),tr('The document will be removed from this local workspace.'),()=>{state.docs=state.docs.filter(d=>d.id!==id);log('Material removed');toast('Material removed')},tr('Delete'));break;
 case'jump-quiz':case'jump-flash':case'jump-queue':{const panel=$(a==='jump-quiz'?'.quiz-panel':a==='jump-flash'?'.flash-panel':'.review-queue-panel');if(panel){panel.scrollIntoView({block:'start'});const heading=panel.querySelector('h2');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true})}break}
 case'jump-evidence':{const panel=$('.topic-evidence');if(panel){panel.open=true;panel.scrollIntoView({block:'start'});panel.querySelector('summary')?.focus({preventScroll:true})}break}
 case'review-exam':go('calendar');$('#exam-plan')?.scrollIntoView({block:'start'});$('#f-examCourse')?.focus({preventScroll:true});break;
 case'jump-exam':{const panel=$('#exam-plan');panel?.scrollIntoView({block:'start'});$('#f-examCourse')?.focus({preventScroll:true});break}
 case'clear-exam':examConfig=null;render();$('#f-examCourse')?.focus({preventScroll:true});break;
 case'exam-review':{const kind=b.dataset.kind,index=Number(id),matches=a=>a.code==='review-next-exam-item'&&a.item.kind===kind&&a.item.index===index,previous=examSnapshot?.actions.find(matches),latest=examData()?.actions.find(matches);if(previous&&latest&&previous.item.key===latest.item.key&&previous.materialId===latest.materialId){go('review');openScheduledReview(kind,index)}else{toast(tr('Practice changed. Select a current review item.'));render()}break}
 case'exam-material':{const kind=b.dataset.kind,match=s=>s.materialId===id&&s.kind===kind,old=examSnapshot?.practiceSuggestions.find(match),fresh=examData()?.practiceSuggestions.find(match);if(old&&fresh&&old.topicLabel===fresh.topicLabel&&state.docs.some(d=>d.id===id&&d.courseId===fresh.courseId))practiceModal(id);else{toast(tr('Practice changed. Select a current review item.'));render()}break}
 case'new-practice':practiceModal();break;case'review-source':practiceModal(id);break;case'review-due':openScheduledReview(b.dataset.kind,Number(id));break;
 case'relearn-item':{const kind=b.dataset.kind,index=Number(id),find=r=>r.code==='relearn-item'&&r.item?.kind===kind&&r.item.index===index,old=adaptiveSnapshot?.recommendations.find(find),latest=adaptiveData()?.recommendations.find(find);if(old&&latest&&old.item.key===latest.item.key)openScheduledReview(kind,index);else{toast(tr('Practice changed. Select a current review item.'));render()}break}
 case'revisit-material':{const find=r=>r.code==='revisit-material'&&r.materialId===id,old=adaptiveSnapshot?.recommendations.find(find),latest=adaptiveData()?.recommendations.find(find);if(old&&latest&&old.source===latest.source&&state.docs.some(d=>d.id===id))practiceModal(id);else{toast(tr('Practice changed. Select a current review item.'));render()}break}case'quiz-answer':{const q=state.quiz[quizIndex];if(!q||Object.hasOwn(quizAnswers,quizIndex)||!q.options.includes(b.dataset.value))break;quizAnswers[quizIndex]=b.dataset.value;recordPractice(state,'quiz',q,b.dataset.value,b.dataset.value===q.answer);rerender();$('.quiz-feedback')?.focus({preventScroll:true});break}case'quiz-prev':quizIndex=Math.max(0,quizIndex-1);render();break;case'quiz-next':quizIndex=Math.min(state.quiz.length-1,quizIndex+1);render();break;case'flip':flipped=!flipped;flashMotion=true;render();$('[data-action=flip]')?.focus({preventScroll:true});break;case'flash-again':case'flash-known':{const f=state.flashcards[flashIndex];if(!f||!flipped)break;recordPractice(state,'flashcard',f,a==='flash-known'?'Known':'Review again',a==='flash-known');if(flashIndex<state.flashcards.length-1)flashIndex++;flipped=false;rerender();$('.flashcard')?.focus({preventScroll:true});toast(tr('Flashcard review saved'));break}case'flash-prev':flashIndex=Math.max(0,flashIndex-1);flipped=false;render();break;case'flash-next':flashIndex=Math.min(state.flashcards.length-1,flashIndex+1);flipped=false;render();break;
 case'close-modal':closeModal();break;
 case'log-time':modalOpen(tr('Log study time'),field(tr('Date'),'date','date',today(),'required max="'+today()+'"')+field(tr('Minutes'),'minutes','number',30,'required min="1" max="480"'),d=>{state.studyLog.push({date:d.date,minutes:Number(d.minutes)});log('Study time logged');toast('Study time logged')});break;
 case'demo-budget':{const field=$('#f-available');field?.scrollIntoView({block:'center'});field?.focus({preventScroll:true});break}
 case'demo-source-prompt':case'demo-task-prompt':if(demoMode&&view==='assistant'){if(chatDraft.trim())$('#prompt')?.focus();else prefillChat(tr(a==='demo-source-prompt'?'Explain binary search':'Create a task called Demo revision tomorrow for 30 minutes priority high'))}break;
 case'chat-starter':{const starter=chatStarters[Number(id)];if(starter)prefillChat(tr(starter[2]));break}
 case'show-source':{const target=document.getElementById(id);if(target?.classList.contains('source-entry')&&b.closest('.bubble')?.contains(target)){target.scrollIntoView({block:'nearest'});target.focus({preventScroll:true})}break}
 case'latest-reply':{const target=document.getElementById('message-'+Number(id)+'-author');if(target){target.scrollIntoView({block:'start'});target.focus({preventScroll:true})}break}
 case'chat-end':{const log=$('#messages');if(log){log.scrollTop=log.scrollHeight;$('#prompt')?.focus({preventScroll:true})}break}
 case'pending-approval':{const target=$('.action-card[data-status=pending]');if(target){target.scrollIntoView({block:'start'});target.focus({preventScroll:true})}break}
 case'copy-response':{const message=chat[Number(id)];if(message?.role==='assistant'&&!message.ui&&!message.error&&typeof message.text==='string'){if(navigator.clipboard)navigator.clipboard.writeText(message.text).then(()=>toast(tr('Response copied'))).catch(()=>toast(tr('Copy unavailable. Select the response manually.')));else toast(tr('Copy unavailable. Select the response manually.'))}break}
 case'copy-code':{const code=b.closest('.code-block')?.querySelector('pre code')?.textContent;if(typeof code==='string')navigator.clipboard?.writeText(code).then(()=>toast(tr('Code copied'))).catch(()=>toast(tr('Copy unavailable. Select the code manually.')));if(!navigator.clipboard)toast(tr('Copy unavailable. Select the code manually.'));break}
 case'restore-question':{const message=chat[Number(id)];if(busy||!message?.error||!message.failedPrompt)break;if(chatDraft.trim()&&chatDraft!==message.failedPrompt){toast(tr('Your draft is kept. Clear it before restoring a question.'));$('#prompt')?.focus();break}if(!chatDraft.trim())prefillChat(message.failedPrompt);else $('#prompt')?.focus();break}
 case'ask-notes':prefillChat(tr('Find information about '));break;
 case'apply-action':case'dismiss-action':{applyAction(id,a==='dismiss-action');if(view==='assistant')$$('.action-card').find(card=>card.dataset.proposal===id)?.focus({preventScroll:true});break}
 case'clear-sample':case'clear-data':confirmModal(tr('Start a clean workspace?'),tr('Current courses, tasks, and documents will be removed. Export a backup first if needed.'),()=>clearData(),tr('Clear workspace'));break;
 case'load-sample':confirmModal(tr('Load sample workspace?'),tr('This will replace your current local data.'),()=>clearData(true),tr('Load sample'));break;case'export':exportData();break;case'light-theme':state.theme='light';rerender();break;case'dark-theme':state.theme='dark';rerender();break;
 }
});
function updateComposer(){
 const prompt=$('#prompt');if(!prompt)return;
 chatDraft=prompt.value;$('#prompt-count').textContent=chatDraft.length+' / 3000';
 $('.chat-send').disabled=busy||!chatDraft.trim();
}
function prefillChat(value){
 const prompt=$('#prompt');if(!prompt)return;
 const combined=chatDraft.trim()?chatDraft+'\n'+value:value;
 // Do not truncate an existing draft or silently overwrite it at the limit.
 if(combined.length<=prompt.maxLength)prompt.value=combined;
 prompt.focus();prompt.setSelectionRange(prompt.value.length,prompt.value.length);updateComposer();
}
document.addEventListener('submit',e=>{const form=e.target;if(form.id==='modal-form'){e.preventDefault();try{const handler=modalHandler;if(!handler)return;const result=handler(Object.fromEntries(new FormData(form)));if(result!==false){closeModal();rerender()}}catch(err){toast(err.message)}}else if(form.id==='chat-form'){e.preventDefault();const prompt=new FormData(form).get('prompt');if(!busy&&typeof prompt==='string'&&prompt.trim()){chatDraft='';followChat=true;sendChat(prompt);$('#prompt')?.focus({preventScroll:true})}}else if(form.id==='adaptive-form'){e.preventDefault();const d=new FormData(form),available=d.get('available'),review=d.get('reviewMinutes'),goal=d.get('forecastGoal'),deadline=d.get('forecastDeadline');
 const valid=(value,min,max)=>value===''||(typeof value==='string'&&/^\d+$/.test(value)&&Number(value)>=min&&Number(value)<=max);
 if(!valid(available,0,1440)||!valid(review,1,60)||goal!==null&&!valid(goal,1,43200)||deadline!==null&&(!validDate(deadline)||deadline<today()||deadline>addDays(today(),29))){toast(tr('Enter valid availability, review minutes and a target date within 30 days.'));return}
 dailyBudget=available===''?null:Number(available);reviewBudget=review===''?null:Number(review);if(goal!==null)forecastGoal=goal===''?null:Number(goal);if(deadline!==null){forecastDeadline=deadline;forecastStart=today()}
 if(demoMode&&adaptiveData())demoPreviewUpdated=true;render();$('#adaptive-form button')?.focus({preventScroll:true});
 }else if(form.id==='private-search-form'){e.preventDefault();privateQuery=String(new FormData(form).get('query')||'').slice(0,2500);searchPrivateDocument();}else if(form.id==='exam-form'){e.preventDefault();const d=new FormData(form),courseId=d.get('examCourse'),deadline=d.get('examDeadline'),target=d.get('examItems');
 if(!examReady()||state.courses.filter(c=>c.id===courseId).length!==1||!validDate(deadline)||deadline<today()||deadline>addDays(today(),29)||target!==''&&(!/^\d+$/.test(target)||Number(target)<1||Number(target)>2000)){toast(tr('Choose a valid course, date and distinct item target.'));return}
 const old=examConfig;examConfig={courseId,startDate:old?.courseId===courseId&&old.startDate<=deadline?old.startDate:today(),deadline,targetItems:target===''?null:Number(target)};
 if(!examData()){examConfig=old;toast(tr('Exam selection changed or is unavailable. Choose a current course and date again.'));return}
 render();$('#exam-form button')?.focus({preventScroll:true});
 }else if(form.id==='ai-form'){e.preventDefault();const data=Object.fromEntries(new FormData(form));if(demoMode&&!['local','public'].includes(data.mode)){toast(tr('Demo supports public AI and local tools.'));return}if(data.mode==='byok'&&(!/^[0-9a-f]{32}$/i.test(data.accountId)||data.token.length<15||!/^@cf\/[a-z0-9_./-]{3,100}$/i.test(data.model))){toast(tr('Check the account ID, API token and model.'));return}sessionAI=['local','public'].includes(data.mode)?{mode:data.mode}:data;aiConnection='unverified';toast(tr('Session settings saved. Test the connection in the assistant.'));render()}});
document.addEventListener('input',e=>{if(e.target.id==='prompt')updateComposer();if(e.target.id==='private-query')privateQuery=e.target.value.slice(0,2500);if(e.target.id==='knowledge-search'){knowledgeQuery=e.target.value;knowledgePage=1;updateKnowledgeResults()}});
document.addEventListener('change',async e=>{if(e.target.classList.contains('language-switch')){changeLanguage(e.target.value,e.target.id);return}if(e.target.id==='knowledge-category'){knowledgeCategory=e.target.value;knowledgePage=1;updateKnowledgeResults()}if(e.target.id==='mode')renderAIFields();if(e.target.id==='private-doc-file'){const f=e.target.files?.[0];e.target.value='';if(f)void importPrivateFile(f);return}if(e.target.id==='doc-upload'){const f=e.target.files?.[0];if(!f)return;if(f.size>100000||!/\.(txt|md|markdown|csv|json|py|js|ts|html|css|sql|java|cpp|c|php|sol)$/i.test(f.name)){toast(tr('Choose a supported text or source-code file under 100 KB.'));return}try{docModal(null,{title:f.name,text:await f.text()})}catch{toast(tr('Unable to read file.'))}}if(e.target.id==='import-backup'){if(demoMode)return;const f=e.target.files?.[0];if(!f)return;try{if(f.size>5000000)throw Error(tr('Backup is too large.'));const imported=validateImport(JSON.parse(await f.text()));confirmModal(tr('Restore workspace?'),tr('This will replace your current local workspace.'),()=>{workspaceEpoch++;resetPrivateDocument();examConfig=null;state=imported;quizIndex=flashIndex=0;quizAnswers={};flipped=false;chatDraft='';chat=[{role:'assistant',ui:true,text:'Backup restored.'}];save();go('dashboard');toast(tr('Workspace restored'))},tr('Restore'))}catch(err){toast(err.message)}}});
document.addEventListener('input',e=>{if(e.target.id==='doc-search'){const pos=e.target.selectionStart;docSearch=e.target.value;render();$('#doc-search').focus();$('#doc-search').setSelectionRange(pos,pos)}});
$('#quick-task').addEventListener('click',()=>taskModal());$('#theme').addEventListener('click',()=>{state.theme=state.theme==='light'?'dark':'light';rerender()});$('#menu').addEventListener('click',()=>setNav(!$('#sidebar').classList.contains('open')));$('#nav-scrim').addEventListener('click',()=>setNav(false,true));$('#drawer-close').addEventListener('click',()=>setNav(false,true));mobileNav.addEventListener('change',()=>setNav(false));document.addEventListener('keydown',e=>{
 if($('#sidebar').classList.contains('open')){
  if(e.key==='Escape'){e.preventDefault();setNav(false,true)}
  if(e.key==='Tab'){
   const items=$$('#sidebar button:not(:disabled),#sidebar select:not(:disabled)');
   const first=items[0],last=items.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
 }
 if(e.target.id==='prompt'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();if(!busy&&chatDraft.trim())$('#chat-form').requestSubmit()}
});$('#today').addEventListener('click',()=>go('calendar'));window.addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(Object.hasOwn(titles,v)&&v!==view){view=v;setNav(false);render()}});modal.addEventListener('close',()=>{modalHandler=null});document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();go('dashboard')});
hydrateIcons();setNav(false);view=Object.hasOwn(titles,location.hash.slice(1))?location.hash.slice(1):'dashboard';save();render();
if(location.protocol!=='file:')fetch('/api/agent').then(r=>r.ok?r.json():null).then(d=>{managedAvailable=!!d?.managed;publicAvailable=!!d?.public?.available;renderConnectionBadge();if(view==='assistant'||view==='settings'&&!$('#ai-form')?.matches(':focus-within'))render()}).catch(()=>{publicAvailable=false;renderConnectionBadge();if(view==='assistant'||view==='settings'&&!$('#ai-form')?.matches(':focus-within'))render()});
