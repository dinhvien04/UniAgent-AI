import {fold,queryDates,validateAction,PAGES} from '../public/workspace-agent.js';
import {addDays} from '../public/core.js';
const one=(rows,q,field)=>{const normalized=fold(q);const exact=rows.filter(r=>fold(r[field]).length>2&&normalized.includes(fold(r[field]))||r.code&&normalized.includes(fold(r.code)));if(exact.length===1)return exact[0];if(exact.length>1)return null;const tokens=new Set(normalized.match(/[a-z0-9]+/g)||[]);const matches=rows.filter(r=>fold(r[field]).split(/[^a-z0-9]+/).some(w=>w.length>=5&&tokens.has(w)&&!['applications','systems','information','study','course','review','prepare','complete','practice','notes','material'].includes(w)));return matches.length===1?matches[0]:null;};
const duration=q=>{const m=q.match(/\b(\d+(?:[.,]\d+)?)\s*(phut|minutes?|mins?|gio|hours?|hrs?)\b/);return m?Number(m[1].replace(',','.'))*(/gio|hours?|hrs?/.test(m[2])?60:1):null};
export function preciseProposal(prompt,ctx,route){
 const q=fold(prompt),tools=route.tools;
 if(tools.includes('generate_from_material')&&tools.length<=3){
   const material=one(ctx.materials,q,'title'),count=q.match(/\b(\d+)\s*(?:cau hoi|quiz|flashcards?|the ghi nho|questions?|cards?)\b/);
   const wantFlash=/\b(flashcards?|the ghi nho)\b/.test(q),wantQuiz=/\b(quiz|cau hoi|trac nghiem|questions?)\b/.test(q);
   if(material&&count&&(wantFlash||wantQuiz)&&!/\b(ai[- ]generated|tao moi nang cao|sang tao|creative)\b/.test(q)){
     const action=validateAction('generate_from_material',{materialId:material.id,count:Number(count[1]),kind:wantFlash&&wantQuiz?'both':wantFlash?'flashcards':'quiz'},ctx);
     if(action)return action;
   }
 }
 if(tools.length!==1)return null;
 const name=tools[0],course=one(ctx.courses,q,'name'),task=one(ctx.tasks,q,'title'),dates=queryDates(prompt,ctx.today);
 let a=null;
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
