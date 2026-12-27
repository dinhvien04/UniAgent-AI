// Shared, bounded conversation interpretation. No prior assistant/user string grants authority.
export const foldText=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const polite=/^(?:(?:hay|please|can you|could you|would you|i want to|i need to|ban co the|ban|giup (?:toi|tao|minh|tui|em|t|mk|m)|(?:toi|tao|minh|tui|em|t|mk|m) (?:muon|can|nho ban)|cho (?:toi|tao|minh|tui|em|t|mk|m))\s+)+/;
const verbs='tao|them|lap|len|dat|doi|sua|cap nhat|chinh|xoa|bo|huy|hoan thanh|danh dau|mo lai|hoc xong|lam xong|chuyen|dich|ghi|luu|mo|bat|tat|xuat|nhac|generate|create|add|edit|update|delete|remove|complete|reopen|mark|move|reschedule|log|set|open|switch|export|make|schedule|build|change|record|go to|plan|finish';
const imperative=new RegExp('^(?:'+verbs+')\\b');
export function maskedText(prompt){
 return foldText(prompt).replace(/[’‘]/g,"'").replace(/"[^"]*"|“[^”]*”|`[^`]*`/g,m=>' '.repeat(m.length)).replace(/(^|\s)'[^'\n]+'(?=\s|[.,!?;:]|$)/g,m=>' '.repeat(m.length));
}
export function normalizeCommand(prompt){
 let q=maskedText(prompt).trim().replace(polite,'').replace(/^(tao|them|sua|xoa|doi|luu|ghi)\s+(?:cho|giup)\s+(?:toi|tao|minh|tui|em|t|mk|m)\s+/, '$1 ');
 // Abbreviations are expanded only in explicit command context, not general prose.
 q=q.replace(/^(tao|them|sua|xoa|doi|hoan thanh|danh dau|mo lai|luu|ghi)\s+(?:(?:cho|giup)\s+(?:toi|tao|minh|tui|em|t|mk|m)\s+)?(?:(?:1|mot|new|moi)\s+)?(cv|bt|nv|tl|fc)\b/,(_,v,n)=>v+' '+({cv:'cong viec',bt:'bai tap',nv:'nhiem vu',tl:'tai lieu',fc:'flashcard'}[n]));
 return q;
}
export function unsafeActionText(prompt){
 const q=foldText(prompt).trim().replace(/[’‘]/g,"'");
 if(/^[“”"'‘’«»`]/.test(q)||/^(?:please\s+)?(?:translate|summarize|quote|analyse|analyze|classify|repeat|dich(?! (?:lich|task|bai tap|cong viec))|tom tat|trich dan|phan tich|phan loai|nhac lai)\b/.test(q))return true;
 const m=maskedText(prompt);
 return /\b(?:no tools|without tools|only (?:answer|explain)|(?:do not|don't|dont|never|dung|(?:khong|ko|k)(?: (?:duoc|can|muon|nen))?)\s+(?:tao|them|lap|sua|doi|xoa|goi|luu|ghi|mo|bat|tat|xuat|create|add|edit|update|delete|remove|call|invoke|change|set|open|switch|export|generate|make|log|complete|reopen|mark|move|reschedule))\b/.test(m)
   ||/^(?:neu|gia su|if|suppose|imagine|the note says|tai lieu ghi|vi du:)\b/.test(m.trim());
}
// Quoted titles are opaque to clause splitting.
// Separate explicit independent questions as well as commands. A conjunction within
// a title is not enough by itself: require question syntax or a strong delimiter.
const readRequest=/^(?:gpa (?:cua |hien tai|bao nhieu)|(?:co )?bn (?:task|cv|bt)|(?:hnay|hom nay|nmai|ngay mai) (?:co |da hoc )?bn|cho (?:toi |minh )?biet|biet|liet ke|giai thich|phan biet|so sanh|tinh gpa|explain|describe|compare|list|show|what|how many|how long|why|bao nhieu|(?:toi|tao|minh|tui|t|mk|m) (?:co |da hoc )?bao (?:nhieu|lau)|(?:hom nay|hnay|h nay|ngay mai|ng mai|nmai|n mai|hom qua|today|tomorrow) (?:toi |tao |minh )?(?:co |da hoc )?bao (?:nhieu|lau)|(?:gpa|diem) (?:hien tai|current))\b/;
const explicitQuestion=/\b(?:bn|bao nhieu|bao lau|la gi|the nao|how many|how long|what is|why)\b/;
export function dependentAction(prompt){
 return /\b(?:vua (?:tao|them|luu)|moi (?:tao|them|luu) [a-z]|task do|tai lieu do|mon do|viec do|cai do|just (?:created|added|saved)|newly (?:created|added)|that (?:task|course|material)|the (?:new|previous) (?:task|course|material)|(?:it|them) (?:to|as))\b/.test(maskedText(prompt));
}
export function commandClauses(prompt){
 const raw=String(prompt??'').normalize('NFC').trim(),mask=maskedText(raw);
 if(mask.length!==raw.length)return [raw];
 const parts=[];let from=0;
 const sep=/(?:[;\n]+|,\s*|\s+(?:va sau do|dong thoi|sau do|tiep theo|roi|va|and then|then|and)\s+)/g;
 for(const m of mask.matchAll(sep)){
  const end=m.index+m[0].length;
  const next=normalizeCommand(raw.slice(end));
  if(!imperative.test(next)&&!(readRequest.test(next)&&(/[;\n]/.test(m[0])||explicitQuestion.test(next))))continue;
  const part=raw.slice(from,m.index).trim();if(!part)continue;
  // A comma-delimited title patch is part of the same explicitly named
  // material edit, not a second targetless action. Other verbs/targets and
  // strong separators still split independently.
  if(/^,/.test(m[0])&&/^(?:sua|edit|update)\s+(?:the\s+)?(?:tai lieu|ghi chu|material|note)\b/.test(normalizeCommand(part))&&
   /^(?:doi|sua|cap nhat|change|rename|update)\s+(?:tieu de|ten|title|name)\s+(?:thanh|to)\s+/.test(next))continue;
  parts.push(part);from=end;
 }
 parts.push(raw.slice(from).trim());
 return parts.filter(Boolean);
}
const referential=/^(?:(?:cho (?:minh|toi|tao) )?(?:vi du|vd|cho vi du|noi ro|giai thich them|giai thich ky|tom tat lai|noi them|cai do|cai nay|no hoat dong|tai sao vay|tai sao|vi sao|the thi sao|con cai do)|(?:an? )?example|explain further|tell me more|how does it work|summarize that|why|what about that)(?:\s+(?:nua|di|voi|them|please|cu the|thuc te|more|again|hon)){0,3}[!? .]*$/;
export function referenceQuery(prompt,history=[]){
 const resolved=resolveTopic(prompt,history);
 return resolved.kind==='topic-followup'?resolved.query+'\n'+resolved.followup:resolved.query.slice(0,2500);
}
export function priorClarification(history){
 let i=history.length-1;
 // The immediately preceding assistant must actually ask for missing details.
 const assistant=history[i],user=history[i-1];
 const ask=/\b(?:khi nao|ngay nao|bao nhieu|may phut|ten gi|mon nao|task nao|viec nao|tai lieu nao|cho biet|can them|which (?:task|course|date|material|title|name|day)|when|how many|how long|what (?:date|name|course|title|task|time|priority)|please specify|need more)\b/;
 if(user?.role!=='user'||assistant?.role!=='assistant'||!ask.test(foldText(assistant.text.slice(0,1000))))return null;
 return user;
}

// Bounded, read-only retrieval context. Never use an expanded query to authorize tools.
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().trim();
const normalized=value=>fold(value).replace(/[?!.,;:]+$/,'').trim().replace(/\s+/g,' ');
const EXPLICIT_SHORT_FOLLOWUP=/^(?:(?:cho (?:minh |toi |t |mk )?)?vd(?: de hieu hon| cu the| khac| thuc te)?(?: di| voi| nhe| nua)?|(?:vay |the )?(?:minh |toi |t |mk )?nen bat dau tu dau(?:[? ]+\d+\s*(?:p|phut)\s*(?:thoi)?)?|(?:neu )?(?:ty le nen|do nhay|ty le duong tinh gia) (?:doi |tang |giam )?(?:thanh |len |xuong |con )?\d+(?:[.,]\d+)?\s*% (?:thi sao|the nao)(?:,? giu cac so kia)?|(?:neu )?moi ngay (?:chi |chi con |con |ranh )?\d+(?:[.,]\d+)?\s*(?:p|phut|h|gio)(?: (?:thi sao|thoi|the nao))?)$/;
const TOPIC_FOLLOWUP=/^(?:(?:hay |giup toi |please )?(?:cho (?:toi |minh )?)?vi du(?: (?:thuc te|cu the|khac|nua))?|(?:giai thich|noi)(?: ro| ky| them| chi tiet)(?: hon| nua)?|tom tat lai|cai do|(?:no|cai do|dieu do) (?:hoat dong|la gi|co nghia gi)(?: nhu the nao| the nao)?|(?:please )?(?:give (?:me )?(?:an? (?:practical |concrete )?|another )example|another example|(?:an? )?example(?: please)?|explain (?:further|more|in more detail)|tell me more|how does (?:it|that) work|summarize (?:it|that)))$/;
const NON_TOPIC=/^(?:hi|hello|hey|xin chao|chao|alo|thanks|thank you|cam on|ok|oke|yes|no|vang|duoc|do it|go ahead|lam di|tiep tuc)$/;
const ACTION_OR_META=/^(?:(?:please|can you|could you|would you|i want you to|toi muon|ban hay|hay|giup (?:toi|tao|minh))\s+)*(?:tao|them|lap|doi|sua|xoa|bo|huy|luu|ghi|mo|bat|tat|xuat|dich|tom tat|create|add|edit|update|delete|remove|save|log|open|switch|export|generate|translate|summarize|do not|don't|never|dung|khong)\b/;
// Explicit references to a prior worked example, only when phrased as a question.
const EXAMPLE_REFERENCE=/\b(?:mang do|mang nay|vi du do|vi du tren|du lieu do|bai toan do|gia tri do|that array|previous example|that example|those values)\b/;
const EXAMPLE_QUESTION=/\b(?:bao nhieu|may lan|may buoc|the nao|nhu the nao|tai sao|vi sao|how many|how long|what if|why|how)\b/;
// A budget update can be followed by an explicit, read-only request for the
// updated schedule and the missed question. Do not absorb arbitrary new topics.
const BUDGET_ADVISORY=/^(?:neu )?moi ngay (?:chi |chi con |con |ranh )?\d+(?:[.,]\d+)?\s*(?:p|phut|h|gio)(?: (?:thi sao|thoi|the nao))?[?., ]+(?:cho (?:toi|minh|tao|tui) )?(?:lich on|ke hoach on)(?: cu the)?(?: va noi ro cau nao (?:toi|minh|tao|tui) da sai)?(?:,? khong (?:tao|them) (?:task|cong viec))?$/;
export function isTopicFollowup(prompt){
 const q=normalized(prompt);
 return BUDGET_ADVISORY.test(q)||EXPLICIT_SHORT_FOLLOWUP.test(q)||TOPIC_FOLLOWUP.test(q)||referential.test(foldText(prompt).trim())||
  (EXAMPLE_REFERENCE.test(q)&&EXAMPLE_QUESTION.test(q)&&!imperative.test(normalizeCommand(prompt)));
}
const DATE='day after tomorrow|hom nay|hnay|h nay|ngay mai|ng mai|nmai|n mai|hom sau|ngay kia|hom kia|hom qua|today|tomorrow|yesterday|\\d{4}-\\d{2}-\\d{2}';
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
  const text=row.text.trim();
  // Retain the data in recent worked examples, often after a long explanation.
  // User messages retain the old authorization-bound cap; assistant text is data only.
  const compact=row.role==='assistant'&&text.length>3200?text.slice(0,1400)+'\n[…truncated…]\n'+text.slice(-1780):text.slice(0,row.role==='assistant'?3200:1000);
  rows.push({role:row.role,text:compact});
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
 const advisory=/\b(?:thi|exam)\b/.test(topic)&&/\b(?:on|revision|preparation)\b/.test(topic)&&/\b(?:chi de xuat|chi tu van|read.only)\b/.test(topic);
 if(!topic||NON_TOPIC.test(topic)||ACTION_OR_META.test(topic)||(!advisory&&unsafeActionText(anchor))||imperative.test(normalizeCommand(anchor))||dateFollowup(topic)||/^[“"'‘`]/.test(topic))return {kind:'unresolved',query:''};
 return {kind:'topic-followup',query:anchor.slice(0,600),followup:query};
}
