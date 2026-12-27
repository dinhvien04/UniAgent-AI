// DOMParser produces a detached XML document. Never attach document nodes to UI.
import {LIMITS,fail} from './docx-zip.js';
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',CT='http://schemas.openxmlformats.org/package/2006/content-types';
const mainType='application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
function xml(text){
 if(typeof text!=='string'||text.length>LIMITS.xml)fail('DOCUMENT_LIMIT');
 if(text.includes('\x00')||/<!\s*(?:DOCTYPE|ENTITY)/iu.test(text))fail('UNSAFE_DOCUMENT');
 if(typeof DOMParser!=='function')fail('EXTRACTOR_UNAVAILABLE');
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.getElementsByTagNameNS('*','parsererror').length||doc.doctype||!doc.documentElement)fail('INVALID_DOCUMENT');
 // Bounded depth/node traversal; browser parsing itself is bounded by XML bytes.
 const stack=[[doc.documentElement,0]];let count=0;
 while(stack.length){
  const [el,depth]=stack.pop();
  if(depth>64||++count>100000)fail('DOCUMENT_LIMIT');
  for(let c=el.lastElementChild;c;c=c.previousElementSibling)stack.push([c,depth+1]);
 }
 return doc.documentElement;
}
export function parseDocxXml({types,main}){
 const t=xml(types);
 if(t.namespaceURI!==CT||t.localName!=='Types')fail('INVALID_DOCUMENT');
 const overrides=[...t.children].filter(x=>x.namespaceURI===CT&&x.localName==='Override'&&x.getAttribute('PartName')==='/word/document.xml');
 if(overrides.length!==1||overrides[0].getAttribute('ContentType')!==mainType||[...t.children].some(x=>/macroEnabled|vbaProject|oleObject|activeX/i.test(x.getAttribute('ContentType')||'')))fail('UNSAFE_DOCUMENT');
 const doc=xml(main);
 if(doc.namespaceURI!==W||doc.localName!=='document')fail('INVALID_DOCUMENT');
 const bodies=[...doc.children].filter(x=>x.namespaceURI===W&&x.localName==='body');
 if(bodies.length!==1)fail('INVALID_DOCUMENT');
 const allowed=new Set(['body','tbl','tr','tc','sdt','sdtContent','ins']);
 const blocks=[];let paragraph=0,total=0;
 function text(p){
  const parts=[];
  function walk(el,root=false){
   if(el.namespaceURI!==W||['del','drawing','object','pict','txbxContent','instrText','fldSimple'].includes(el.localName)||el.localName==='p'&&!root)return;
   if(el.localName==='t')parts.push(el.textContent);
   else if(el.localName==='tab')parts.push('\t');
   else if(['br','cr'].includes(el.localName))parts.push('\n');
   else for(const child of el.children)walk(child);
  }
  walk(p,true);return parts.join('').trim();
 }
 function visit(el){
  if(el.namespaceURI!==W)return;
  if(el.localName==='p'){
   if(++paragraph>LIMITS.blocks)fail('DOCUMENT_LIMIT');
   const value=text(el);total+=value.length;
   if(total>LIMITS.characters)fail('DOCUMENT_LIMIT');
   if(value){
    // Explicit standard Heading1..9 paragraph style or outline level.
    // Custom styles are not resolved; no external relationships opened.
    const props=[...el.children].find(c=>c.namespaceURI===W&&c.localName==='pPr');
    const style=[...(props?.children||[])].find(c=>c.namespaceURI===W&&c.localName==='pStyle')?.getAttributeNS(W,'val');
    const outline=[...(props?.children||[])].find(c=>c.namespaceURI===W&&c.localName==='outlineLvl')?.getAttributeNS(W,'val');
    const heading=value.length<=160&&!/[\x00-\x1f\x7f]/u.test(value)&&(/^Heading[1-9]$/i.test(style||'')||/^[0-8]$/.test(outline||''));
    blocks.push({location:{paragraph},text:value,...(heading?{heading:true}:{})});
   }
  }else if(allowed.has(el.localName))for(const child of el.children)visit(child);
 }
 visit(bodies[0]);return blocks;
}
