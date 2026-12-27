import {sanitizedContext,validateAction,routeIntent,SYSTEM_GUIDE,deterministicAnswer} from '../public/workspace-agent.js';
export {sanitizedContext,routeIntent,SYSTEM_GUIDE,deterministicAnswer};
export const DEFAULT_MODEL='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const string=(description,maxLength=140)=>({type:'string',description,maxLength});
const number=(description,min,max)=>({type:'number',description,minimum:min,maximum:max});
const integer=(description,min,max)=>({type:'integer',description,minimum:min,maximum:max});
const en=(values,description)=>({type:'string',enum:values,description});
const courseId=string('Existing course id from workspace data, or empty for General; never invent',80);
const taskId=string('Exact existing task id from workspace context',80);
const materialId=string('Exact existing material id from workspace context',80);
const date=string('Local ISO date YYYY-MM-DD (resolve relative dates using today)',10);
const task={title:string('Task title in the user language'),courseId,date,priority:en(['low','medium','high'],'Priority'),minutes:number('Study minutes',0,480)};
const course={courseName:string('Course name',100),code:string('Course code, optional',16),credits:integer('Credits',1,30),grade:number('Optional 4.0 grade; omit if not graded',0,4)};
const material={title:string('Material title; copy explicitly supplied wording and accents verbatim',120),text:string('Copy user-supplied literal text verbatim, preserving Vietnamese accents, punctuation and wording. Generate text only when explicitly requested; never invent or paraphrase supplied text.',100000),courseId};
const make=(name,description,properties,required)=>({type:'function',function:{name,description,parameters:{type:'object',properties,required,additionalProperties:false}}});
export const TOOL_SPECS=[
 make('create_task','Propose a NEW task only for an explicit request to add a task. Not for questions about a topic.',task,['title','date','priority','minutes']),
 make('edit_task','Propose changing only specified fields of one existing task; ask if task identity is ambiguous.',{taskId,...task},['taskId']),
 make('set_task_status','Propose completing or reopening an exact existing task. Does not toggle blindly.',{taskId,done:{type:'boolean'}},['taskId','done']),
 make('remove_task','Propose removing ONE existing task and linked time. Only if user explicitly requests deletion.',{taskId},['taskId']),
 make('reschedule_day','Move all unfinished tasks on an exact source date to another date, optionally one existing course. Completed tasks stay. Use only when explicitly requested to move a group.',{fromDate:date,toDate:date,courseId},['fromDate','toDate']),
 make('create_course','Propose adding a new course. Ask for credits if unknown.',course,['courseName','credits']),
 make('edit_course','Propose updating selected course fields, including grade/credits. Never guess a grade.',{courseId,...course},['courseId']),
 make('remove_course','Propose removing one course and unlinking its tasks/materials without deleting them.',{courseId},['courseId']),
 make('create_study_plan','Propose a study plan through an explicit deadline and daily total study capacity; app checks existing scheduled minutes.',{topic:string('Study topic',90),courseId,deadline:date,minutes:number('Total daily available minutes',15,480)},['topic','deadline','minutes']),
 make('add_material','Propose saving text into the material library. Ask for text or generate only if explicitly requested.',material,['title','text']),
 make('edit_material','Propose editing a material title, course or replacing text. Do not overwrite unsupplied content.',{materialId,...material},['materialId']),
 make('remove_material','Propose deletion of one exact material only on explicit request.',{materialId},['materialId']),
 make('create_practice','Propose a replacement AI-generated multiple-choice quiz, max 12 questions. Use supplied excerpts for source-based requests; otherwise label AI-generated.',{questions:{type:'array',minItems:1,maxItems:12,items:{type:'object',properties:{question:string('Question',350),options:{type:'array',items:{type:'string',maxLength:180},minItems:2,maxItems:6},answer:string('Exactly one of options',180),source:string('Exact supplied note title (not publisher, URL, or citation key); otherwise omit or AI-generated (verify)',120)},required:['question','options','answer'],additionalProperties:false}}},['questions']),
 make('create_flashcards','Propose replacing flashcard set, max 20 cards. Use actual supplied excerpts when requested.',{cards:{type:'array',minItems:1,maxItems:20,items:{type:'object',properties:{question:string('Prompt',350),answer:string('Answer',500),source:string('Exact supplied note title (not publisher, URL, or citation key); otherwise omit or AI-generated (verify)',120)},required:['question','answer'],additionalProperties:false}}},['cards']),
 make('generate_from_material','Generate local source-based cloze quiz and/or flashcards from exact saved material. Use ONLY for unqualified whole-document requests, not specific topics, language, format or other constraints. For focused requests use generated quiz/cards from actual excerpts or ask for clarification.',{materialId,count:integer('Number of items',1,12),kind:en(['quiz','flashcards','both'],'Type of practice')},['materialId','count','kind']),
 make('log_study_time','Propose manually recording actual time already studied, not scheduling future study.',{date,minutes:number('Minutes actually studied',1,480)},['date','minutes']),
 make('open_page','Propose opening the requested existing UniAgent page.',{page:en(['dashboard','tasks','calendar','courses','library','review','assistant','settings'],'Destination page')},['page']),
 make('set_theme','Propose switching app theme.',{theme:en(['dark','light'],'Theme')},['theme']),
 make('export_backup','Propose downloading a local JSON backup. Never upload or transfer it elsewhere.',{},[])
];
const schemaByName=new Map(TOOL_SPECS.map(t=>[t.function.name,t.function.parameters]));
const plainObject=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
function matchesSchema(value,schema,key=''){
 // Grade may be explicitly cleared to null. Keep the existing provider compatibility.
 if(key==='grade'&&value===null)return true;
 if(schema.enum&&!schema.enum.includes(value))return false;
 switch(schema.type){
  case 'object':
   return plainObject(value)&&Object.keys(value).every(k=>Object.hasOwn(schema.properties,k)&&matchesSchema(value[k],schema.properties[k],k))&&
     (schema.required||[]).every(k=>Object.hasOwn(value,k));
  case 'array':
   return Array.isArray(value)&&value.length>=(schema.minItems??0)&&value.length<=(schema.maxItems??100)&&value.every(v=>matchesSchema(v,schema.items));
  case 'string':return typeof value==='string'&&value.length<=(schema.maxLength??512);
  case 'boolean':return typeof value==='boolean';
  case 'number':case 'integer':return typeof value==='number'&&Number.isFinite(value)&&
   (schema.type!=='integer'||Number.isInteger(value))&&value>=(schema.minimum??-Infinity)&&value<=(schema.maximum??Infinity);
  default:return false;
 }
}
export function validateTool(name,args,context){
 const schema=schemaByName.get(name);
 if(!schema||!plainObject(args)||!context)return null;
 const a={...args};
 // Preserve documented compatibility with numeric strings and the unambiguous legacy course alias.
 if(['create_course','edit_course'].includes(name)&&Object.hasOwn(a,'name')&&!Object.hasOwn(a,'courseName')&&typeof a.name==='string'){
  a.courseName=a.name;delete a.name;
 }
 for(const k of ['credits','grade','minutes','count'])if(typeof a[k]==='string'&&/^-?\d+(?:\.\d+)?$/.test(a[k].trim()))a[k]=Number(a[k]);
 if(a.grade==='null'||a.grade==='')a.grade=null;
 if(!matchesSchema(a,schema))return null;
 // Sources may be omitted (unverified AI content), or name evidence actually supplied.
 if(['create_practice','create_flashcards'].includes(name)){
  const sources=new Set([...(context.sources||[]),...(context.knowledge||[])].map(s=>s.title));
  const items=name==='create_practice'?a.questions:a.cards;
  if(items.some(r=>r.source?.trim()&&!/^AI-generated(?: \(verify\))?$/i.test(r.source.trim())&&!sources.has(r.source.trim())))return null;
 }
 // Do not silently truncate/drop quiz cards or deduplicate invalid options.
 if(name==='create_practice'&&a.questions.some(q=>{
  const opts=q.options.map(v=>v.trim());
  return !q.question.trim()||opts.some(v=>!v)||new Set(opts).size!==opts.length||!opts.includes(q.answer.trim());
 }))return null;
 if(name==='create_flashcards'&&a.cards.some(c=>!c.question.trim()||!c.answer.trim()))return null;
 return validateAction(name,a,context);
}

// Compact pure action context. Mixed/read requests keep full context; server validation
// still uses the full sanitized context, never only model-selected values.
export function providerContext(ctx,intent){
 const {history,...data}=ctx;
 if(intent.kind!=='action'||intent.clauses.some(c=>!c.tools.length))return data;
 delete data.studyEvidence; // aggregate is advisory, never authority for a mutation
 const tools=intent.tools;
 const task=tools.some(t=>/task|reschedule|study_plan/.test(t));
 const course=task||tools.some(t=>/course|material|practice|flashcards/.test(t));
 const material=tools.some(t=>/material|practice|flashcards/.test(t))||intent.clauses.some(c=>/\b(?:tai lieu|ghi chu|notes?|material|document|source|lecture)\b/.test(c.text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()));
 const practice=tools.some(t=>/practice|flashcards/.test(t));
 const log=tools.includes('log_study_time');
 if(!task){data.tasks=[];data.calendar=[]}
 if(!course)data.courses=[];
 if(!material){data.materials=[];data.sources=[]}
 if(!practice)data.practice={recent:[],weakSources:[]};
 if(!log)data.studyByDate=[];
 data.coverage={courses:data.courses.length,tasks:data.tasks.length,materials:data.materials.length};
 return data;
}
