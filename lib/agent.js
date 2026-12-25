import {sanitizedContext,validateAction,routeIntent,SYSTEM_GUIDE,deterministicAnswer} from '../public/workspace-agent.js';
export {sanitizedContext,routeIntent,SYSTEM_GUIDE,deterministicAnswer};
export const DEFAULT_MODEL='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const string=(description)=>({type:'string',description});
const number=(description,min,max)=>({type:'number',description,minimum:min,maximum:max});
const integer=(description,min,max)=>({type:'integer',description,minimum:min,maximum:max});
const en=(values,description)=>({type:'string',enum:values,description});
const courseId=string('Existing course id from workspace data, or empty for General; never invent');
const taskId=string('Exact existing task id from workspace context');
const materialId=string('Exact existing material id from workspace context');
const date=string('Local ISO date YYYY-MM-DD (resolve relative dates using today)');
const task={title:string('Task title in the user language'),courseId,date,priority:en(['low','medium','high'],'Priority'),minutes:number('Study minutes',0,480)};
const course={courseName:string('Course name'),code:string('Course code, optional'),credits:integer('Credits',1,30),grade:number('Optional 4.0 grade; omit if not graded',0,4)};
const material={title:string('Material title'),text:string('Text supplied or explicitly requested by user; do not invent a document'),courseId};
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
 make('create_study_plan','Propose a study plan through an explicit deadline and daily total study capacity; app checks existing scheduled minutes.',{topic:string('Study topic'),courseId,deadline:date,minutes:number('Total daily available minutes',15,480)},['topic','deadline','minutes']),
 make('add_material','Propose saving text into the material library. Ask for text or generate only if explicitly requested.',material,['title','text']),
 make('edit_material','Propose editing a material title, course or replacing text. Do not overwrite unsupplied content.',{materialId,...material},['materialId']),
 make('remove_material','Propose deletion of one exact material only on explicit request.',{materialId},['materialId']),
 make('create_practice','Propose a replacement AI-generated multiple-choice quiz, max 12 questions. Use supplied excerpts for source-based requests; otherwise label AI-generated.',{questions:{type:'array',maxItems:12,items:{type:'object',properties:{question:string('Question'),options:{type:'array',items:{type:'string'},minItems:2,maxItems:6},answer:string('Exactly one of options'),source:string('Real material title or AI-generated (verify)')},required:['question','options','answer'],additionalProperties:false}}},['questions']),
 make('create_flashcards','Propose replacing flashcard set, max 20 cards. Use actual supplied excerpts when requested.',{cards:{type:'array',maxItems:20,items:{type:'object',properties:{question:string('Prompt'),answer:string('Answer'),source:string('Real material title or AI-generated (verify)')},required:['question','answer'],additionalProperties:false}}},['cards']),
 make('generate_from_material','Generate local source-based cloze quiz and/or flashcards from exact saved material. Use when user asks to generate from an entire saved document without full evidence in excerpts.',{materialId,count:integer('Number of items',1,12),kind:en(['quiz','flashcards','both'],'Type of practice')},['materialId','count','kind']),
 make('log_study_time','Propose manually recording actual time already studied, not scheduling future study.',{date,minutes:number('Minutes actually studied',1,480)},['date','minutes']),
 make('open_page','Propose opening the requested existing UniAgent page.',{page:en(['dashboard','tasks','calendar','courses','library','review','assistant','settings'],'Destination page')},['page']),
 make('set_theme','Propose switching app theme.',{theme:en(['dark','light'],'Theme')},['theme']),
 make('export_backup','Propose downloading a local JSON backup. Never upload or transfer it elsewhere.',{},[])
];
export function validateTool(name,args,context){
 if(!args||typeof args!=='object'||Array.isArray(args))return null;
 const a={...args};
 if(['create_course','edit_course'].includes(name)&&a.courseName===undefined&&typeof a.name==='string')a.courseName=a.name;
 for(const k of ['credits','grade','minutes','count'])if(typeof a[k]==='string'&&/^-?\d+(?:\.\d+)?$/.test(a[k].trim()))a[k]=Number(a[k]);
 if(a.grade==='null'||a.grade==='')a.grade=null;
 return validateAction(name,a,context);
}
