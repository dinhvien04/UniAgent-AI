import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {extractLocalDocument,DOCUMENT_LIMITS} from '../lib/documents/extract.js';
import {chunkDocument,retrieveDocumentChunks,documentStudyEvidence,createDocumentStudyPack} from '../public/knowledge-documents.js';

const py=process.platform==='linux'&&spawnSync('python3',['-I','-c','import zipfile,resource'],{encoding:'utf8'}).status===0;
const pdfTools=py&&['pdftotext','pdfinfo'].every(name=>spawnSync(name,['-v']).status===0);
const id='a'.repeat(64);
const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
const body=text=>'<w:document xmlns:w="'+w+'"><w:body>'+text+'</w:body></w:document>';
const para=text=>'<w:p><w:r><w:t>'+text+'</w:t></w:r></w:p>';
const zip=(xml,extra={},contentTypes=types)=>{
 const fixture=spawnSync('python3',['-I','-c',`import json,sys,zipfile,io
d=json.load(sys.stdin); o=io.BytesIO()
with zipfile.ZipFile(o,'w',compression=zipfile.ZIP_DEFLATED) as z:
 for k,v in d.items(): z.writestr(k,v)
sys.stdout.buffer.write(o.getvalue())`],{input:JSON.stringify({'[Content_Types].xml':contentTypes,'word/document.xml':xml,...extra}),maxBuffer:13*1024*1024});
 assert.equal(fixture.status,0);return fixture.stdout;
};
const expectCode=(promise,code)=>assert.rejects(promise,e=>e.code===code);
const pdf=(texts)=>{
 // Real, minimal PDF with accurate byte offsets and one page per content stream.
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 const kids=[];
 for(const text of texts){
  const i=objs.length+1; kids.push(i+' 0 R');
  const content=text?'BT /F1 12 Tf 50 700 Td ('+text.replace(/[()\\]/g,'\\$&')+') Tj ET':'';
  objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(i+1)+' 0 R >>','<< /Length '+Buffer.byteLength(content)+' >>\nstream\n'+content+'\nendstream');
 }
 objs[1]='<< /Type /Pages /Count '+texts.length+' /Kids ['+kids.join(' ')+'] >>';
 let out='%PDF-1.4\n';const offsets=[0];
 for(let i=0;i<objs.length;i++){offsets.push(Buffer.byteLength(out));out+=(i+1)+' 0 obj\n'+objs[i]+'\nendobj\n';}
 const xref=Buffer.byteLength(out);out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return Buffer.from(out);
};
test('actual local DOCX: Vietnamese, paragraph provenance, no relationship fetch, no deleted or field content',{skip:!py},async()=>{
 const data=zip(body(para('Tìm kiếm nhị phân chia đôi khoảng tìm kiếm.')+'<w:p><w:r><w:t>Second paragraph.</w:t><w:instrText>SECRET_FIELD</w:instrText></w:r><w:del>'+para('DELETED')+'</w:del></w:p>'),
 {'word/_rels/document.xml.rels':'<Relationships><Relationship TargetMode="External" Target="https://example.invalid/private"/></Relationships>'});
 const result=await extractLocalDocument(data,{name:'lesson.docx'});
 assert.equal(result.private,true);assert.equal(result.chunks.length,2);
 assert.equal(result.chunks[0].text,'Tìm kiếm nhị phân chia đôi khoảng tìm kiếm.');
 assert.deepEqual(result.chunks.map(c=>c.location.paragraph),[1,2]);
 assert.equal(result.chunks[1].text,'Second paragraph.');
 assert.equal((await extractLocalDocument(data,{name:'renamed.docx'})).id,result.id);
});
test('actual local PDF preserves page locations and ignores blank pages',{skip:!pdfTools},async()=>{
 const result=await extractLocalDocument(pdf(['Binary search halves the search space.','','Integral is a different topic.']),{name:'lecture.pdf'});
 assert.deepEqual(result.chunks.map(c=>c.location.page),[1,3]);
 assert.match(result.chunks[0].text,/Binary search/);
 assert.equal(retrieveDocumentChunks(result,'binary search').rows[0].location.page,1);
 await expectCode(extractLocalDocument(pdf(['']),{name:'scan.pdf'}),'NO_EXTRACTABLE_TEXT');
 await expectCode(extractLocalDocument(pdf(Array(101).fill('page')),{name:'long.pdf'}),'DOCUMENT_LIMIT');
});
test('reject MIME/extension spoof, path filenames, oversized bytes and invalid PDF',async()=>{
 await expectCode(extractLocalDocument(Buffer.from('text'),{name:'a.pdf'}),'INVALID_DOCUMENT');
 await expectCode(extractLocalDocument(pdf(['a']),{name:'../a.pdf'}),'INVALID_DOCUMENT');
 await expectCode(extractLocalDocument(Buffer.alloc(DOCUMENT_LIMITS.bytes+1),{name:'a.pdf'}),'DOCUMENT_LIMIT');
 await expectCode(extractLocalDocument(pdf(['a']),{name:'a.docx'}),'INVALID_DOCUMENT');
 if(pdfTools)await expectCode(extractLocalDocument(Buffer.from('%PDF-bogus'),{name:'a.pdf'}),'INVALID_DOCUMENT');
});
test('DOCX rejects ZIP traversal, case collisions, macros, embedded OLE, XML entities and malformed XML',{skip:!py},async()=>{
 for(const extras of [{'../evil':'x'},{'WORD/document.xml':'x'},{'word/vbaProject.bin':'x'},{'word/embeddings/object.bin':'x'},{'word/activeX/a.xml':'x'}])
  await expectCode(extractLocalDocument(zip(body(para('Hello.')),extras),{name:'a.docx'}),'UNSAFE_DOCUMENT');
 await expectCode(extractLocalDocument(zip('<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]>'+body(para('&e;'))),{name:'a.docx'}),'UNSAFE_DOCUMENT');
 await expectCode(extractLocalDocument(zip(body('<w:p>')),{name:'a.docx'}),'INVALID_DOCUMENT');
 await expectCode(extractLocalDocument(zip(body(para('x')),{},types.replace('wordprocessingml.document','wordprocessingml.template')),{name:'a.docx'}),'UNSAFE_DOCUMENT');
});
test('DOCX rejects archive bomb, empty payload and excess paragraph count',{skip:!py},async()=>{
 await expectCode(extractLocalDocument(zip(body(para('a'.repeat(2_000_000)))),{name:'a.docx'}),'DOCUMENT_LIMIT');
 await expectCode(extractLocalDocument(zip(body(para(' '))),{name:'a.docx'}),'NO_EXTRACTABLE_TEXT');
 await expectCode(extractLocalDocument(zip(body(para('x').repeat(4001))),{name:'a.docx'}),'DOCUMENT_LIMIT');
});
test('chunking bounded, contiguous-overlap, NFC, stable IDs and no surrogate splitting',()=>{
 const original=('Tìm kiếm nhị phân 😀 giảm khoảng tìm kiếm. ').repeat(40);
 const document=chunkDocument({id,name:'lecture.pdf',kind:'pdf',blocks:[{location:{page:2},text:original}]},{size:220,overlap:40});
 const text=original.trim().normalize('NFC');
 for(const [i,c] of document.chunks.entries()){
  assert.equal(c.text,text.slice(c.location.start,c.location.end));assert.ok(c.text.length<=220);assert.equal(c.location.page,2);
  assert.ok(!/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/u.test(c.text));assert.ok(c.location.end>c.location.start);
  if(i)assert.ok(c.location.start<=document.chunks[i-1].location.end);
 }
 assert.equal(document.chunks.at(-1).location.end,text.length);
 assert.throws(()=>chunkDocument({id,name:'x.pdf',kind:'pdf',blocks:[{location:{page:1},text:'a'},{location:{page:1},text:'b'}]}),/INVALID/);
 assert.throws(()=>chunkDocument({id,name:'x.pdf',kind:'pdf',blocks:[{location:{page:1},text:'a'.repeat(200001)}]}),/INVALID/);
});
test('private document retrieval refuses unrelated content and source-backed cloze never invents answers',()=>{
 const d=chunkDocument({id,name:'notes.docx',kind:'docx',blocks:[
  {location:{paragraph:1},text:'Tìm kiếm nhị phân là thuật toán chia đôi khoảng tìm kiếm. Không áp dụng cho mảng chưa sắp xếp.'},
  {location:{paragraph:2},text:'Integration is a mathematical process for determining accumulated quantities.'}]});
 const r=retrieveDocumentChunks(d,'tim kiem nhi phan');
 assert.equal(r.rows[0].location.paragraph,1);assert.equal(r.rows.length,1);
 assert.equal(retrieveDocumentChunks(d,'recipe cooking soup').status,'insufficient-evidence');
 assert.equal(documentStudyEvidence(d,{query:'recipe cooking soup'}).status,'insufficient-evidence');
 const pack=createDocumentStudyPack(d);
 assert.equal(pack.status,'supported');assert.ok(pack.questions.length>=1);
 for(const q of pack.questions){const chunk=d.chunks.find(c=>c.id===q.source.chunkId);assert.ok(chunk.text.includes(q.quote));assert.ok(q.quote.includes(q.answer));assert.equal(q.question.replace('____',q.answer),q.quote);}
 assert.equal(pack.requiresConsentForExternalAI,true);assert.equal(pack.untrusted,true);
 assert.equal(createDocumentStudyPack(d,{query:'irrelevant orchid growth'}).status,'insufficient-evidence');
});
test('forged chunk identity, offsets and oversized query fail closed',()=>{
 const doc=chunkDocument({id,name:'x.docx',kind:'docx',blocks:[{location:{paragraph:1},text:'A source paragraph with adequate content.'}]});
 const forged={...doc,chunks:[{...doc.chunks[0],id:'forged'}]};
 assert.throws(()=>retrieveDocumentChunks(forged,'source paragraph'),/INVALID/);
 assert.throws(()=>documentStudyEvidence({...doc,chunks:[{...doc.chunks[0],location:{paragraph:1,start:0,end:999}}]}),/INVALID/);
 assert.throws(()=>documentStudyEvidence(doc,{query:'a'.repeat(2501)}),/INVALID/);
});
test('well-formed PDF is explicitly unavailable on unsupported platform',{skip:process.platform==='linux'&&!pdfTools},async()=>{
 // Cross-platform contract: malformed input validation is platform-independent.
 if(process.platform!=='linux')await expectCode(extractLocalDocument(pdf(['Valid page.']),{name:'a.pdf'}),'EXTRACTOR_UNAVAILABLE');
 else assert.equal((await extractLocalDocument(pdf(['Valid page.']),{name:'a.pdf'})).chunks.length,1);
});
