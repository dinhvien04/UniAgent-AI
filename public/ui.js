// Original, dependency-free interface glyphs. All icon names and path data
// are static; untrusted workspace/model content never enters SVG markup.
const paths = Object.freeze({
  folio:'<path d="M4 4h6v11a3 3 0 0 0 3 3h7v2H12a8 8 0 0 1-8-8z" fill="currentColor" stroke="none"/><path d="M13 4h7v10h-3a4 4 0 0 1-4-4z" fill="currentColor" stroke="none"/>',
  overview:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="11" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="18" width="7" height="3" rx="1.5"/>',
  spark:'<path d="M12 2.5 14.7 9.3 21.5 12 14.7 14.7 12 21.5 9.3 14.7 2.5 12 9.3 9.3Z"/><path d="M19 2v4M17 4h4"/>',
  tasks:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 12 2 2 4-4M15 8h3M15 16h3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18M8 14h2M14 14h2M8 18h2"/>',
  courses:'<path d="m2 9 10-5 10 5-10 5zM6 11v6c3 2 9 2 12 0v-6M22 9v7"/>',
  library:'<path d="M4 4h5a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4zM20 4h-5a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h4z"/>',
  review:'<rect x="6" y="4" width="14" height="14" rx="3"/><path d="M17 22H6a4 4 0 0 1-4-4V8M13 8l1.3 3.7L18 13l-3.7 1.3L13 18l-1.3-3.7L8 13l3.7-1.3z"/>',
  settings:'<path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z"/><path d="m10 3-.8 2.1-2 .8-2.1-.9-2 3.5 1.8 1.4v2.2L3.1 14l2 3.5 2.1-.9 2 .8L10 20h4l.8-2.1 2-.8 2.1.9 2-3.5-1.8-1.4v-2.2l1.8-1.4-2-3.5-2.1.9-2-.8L14 3z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon:'<path d="M20.6 15.2A9 9 0 0 1 8.8 3.4 9 9 0 1 0 20.6 15.2Z"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  progress:'<circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/>',
  trend:'<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
  credits:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  inbox:'<path d="M4 5h16l2 11v4H2v-4L4 5Z"/><path d="M2 16h6l2 2h4l2-2h6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/>',
  edit:'<path d="m4 16 11-11 4 4L8 20H4v-4ZM13 7l4 4M14 20h6"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  'chevron-left':'<path d="m15 5-7 7 7 7"/>',
  'chevron-right':'<path d="m9 5 7 7-7 7"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>'
});
export function icon(name) {
  if (!Object.hasOwn(paths, name)) return '';
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+paths[name]+'</svg>';
}
export const metricIcons=Object.freeze({'▤':'courses','✓':'check','◉':'progress','↗':'trend','◇':'credits'});

// Presentation-only aggregates. Inputs are the existing workspace records,
// never generated grades, inferred mastery, or a new adaptive algorithm.
export function studyWindow(state,dates) {
 const days=new Set(dates), cleanMinutes=value=>Number.isFinite(Number(value))?Math.max(0,Number(value)):0;
 const perDay=dates.map(date=>({date,minutes:state.studyLog.filter(s=>s.date===date).reduce((n,s)=>n+cleanMinutes(s.minutes),0)}));
 const scheduled=state.tasks.filter(t=>days.has(t.date));
 const pending=scheduled.filter(t=>!t.done);
 return {perDay,logged:perDay.reduce((n,d)=>n+d.minutes,0),scheduled:scheduled.length,completed:scheduled.length-pending.length,pending:pending.length,pendingMinutes:pending.reduce((n,t)=>n+cleanMinutes(t.minutes),0)};
}
export function reviewEvidence(history) {
 const rows=Array.isArray(history)?history.filter(a=>a&&['quiz','flashcard'].includes(a.kind)&&typeof a.correct==='boolean'):[];
 const quiz=rows.filter(a=>a.kind==='quiz'),flash=rows.filter(a=>a.kind==='flashcard');
 // History is append-ordered by recordPractice. Latest attempt wins per
 // exact question/source/type; flashcard self-rating is not quiz accuracy.
 const latest=new Map();
 for(const row of rows){const key=JSON.stringify([row.kind,row.source,row.question]);latest.delete(key);latest.set(key,row)}
 return {quizAttempts:quiz.length,quizCorrect:quiz.filter(a=>a.correct).length,flashRatings:flash.length,flashKnown:flash.filter(a=>a.correct).length,needsReview:[...latest.values()].filter(a=>!a.correct).reverse()};
}
export function validStudyGoal(value) {
 const n=Number(value);return Number.isInteger(n)&&n>=15&&n<=10080?n:0;
}

// Restricted, presentation-only Markdown for untrusted assistant responses.
// No raw HTML, arbitrary URL links, images, embedded media or executable markup.
// All content is escaped at the token boundary; the only interactive inline
// elements reference an exact, unique source returned for this response.
const escapeText=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export function citationTargets(sources,messageIndex) {
 const result=new Map(), duplicates=new Set();
 if(!Number.isSafeInteger(messageIndex)||messageIndex<0||!Array.isArray(sources))return result;
 sources.forEach((source,index)=>{
  const key=typeof source?.key==='string'?source.key.toUpperCase():'';
  if(!/^[KW][1-9]\d{0,4}$/.test(key)||typeof source.title!=='string'||!source.title.trim())return;
  if(result.has(key)){result.delete(key);duplicates.add(key)}
  else if(!duplicates.has(key))result.set(key,'message-'+messageIndex+'-source-'+index);
 });
 return result;
}
// Explicit TeX delimiters only. A bounded native MathML subset. Unknown,
// malformed or complex syntax stays literal; no raw markup or macro evaluation.
const mathSymbols=Object.freeze({alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',theta:'θ',lambda:'λ',mu:'μ',pi:'π',rho:'ρ',sigma:'σ',phi:'φ',omega:'ω',Gamma:'Γ',Delta:'Δ',Theta:'Θ',Lambda:'Λ',Pi:'Π',Sigma:'Σ',Phi:'Φ',Omega:'Ω'});
const mathOperators=Object.freeze({times:'×',cdot:'·',div:'÷',pm:'±',mp:'∓',le:'≤',leq:'≤',ge:'≥',geq:'≥',neq:'≠',ne:'≠',approx:'≈',equiv:'≡',in:'∈',notin:'∉',subset:'⊂',subseteq:'⊆',cup:'∪',cap:'∩',to:'→',rightarrow:'→',leftarrow:'←',infty:'∞',sum:'∑',prod:'∏',int:'∫',partial:'∂',nabla:'∇',mid:'∣',vert:'|',ldots:'…',cdots:'⋯',langle:'⟨',rangle:'⟩'});
const mathFunctions=new Set(['sin','cos','tan','ln','log','exp','lim','min','max','det']);
function mathBody(source){
 if(!source.trim()||source.length>1200)throw Error('unsupported math');
 let at=0,count=0;
 const node=(tag,value)=>'<'+tag+'>'+escapeText(value)+'</'+tag+'>';
 const row=parts=>'<mrow>'+parts.join('')+'</mrow>';
 const skip=()=>{while(at<source.length&&/\s/u.test(source[at]))at++};
 function group(depth){
  skip();if(source[at++]!=='{')throw Error('group');const parts=sequence(depth+1,true);if(source[at++]!=='}'||!parts.length)throw Error('group');return row(parts);
 }
 function atom(depth){
  if(depth>12||++count>400)throw Error('limit');skip();const ch=source[at];
  if(ch==='{')return group(depth);
  if(ch==='\\'){
   const cmd=source.slice(at).match(/^\\([A-Za-z]+|[{}|%])/u);if(!cmd)throw Error('command');at+=cmd[0].length;const key=cmd[1];
   if(key==='frac')return '<mfrac>'+group(depth)+group(depth)+'</mfrac>';
   if(key==='sqrt')return '<msqrt>'+group(depth)+'</msqrt>';
   if(key==='text'){
    skip();const text=source.slice(at).match(/^\{([^{}\\]{1,120})\}/u);if(!text)throw Error('text');at+=text[0].length;return node('mtext',text[1]);
   }
   if(Object.hasOwn(mathSymbols,key))return node('mi',mathSymbols[key]);
   if(Object.hasOwn(mathOperators,key))return node('mo',mathOperators[key]);
   if(mathFunctions.has(key))return '<mi mathvariant="normal">'+key+'</mi>';
   if('{}|%'.includes(key))return node('mo',key);
   throw Error('command');
  }
  const num=source.slice(at).match(/^\d+(?:\.\d+)?/u);if(num){at+=num[0].length;return node('mn',num[0])}
  if(ch&&/\p{L}/u.test(ch)){at++;return node('mi',ch)}
  if(ch&&/[+\-−*/×÷·=<>≤≥≠≈∈∉⊂⊆∪∩→←∞∑∏∫∂∇±∓()\[\]|,.:;!?%′']/u.test(ch)){at++;return node('mo',ch)}
  throw Error('atom');
 }
 function script(depth){skip();if(/^\d(?:\d|\.\d)/u.test(source.slice(at)))throw Error('ambiguous unbraced script');return source[at]==='{'?group(depth):atom(depth+1)}
 function sequence(depth,inside=false){
  if(depth>12)throw Error('depth');const parts=[];
  while(at<source.length){
   skip();if(at>=source.length||inside&&source[at]==='}')break;
   let base=atom(depth),sub='',sup='';skip();
   while(source[at]==='_'||source[at]==='^'){
    const ch=source[at++];if(ch==='_'&&sub||ch==='^'&&sup)throw Error('duplicate script');const value=script(depth);if(ch==='_')sub=value;else sup=value;skip();
   }
   if(sub&&sup)base='<msubsup>'+base+sub+sup+'</msubsup>';else if(sub)base='<msub>'+base+sub+'</msub>';else if(sup)base='<msup>'+base+sup+'</msup>';
   parts.push(base);
  }
  return parts;
 }
 const parts=sequence(0);if(at!==source.length||!parts.length)throw Error('unbalanced');return row(parts);
}
function mathMarkup(source,original,display=false){
 try{
  const math='<math xmlns="http://www.w3.org/1998/Math/MathML" display="'+(display?'block':'inline')+'"><semantics>'+mathBody(source)+'<annotation encoding="application/x-tex">'+escapeText(source)+'</annotation></semantics></math>';
  return display?'<div class="math-display" tabindex="0">'+math+'</div>':'<span class="math-inline">'+math+'</span>';
 }catch{return display?'<div class="math-display math-literal" tabindex="0">'+escapeText(original)+'</div>':'<span class="math-literal">'+escapeText(original)+'</span>'}
}
// Escaped pipes and pipes inside inline code are not column boundaries.
function tableCells(line){
 const raw=line.trim().replace(/^\|/,'').replace(/(?<!\\)\|$/,'');const result=[];let cell='',i=0;
 while(i<raw.length){
  if(raw[i]==='\\'&&raw[i+1]==='|'){cell+='|';i+=2;continue}
  if(raw[i]==='\x60'){const close=raw.indexOf('\x60',i+1);if(close!==-1){cell+=raw.slice(i,close+1);i=close+1;continue}}
  if(raw[i]==='|'){result.push(cell.trim());cell='';i++;continue}
  cell+=raw[i++];
 }
 result.push(cell.trim());return result;
}
function inlineMarkdown(text,targets,depth=0) {
 if(depth>2)return escapeText(text);
 // Ordered alternatives keep literal code and Markdown links inert. Nested
 // emphasis is intentionally bounded; unsupported syntax stays visible.
 const pattern=/\x60([^\x60\n]+)\x60|\\\(([^\n]*?)\\\)|(?<![\\$])\$(?![\s$])([^$\n]+?)(?<![\s\\])\$(?!\$)|\[([^\]\n]+)\]\(([^\s\n)]+)\)|\[([KW]\d+)\]|\*\*(?!\s)([^*\n]+?)(?<!\s)\*\*|__(?!\s)([^_\n]+?)(?<!\s)__|(?<![\w*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)|(?<![\w_])_(?!\s)([^_\n]+?)(?<!\s)_(?![\w_])/gi;
 let out='',from=0;
 for(const match of text.matchAll(pattern)){
  out+=escapeText(text.slice(from,match.index));from=match.index+match[0].length;
  if(match[1]!==undefined)out+='<code>'+escapeText(match[1])+'</code>';
  else if(match[2]!==undefined)out+=mathMarkup(match[2],match[0]);
  else if(match[3]!==undefined)out+=/[\\^_=+*/<>]|^[\p{L}]$/u.test(match[3])?mathMarkup(match[3],match[0]):escapeText(match[0]);
  else if(match[4]!==undefined)out+=escapeText(match[0]);
  else if(match[6]!==undefined){
   const target=targets.get(match[6].toUpperCase());
   out+=target?'<button type="button" class="inline-citation" data-action="show-source" data-id="'+escapeText(target)+'">'+escapeText(match[0])+'</button>':escapeText(match[0]);
  }else if(match[7]!==undefined||match[8]!==undefined)out+='<strong>'+inlineMarkdown(match[7]??match[8],targets,depth+1)+'</strong>';
  else out+='<em>'+inlineMarkdown(match[9]??match[10],targets,depth+1)+'</em>';
 }
 return out+escapeText(text.slice(from));
}
export function renderAssistantMarkdown(value,{targets=new Map(),copyLabel='Copy code',codeLabel='Code'}={}) {
 const lines=String(value??'').replace(/\r\n?/g,'\n').split('\n'),out=[];
 const inline=t=>inlineMarkdown(t,targets);
 const fence=/^\s{0,3}(`{3,}|~{3,})([\w.+#-]{0,24})\s*$/;
 const head=/^\s{0,3}#{1,6}\s+(.+)$/;
 const list=/^\s{0,3}([-+*•]|\d{1,5}[.)])\s+(.+)$/;
 const quote=/^\s{0,3}>\s?(.*)$/;
 const separator=/^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
 const cells=tableCells;
 const tableSeparator=line=>line?.includes('|')&&cells(line).every(c=>/^:?-{3,}:?$/.test(c));
 const mathStart=line=>line.trim().startsWith('$$')?'$$':line.trim().startsWith('\\[')?'\\]':null;
 const startsBlock=(line,next)=>!!mathStart(line)||fence.test(line)||head.test(line)||list.test(line)||quote.test(line)||separator.test(line)||(line.includes('|')&&tableSeparator(next));
 for(let i=0;i<lines.length;){
  const line=lines[i];if(!line.trim()){i++;continue}
  const code=line.match(fence);
  if(code){
   const body=[];i++;
   while(i<lines.length){const close=lines[i].trim();if(close.length>=code[1].length&&[...close].every(c=>c===code[1][0])){i++;break}body.push(lines[i++])}
   out.push('<div class="code-block"><div class="code-toolbar"><span>'+escapeText(code[2]||codeLabel)+'</span><button type="button" class="button small copy-code" data-action="copy-code">'+escapeText(copyLabel)+'</button></div><pre tabindex="0"><code>'+escapeText(body.join('\n'))+'</code></pre></div>');continue;
  }
  const mathEnd=mathStart(line);
  if(mathEnd){
   const first=line.trim(),initial=first.slice(2);let end=i,source='',complete=false;
   if(initial.endsWith(mathEnd)){source=initial.slice(0,-2);complete=true}
   else{
    const parts=[initial];
    for(let j=i+1;j<lines.length&&j-i<=30;j++){
     const next=lines[j];if(fence.test(next)||head.test(next))break;if(next.trim().endsWith(mathEnd)){parts.push(next.trim().slice(0,-2));source=parts.join('\n');end=j;complete=true;break}parts.push(next);
    }
   }
   if(complete){out.push(mathMarkup(source,lines.slice(i,end+1).join('\n'),true));i=end+1;continue}
  }
  const heading=line.match(head);if(heading){out.push('<h3>'+inline(heading[1])+'</h3>');i++;continue}
  if(separator.test(line)){out.push('<hr>');i++;continue}
  if(line.includes('|')&&tableSeparator(lines[i+1])){
   const columns=cells(line),delimiters=cells(lines[i+1]);
   if(columns.length===delimiters.length&&columns.length>1&&columns.length<=12){
    i+=2;const rows=[],align=delimiters.map(c=>c.endsWith(':')?(c.startsWith(':')?'center':'right'):'left'),attrs=index=>align[index]==='left'?'':' class="math-table-'+align[index]+'"';
    while(i<lines.length&&lines[i].includes('|')&&cells(lines[i]).length===columns.length&&!fence.test(lines[i]))rows.push(cells(lines[i++]));
    out.push('<div class="markdown-table" tabindex="0"><table><thead><tr>'+columns.map((c,index)=>'<th scope="col"'+attrs(index)+'>'+inline(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((c,index)=>'<td'+attrs(index)+'>'+inline(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>');continue;
   }
  }
  const item=line.match(list);
  if(item){
   const ordered=/^\d/.test(item[1]),tag=ordered?'ol':'ul',rows=[];let expected=parseInt(item[1],10);
   while(i<lines.length){const next=lines[i].match(list);if(!next||/^\d/.test(next[1])!==ordered)break;const value=parseInt(next[1],10);rows.push('<li'+(ordered&&value!==expected?' value="'+value+'"':'')+'>'+inline(next[2])+'</li>');expected=value+1;i++}
   out.push('<'+tag+(ordered?' start="'+parseInt(item[1],10)+'"':'')+'>'+rows.join('')+'</'+tag+'>');continue;
  }
  if(quote.test(line)){
   const rows=[];while(i<lines.length&&quote.test(lines[i]))rows.push(inline(lines[i++].match(quote)[1]));
   out.push('<blockquote>'+rows.join('<br>')+'</blockquote>');continue;
  }
  const paragraph=[inline(line)];i++;
  while(i<lines.length&&lines[i].trim()&&!startsBlock(lines[i],lines[i+1]))paragraph.push(inline(lines[i++]));
  out.push('<p>'+paragraph.join('<br>')+'</p>');
 }
 return out.join('');
}
