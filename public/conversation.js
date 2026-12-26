// Bounded, read-only retrieval context. Never use an expanded query to authorize tools.
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().trim();
const normalized=value=>fold(value).replace(/[?!.,;:]+$/,'').trim().replace(/\s+/g,' ');
const TOPIC_FOLLOWUP=/^(?:(?:hay |giup toi |please )?(?:cho (?:toi |minh )?)?vi du(?: (?:thuc te|cu the|khac|nua))?|(?:giai thich|noi)(?: ro| ky| them| chi tiet)(?: hon| nua)?|tom tat lai|cai do|(?:no|cai do|dieu do) (?:hoat dong|la gi|co nghia gi)(?: nhu the nao| the nao)?|(?:please )?(?:give (?:me )?(?:an? (?:practical |concrete )?|another )example|another example|(?:an? )?example(?: please)?|explain (?:further|more|in more detail)|tell me more|how does (?:it|that) work|summarize (?:it|that)))$/;
const NON_TOPIC=/^(?:hi|hello|hey|xin chao|chao|alo|thanks|thank you|cam on|ok|oke|yes|no|vang|duoc|do it|go ahead|lam di|tiep tuc)$/;
const ACTION_OR_META=/^(?:(?:please|can you|could you|would you|i want you to|toi muon|ban hay|hay|giup (?:toi|tao|minh))\s+)*(?:tao|them|lap|doi|sua|xoa|bo|huy|luu|ghi|mo|bat|tat|xuat|dich|tom tat|create|add|edit|update|delete|remove|save|log|open|switch|export|generate|translate|summarize|do not|don't|never|dung|khong)\b/;
export function isTopicFollowup(prompt){return TOPIC_FOLLOWUP.test(normalized(prompt));}
const DATE='day after tomorrow|hom nay|ngay mai|hom sau|ngay kia|hom kia|hom qua|today|tomorrow|yesterday|\\d{4}-\\d{2}-\\d{2}';
const DATE_FOLLOWUP=new RegExp('^(?:con |the |va |and |what about |how about )?(?:the )?('+DATE+')(?: thi sao| the nao| nua)?$');
export function dateFollowup(prompt){return normalized(prompt).match(DATE_FOLLOWUP)?.[1]??null;}

// Walk contiguous recent user turns, skipping only recognized follow-ups.
// Do not cross an unrelated user message, malformed/partial history, or the 8-message window.
// A last user-only history is accepted for callers that have no assistant reply yet.
export function boundedHistory(history){
 if(!Array.isArray(history))return [];
 let rows=[];
 for(const row of history.slice(-8)){
  if(!row||!['user','assistant'].includes(row.role)||typeof row.text!=='string'||!row.text.trim()){
   // An invalid message is a boundary, not an invitation to splice distant turns together.
   rows=[];continue;
  }
  rows.push({role:row.role,text:row.text.trim().slice(0,1000)});
 }
 return rows;
}
export function previousAnchor(history,skip){
 const rows=boundedHistory(history);
 let i=rows.length-1;
 if(rows[i]?.role==='assistant'&&typeof rows[i].text==='string')i--;
 for(;i>=0;i-=2){
  const row=rows[i];
  if(row?.role!=='user'||typeof row.text!=='string'||!row.text.trim())return null;
  const text=row.text.trim().slice(0,1000);
  if(!skip(text))return text;
  if(i<2||rows[i-1]?.role!=='assistant'||typeof rows[i-1].text!=='string')return null;
 }
 return null;
}

export function resolveTopic(prompt,history=[]){
 const query=String(prompt??'').trim().slice(0,3000);
 if(!isTopicFollowup(query))return {kind:'standalone',query};
 const anchor=previousAnchor(history,isTopicFollowup);
 const topic=normalized(anchor);
 // Commands, acknowledgements and date-only replies are not academic anchors.
 // Assistant text, including proposals and fabricated citations, is never an anchor.
 if(!topic||NON_TOPIC.test(topic)||ACTION_OR_META.test(topic)||dateFollowup(topic)||/^[“"'‘`]/.test(topic))return {kind:'unresolved',query:''};
 return {kind:'topic-followup',query:anchor.slice(0,600),followup:query};
}
