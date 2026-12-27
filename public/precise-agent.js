import {fold,queryDates,validateAction,PAGES,qualifiedPracticePrompt} from './workspace-agent.js';
import {addDays} from './core.js';
import {dependentAction} from './conversation.js';
const one=(rows,q,field)=>{const normalized=fold(q);const exact=rows.filter(r=>fold(r[field]).length>2&&normalized.includes(fold(r[field]))||r.code&&normalized.includes(fold(r.code)));if(exact.length===1)return exact[0];if(exact.length>1)return null;const tokens=new Set(normalized.match(/[a-z0-9]+/g)||[]);const matches=rows.filter(r=>fold(r[field]).split(/[^a-z0-9]+/).some(w=>w.length>=5&&tokens.has(w)&&!['applications','systems','information','study','course','review','prepare','complete','practice','notes','material'].includes(w)));return matches.length===1?matches[0]:null;};
// Explicit complete names/codes, matched on token boundaries. Unlike one(), this
// does not infer an existing record from a coincidental shared word.
export function namedTargets(rows,prompt,field){
 const q=fold(prompt);
 const mentioned=value=>{
  const label=fold(value).trim();
  if(label.length<2)return false;
  let i=q.indexOf(label);
  while(i>=0){
   if(!/[a-z0-9]/.test(q[i-1]||'')&&!/[a-z0-9]/.test(q[i+label.length]||''))return true;
   i=q.indexOf(label,i+1);
  }
  return false;
 };
 return rows.filter(row=>mentioned(row[field])||field==='name'&&mentioned(row.code));
}
const uniqueNamed=(rows,prompt,field)=>{const matches=namedTargets(rows,prompt,field);return matches.length===1?matches[0]:null};
const duration=q=>{const m=q.match(/\b(\d+(?:[.,]\d+)?)\s*(phut|minutes?|mins?|gio|hours?|hrs?|p|h)\b/);return m?Number(m[1].replace(',','.'))*(/^(?:gio|hours?|hrs?|h)$/.test(m[2])?60:1):null};
// Only parse an explicit task-creation form; do not synthesize a title from a bare command.
function taskProposal(prompt,ctx){
 const raw=prompt.normalize('NFC').trim(),q=fold(raw);
 if(raw.length!==q.length)return null;
 const prefix=q.match(/^(?:(?:hay|please|can you|could you|ban co the|giup (?:toi|tao|minh|tui|em|t|mk|m)|(?:toi|tao|minh|tui|em|t|mk|m) (?:muon|can)|cho (?:toi|tao|minh|tui|em|t|mk|m))\s+)*(?:tao|them|create|add|make)\s+(?:(?:cho|giup)\s+(?:toi|tao|minh|tui|em|t|mk|m)\s+)?(?:(?:1|mot|a|new|moi)\s+)*(?:tasks?|cong viec|nhiem vu|bai tap|viec|cv|bt|nv)\b(?:\s+(?:moi|ten|co ten|called|named|la))?\s*[:–-]?\s*/);
 if(!prefix)return null;
 const rest=raw.slice(prefix[0].length).trim(),r=fold(rest);
 const quoted=rest.match(/^["“]([^"”]+)["”]/u);
 const metaText=quoted?rest.slice(quoted[0].length):rest;
 const meta=fold(metaText);
 if(!rest||/\b(?:t[2-7]|thu [2-7]|thu hai|thu ba|thu tu|thu nam|thu sau|thu bay|chu nhat|tuan sau|next week|next monday|next tuesday|next friday|ngay \d{1,2}\/|\d{1,2}\/\d{1,2}|\d+h\d+)\b/.test(meta))return null;
 const date=queryDates(metaText,ctx.today);
 if(!date.length&&/\bmai\b(?=\s*(?:[,.;]|$|\d+\s*(?:p|phut|h|gio)|uu tien))/.test(meta))date.push(addDays(ctx.today,1));
 if(date.length>1)return null;
 const durations=[...meta.matchAll(/\b\d+(?:[.,]\d+)?\s*(?:phut|minutes?|mins?|gio|hours?|hrs?|p|h)\b/g)];if(durations.length>1)return null;
 const mins=duration(meta);
 if((meta.match(/\b(?:uu tien|priority)\b/g)||[]).length>1)return null;
 const pr=meta.match(/\b(?:uu tien|priority)\s*[:=]?\s*(cao|trung binh|thap|high|medium|low)\b/);
 if(/\b(?:uu tien|priority)\b/.test(meta)&&!pr)return null;
 const priority=pr?({cao:'high','trung binh':'medium',thap:'low'}[pr[1]]||pr[1]):'medium';
 const datePattern=/(?:ngay mai|ng mai|nmai|n mai|hom nay|hnay|h nay|ngay kia|hom qua|toi mai|han mai|tomorrow|today|day after tomorrow|\d{4}-\d{2}-\d{2}|mai(?=\s*(?:[,.;]|$|\d+\s*(?:p|phut|h|gio)|uu tien)))/;
 const metadata=meta.search(new RegExp('\\b(?:(?:vao |han |due |deadline |den )?'+datePattern.source+'|(?:trong |hoc |study )?\\d+(?:[.,]\\d+)?\\s*(?:phut|minutes?|mins?|gio|hours?|hrs?|p|h)|uu tien|priority)\\b'));
 const title=(quoted?quoted[1]:rest.slice(0,metadata<0?rest.length:metadata)).trim().replace(/[;,.:–-]+$/,'').trim();
 if(!title||title.length>140)return null;
 if(/\b\d{4}-\d{2}-\d{2}\b/.test(meta)&&!date.length)return null;
 // Fail closed rather than silently discard other details following a parsed field.
 const suffix=(quoted?meta:metadata<0?'':meta.slice(metadata)).replace(new RegExp(datePattern.source,'g'),' ')
  .replace(/\b\d+(?:[.,]\d+)?\s*(?:phut|minutes?|mins?|gio|hours?|hrs?|p|h)\b/g,' ')
  .replace(/\b(?:uu tien|priority)\s*[:=]?\s*(?:cao|trung binh|thap|high|medium|low)\b/g,' ')
  .replace(/\b(?:vao|han|due|deadline|den|trong|hoc|study|va|and|with|for|nhe|nha|please)\b/g,' ').replace(/[\s,.;:–-]+/g,'');
 if(suffix)return null;
 // Ambiguous multiple tasks / instructions go to the model, not a guessed single title.
 if(!quoted&&/\b(?:va|and)\s+(?:task|cong viec|bai tap|nhiem vu|cv)\b/.test(r))return null;
 const course=quoted?null:one(ctx.courses,fold(title),'name');
 if(!quoted&&/\b(?:mon hoc|mon|course)\b/.test(fold(title))&&!course)return null;
 return validateAction('create_task',{title,courseId:course?.id||'',date:date[0]||'',priority,minutes:mins??30},ctx);
}

// Literal save requests must preserve authored content; the model can corrupt Vietnamese
// spelling even with an otherwise valid schema. Only accept a complete, quoted literal.
function literalMaterial(prompt,ctx){
 const raw=prompt.trim();
 const m=raw.match(/^(?:hãy\s+|hay\s+|please\s+)?(?:lưu|luu|ghi|thêm|them|tạo|tao)\s+(?:tài liệu|tai lieu|ghi chú|ghi chu|tl)\s+(?:có tên|co ten|tên|ten)\s+([^,;\n]+)\s*[,;]\s*(?:nội dung|noi dung)\s*:\s*(?:“([^”]+)”|"([^"]+)")\s*[.!]?$/iu);
 if(!m)return null;
 const title=m[1].trim().replace(/^(?:“([^”]+)”|"([^"]+)")$/u,(_,a,b)=>a??b);
 const content=m[2]??m[3];
 if(!title||title.length>120||!content.trim()||content.length>100000)return null;
 return validateAction('add_material',{title,text:content,courseId:''},ctx);
}
// Destructive proposals match the *entire* explicitly named task, never a fuzzy word.
function exactRemoveTask(prompt,ctx){
 const m=prompt.trim().match(/^(?:hãy\s+|hay\s+|please\s+)?(?:xóa|xoá|xoa|delete|remove)\s+(?:the\s+)?(?:task|công việc|cong viec|nhiệm vụ|nhiem vu|bài tập|bai tap|cv|bt|nv)\s+(.+)$/iu);
 if(!m)return null;
 const target=m[1].trim().replace(/^(?:“([^”]+)”|"([^"]+)")\.?$/u,(_,a,b)=>a??b);
 const same=t=>fold(t.title)===fold(target)||target.endsWith('.')&&fold(t.title)===fold(target.slice(0,-1).trim());
 const matches=ctx.tasks.filter(same);
 return matches.length===1?validateAction('remove_task',{taskId:matches[0].id},ctx):null;
}

// Only handle a single explicitly delimited time edit with an exact unique title.
function exactDurationEdit(prompt,ctx){
 const m=prompt.trim().match(/^(?:hãy\s+|hay\s+|please\s+)?(?:sửa|sua|edit|change|update)\s+(?:the\s+)?(?:task|công việc|cong viec|nhiệm vụ|nhiem vu|cv)\s+(.+?)\s+(?:thành|thanh|to)\s+(\d+(?:[.,]\d+)?)\s*(?:phút|phut|minutes?|mins?|p)(?:\s*,\s*(?:chỉ sửa thời lượng|chi sua thoi luong|duration only))?\.?$/iu);
 if(!m)return null;
 const title=m[1].trim().replace(/^(?:“([^”]+)”|"([^"]+)")$/u,(_,a,b)=>a??b);
 const matches=ctx.tasks.filter(t=>fold(t.title)===fold(title));
 if(matches.length!==1)return null;
 return validateAction('edit_task',{taskId:matches[0].id,minutes:Number(m[2].replace(',','.'))},ctx);
}

// Exact, title-only edit; neither infer an ambiguous document ID nor let the
// model rewrite the user-supplied title. A separate command remains separate.
function exactMaterialRename(prompt,ctx){
 const m=prompt.trim().match(/^(?:hãy\s+|hay\s+|please\s+)?(?:sửa|sua|edit|update)\s+(?:the\s+)?(?:tài liệu|tai lieu|ghi chú|ghi chu|material|note)\s+(.+?)\s*,?\s+(?:đổi|doi|sửa|sua|cập nhật|cap nhat|change|rename|update)\s+(?:tiêu đề|tieu de|tên|ten|title|name)\s+(?:thành|thanh|to)\s+(.+?)\s*$/iu);
 if(!m)return null;
 const unquote=v=>v.trim().replace(/^(?:“([^”]+)”|"([^"]+)")$/u,(_,a,b)=>a??b);
 const target=unquote(m[1]),rawTitle=m[2].trim();
 const title=unquote(rawTitle.replace(/[.]$/u,''));
 if(!title||title.length>120||/[,;\n]/.test(title)&&!/^[“"]/.test(rawTitle))return null;
 const matches=ctx.materials.filter(d=>fold(d.title)===fold(target));
 return matches.length===1?validateAction('edit_material',{materialId:matches[0].id,title},ctx):null;
}

export function preciseProposal(prompt,ctx,route){
 const q=fold(prompt),tools=route.tools;
 // Only exact whole-document requests may use extractive cloze generation.
 // A named document is not permission to drop topic/language/format qualifiers.
 if(tools.includes('generate_from_material')&&tools.length<=3&&!qualifiedPracticePrompt(prompt)){
   const m=q.trim().match(/^(?:hay |please )?(?:tao|generate|create|make)\s+(\d+)\s+(cau hoi(?: trac nghiem)?|quiz|questions?|flashcards?|the ghi nho)\s+(?:tu|from)\s+(?:(?:toan bo|the entire|the whole|entire|whole|the)\s+)?(?:tai lieu|ghi chu|documents?|materials?|notes?)\s+(.+)$/);
   if(m){
     const label=m[3].replace(/,\s*dung nguyen van tai lieu da luu[.!]?$/,'').replace(/[.!]$/,'').trim().replace(/^["“](.*)["”]$/,'$1');
     const matches=ctx.materials.filter(row=>fold(row.title)===label);
     if(matches.length===1){
       const action=validateAction('generate_from_material',{materialId:matches[0].id,count:Number(m[1]),kind:/^(?:flashcards?|the ghi nho)$/.test(m[2])?'flashcards':'quiz'},ctx);
       if(action)return action;
     }
   }
 }
 if(tools.length!==1)return null;
 const name=tools[0],course=one(ctx.courses,q,'name'),task=uniqueNamed(ctx.tasks,q,'title'),dates=queryDates(prompt,ctx.today);
 let a=null;
 if(name==='create_task')return taskProposal(prompt,ctx);
 if(name==='add_material')return literalMaterial(prompt,ctx);
 if(name==='edit_material')return exactMaterialRename(prompt,ctx);
 if(name==='remove_task')return exactRemoveTask(prompt,ctx);
 if(name==='edit_task'){const exact=exactDurationEdit(prompt,ctx);if(exact)return exact;}
 if(name==='create_course'){
   const prefix=prompt.match(/^(?:hãy\s+|giúp (?:tôi|tao|mình)\s+)?(?:tạo|thêm)\s+môn(?:\s+học)?(?:\s+mới)?(?:\s+(?:có\s+tên|tên))?\s+(.+?)(?=\s*[,;]|\s+mã\s+|\s+\d+\s+tín\s+chỉ)/iu);
   const credits=q.match(/\b(\d+)\s*(?:tin chi|credits?)\b/),code=prompt.match(/\bmã\s+(?:môn\s+)?([a-z0-9_-]{1,16})/iu);
   const score=q.match(/\b(?:diem|grade)\s*(?:(?:la|=|:)\s*)?(\d+(?:[.,]\d+)?)/);
   const ungraded=/\b(chua co diem|khong nhap diem|chua cham|ungraded|no grade)\b/.test(q);
   if(prefix&&credits&&(!/\b(diem|grade)\b/.test(q)||score||ungraded))a={courseName:prefix[1].trim(),credits:Number(credits[1]),code:code?.[1]||'',grade:score?Number(score[1].replace(',','.')):null};
 }
 if(name==='edit_course'&&course&&/\b(diem|grade)\b/.test(q)&&!/\b(tin chi|credits|ma mon|ten mon|and|va)\b/.test(q.replace(fold(course.name),''))){
   const value=q.match(/\b(?:thanh|len|ve|to|=)\s*(\d+(?:[.,]\d+)?)/);
   if(value)a={courseId:course.id,grade:Number(value[1].replace(',','.'))};
 }
 if(name==='create_study_plan'&&course){
   const m=duration(q),days=q.match(/\b(?:trong|within|for)\s+(\d+)\s+(?:ngay|days?)\b/);
   const deadline=dates.length===1?dates[0]:days&&Number(days[1])>0&&Number(days[1])<=365?addDays(ctx.today,Number(days[1])-1):null;
   if(deadline&&m!==null)a={courseId:course.id,topic:course.name,deadline,minutes:m};
 }
 if(name==='edit_task'&&task&&dates.length===1&&/\b(han|date|deadline|reschedule|ngay)\b/.test(q)&&!/\b(phut|minutes|priority|uu tien|ten moi|name)\b/.test(q))a={taskId:task.id,date:dates[0]};
 if(name==='log_study_time'&&dates.length===1&&duration(q)!==null)a={date:dates[0],minutes:duration(q)};
 if(name==='set_theme'){
   if(/\b(dark|che do toi|giao dien toi)\b/.test(q)&&!/\b(light|che do sang|giao dien sang)\b/.test(q))a={theme:'dark'};
   if(/\b(light|sang che do sang|che do sang|giao dien sang)\b/.test(q)&&!/\b(dark|che do toi|giao dien toi)\b/.test(q))a={theme:'light'};
 }
 if(name==='open_page'){
   const map={dashboard:/\b(dashboard|overview|tong quan|trang chu)\b/,tasks:/\b(tasks?|bai tap|cong viec|nhiem vu)\b/,calendar:/\b(lich hoc|lich on|calendar|planner)\b/,courses:/\b(mon hoc|diem|courses?|gpa)\b/,library:/\b(tai lieu|library|materials?)\b/,review:/\b(quiz|flashcards?|on tap|review)\b/,assistant:/\b(chatbot|assistant|tro ly)\b/,settings:/\b(settings|cai dat|cau hinh)\b/};
   const pages=Object.entries(map).filter(([_,re])=>re.test(q));if(pages.length===1)a={page:pages[0][0]};
 }
 if(name==='export_backup'&&/\b(xuat|export)\b/.test(q))a={};
 return a?validateAction(name,a,ctx):null;
}

// Run only when every independent clause resolves. Partial plans go through the model
// so a local fast path cannot silently drop requested operations.
export function preciseProposals(intent,ctx){
 if(intent.kind!=='action'||!intent.clauses.length||intent.clauses.some((c,i)=>!c.tools.length||i>0&&dependentAction(c.text)))return [];
 const actions=intent.clauses.map(c=>preciseProposal(c.text,ctx,{kind:'action',tools:c.tools}));
 return actions.every(Boolean)?actions:[];
}
