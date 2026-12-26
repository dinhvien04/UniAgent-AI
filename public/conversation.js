// Shared, bounded conversation interpretation. No prior assistant/user string grants authority.
export const foldText=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const polite=/^(?:(?:hay|please|can you|could you|would you|i want to|i need to|ban co the|ban|giup (?:toi|tao|minh|tui|em)|(?:toi|tao|minh|tui|em) (?:muon|can|nho ban)|cho (?:toi|tao|minh|tui|em))\s+)+/;
const verbs='tao|them|lap|len|dat|doi|sua|cap nhat|chinh|xoa|bo|huy|hoan thanh|danh dau|mo lai|hoc xong|lam xong|chuyen|dich|ghi|luu|mo|bat|tat|xuat|nhac|generate|create|add|edit|update|delete|remove|complete|reopen|mark|move|reschedule|log|set|open|switch|export|make|schedule|build|change|record|go to|plan|finish';
const imperative=new RegExp('^(?:'+verbs+')\\b');
export function maskedText(prompt){
 return foldText(prompt).replace(/[’‘]/g,"'").replace(/"[^"]*"|“[^”]*”|`[^`]*`/g,m=>' '.repeat(m.length)).replace(/(^|\s)'[^'\n]+'(?=\s|[.,!?;:]|$)/g,m=>' '.repeat(m.length));
}
export function normalizeCommand(prompt){
 let q=maskedText(prompt).trim().replace(polite,'').replace(/^(tao|them|sua|xoa|doi|luu|ghi)\s+(?:cho|giup)\s+(?:toi|tao|minh|tui|em)\s+/, '$1 ');
 // Abbreviations are expanded only in explicit command context, not general prose.
 q=q.replace(/^(tao|them|sua|xoa|doi|hoan thanh|danh dau|mo lai|luu|ghi)\s+(?:(?:cho|giup)\s+(?:toi|tao|minh|tui|em)\s+)?(?:(?:1|mot|new|moi)\s+)?(cv|bt|nv|tl|fc)\b/,(_,v,n)=>v+' '+({cv:'cong viec',bt:'bai tap',nv:'nhiem vu',tl:'tai lieu',fc:'flashcard'}[n]));
 return q;
}
export function unsafeActionText(prompt){
 const q=foldText(prompt).trim().replace(/[’‘]/g,"'");
 if(/^[“”"'‘’«»`]/.test(q)||/^(?:please\s+)?(?:translate|summarize|quote|analyse|analyze|classify|repeat|dich(?! (?:lich|task|bai tap|cong viec))|tom tat|trich dan|phan tich|phan loai|nhac lai)\b/.test(q))return true;
 const m=maskedText(prompt);
 return /\b(?:no tools|without tools|only (?:answer|explain)|(?:do not|don't|dont|never|dung|(?:khong|ko|k)(?: (?:duoc|can|muon|nen))?)\s+(?:tao|them|lap|sua|doi|xoa|goi|luu|ghi|mo|bat|tat|xuat|create|add|edit|update|delete|remove|call|invoke|change|set|open|switch|export|generate|make|log|complete|reopen|mark|move|reschedule))\b/.test(m)
   ||/^(?:neu|gia su|if|suppose|imagine|the note says|tai lieu ghi|vi du:)\b/.test(m.trim());
}
// Only split when a separator is followed by a new command. Quoted names are opaque.
export function commandClauses(prompt){
 const raw=String(prompt??'').normalize('NFC').trim(),mask=maskedText(raw);
 if(mask.length!==raw.length)return [raw];
 const parts=[];let from=0;
 const sep=/(?:[;\n]+|,\s*|\s+(?:va sau do|dong thoi|sau do|tiep theo|roi|va|and then|then|and)\s+)/g;
 for(const m of mask.matchAll(sep)){
  const end=m.index+m[0].length;
  if(!imperative.test(normalizeCommand(raw.slice(end))))continue;
  const part=raw.slice(from,m.index).trim();if(!part)continue;
  parts.push(part);from=end;
 }
 parts.push(raw.slice(from).trim());
 return parts.filter(Boolean);
}
const referential=/^(?:(?:cho (?:minh|toi|tao) )?(?:vi du|vd|cho vi du|noi ro|giai thich them|giai thich ky|tom tat lai|noi them|cai do|cai nay|no hoat dong|tai sao vay|tai sao|vi sao|the thi sao|con cai do)|(?:an? )?example|explain further|tell me more|how does it work|summarize that|why|what about that)(?:\s+(?:nua|di|voi|them|please|cu the|thuc te|more|again|hon)){0,3}[!? .]*$/;
export function referenceQuery(prompt,history=[]){
 const q=String(prompt??'').trim().slice(0,2500);
 if(q.length>150||!referential.test(foldText(q)))return q;
 // Walk back through only consecutive referential turns, stop at newest substantive user turn.
 for(const h of history.slice(-8).reverse()){
  if(h?.role!=='user'||typeof h.text!=='string')continue;
  const previous=h.text.trim().slice(0,600);
  if(!previous||referential.test(foldText(previous)))continue;
  return previous+'\n'+q;
 }
 return q;
}
export function priorClarification(history){
 let i=history.length-1;
 // The immediately preceding assistant must actually ask for missing details.
 const assistant=history[i],user=history[i-1];
 const ask=/\b(?:khi nao|ngay nao|bao nhieu|may phut|ten gi|mon nao|task nao|viec nao|tai lieu nao|cho biet|can them|which (?:task|course|date|material|title|name|day)|when|how many|how long|what (?:date|name|course|title|task|time|priority)|please specify|need more)\b/;
 if(user?.role!=='user'||assistant?.role!=='assistant'||!ask.test(foldText(assistant.text)))return null;
 return user;
}
