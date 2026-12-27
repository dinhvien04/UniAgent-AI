import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {deflateRawSync} from 'node:zlib';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {crc32,extractDocxXml} from '../public/document-processing/docx-zip.js';
const require=createRequire(import.meta.url);
let chromium;
try{({chromium}=require(process.env.UNIAGENT_PLAYWRIGHT_MODULE||'playwright'));}catch{}
const executable=process.env.UNIAGENT_CHROMIUM||['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser'].find(existsSync);
const canBrowser=!!(chromium&&executable);
const root=new URL('../public/',import.meta.url);
const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
const para=s=>'<w:p><w:r><w:t>'+s+'</w:t></w:r></w:p>';
const body=s=>'<w:document xmlns:w="'+w+'"><w:body>'+s+'</w:body></w:document>';
function zip(xml,extras=[],ct=types){
 const entries=[['[Content_Types].xml',ct],['word/document.xml',xml],...extras],parts=[],central=[];let offset=0;
 for(const [name,text] of entries){
  const file=Buffer.from(name),raw=Buffer.from(text),data=deflateRawSync(raw),crc=crc32(raw);
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);local.writeUInt16LE(8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(file.length,26);
  const cd=Buffer.alloc(46);cd.writeUInt32LE(0x02014b50);cd.writeUInt16LE(20,4);cd.writeUInt16LE(20,6);cd.writeUInt16LE(0x800,8);cd.writeUInt16LE(8,10);cd.writeUInt32LE(crc,16);cd.writeUInt32LE(data.length,20);cd.writeUInt32LE(raw.length,24);cd.writeUInt16LE(file.length,28);cd.writeUInt32LE(offset,42);
  parts.push(local,file,data);central.push(cd,file);offset+=local.length+file.length+data.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(central.reduce((n,x)=>n+x.length,0),12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...parts,...central,end]);
}
function pdf(texts,action=false){
 const objs=['<< /Type /Catalog /Pages 2 0 R '+(action?'/OpenAction << /S /JavaScript /JS (app.alert\\(123\\)) >>':'')+' >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'],kids=[];
 for(const text of texts){const i=objs.length+1; kids.push(i+' 0 R');const stream=text?'BT /F1 12 Tf 50 700 Td ('+text.replace(/[()\\]/g,'\\$&')+') Tj ET':'';
  objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(i+1)+' 0 R >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream');}
 objs[1]='<< /Type /Pages /Count '+texts.length+' /Kids [ '+kids.join(' ')+' ] >>';
 return pdfObjects(objs);
}
function pdfObjects(objs){
 let out='%PDF-1.4\n';const offsets=[0];
 for(const [i,obj] of objs.entries()){offsets.push(Buffer.byteLength(out));out+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
 const xref=Buffer.byteLength(out);out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return Buffer.from(out);
}
function unicodePdf(text){
 const chars=[...new Set(text)],hex=n=>n.toString(16).padStart(2,'0');
 const encoded=[...text].map(c=>hex(chars.indexOf(c)+32)).join('');
 const mapping=chars.map((c,i)=>'<'+hex(i+32)+'> <'+c.charCodeAt(0).toString(16).padStart(4,'0')+'>').join('\n');
 const cmap='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /UniTest def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n'+chars.length+' beginbfchar\n'+mapping+'\nendbfchar\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
 const stream='BT /F1 12 Tf 50 700 Td <'+encoded+'> Tj ET';
 const object=s=>'<< /Length '+Buffer.byteLength(s)+' >>\nstream\n'+s+'\nendstream';
 return pdfObjects(['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [4 0 R] >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /ToUnicode 6 0 R >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>',object(stream),object(cmap)]);
}
test('pinned official PDF.js assets are byte-identical to npm distribution',async()=>{
 const expected={'pdf.min.js':'2221020ea508479dcc1221f36f2731656339230097c69ba1f78802832c0ad685','pdf.worker.min.js':'51a2fd1ea47f1a9b0814e65e0c336c739c54957795ee774e8f93cb81e8028dd1',LICENSE:'0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594'};
 for(const [name,sha] of Object.entries(expected))assert.equal(createHash('sha256').update(await readFile(new URL('vendor/pdfjs-5.6.205/'+name,root))).digest('hex'),sha);
});
test('DOCX ZIP parser: real deflate, CRC mismatch, traversal, duplicate, macro, bomb and invalid bytes',async()=>{
 const good=zip(body(para('Tiếng Việt')));
 assert.match((await extractDocxXml(good)).main,/Tiếng Việt/);
 const crc=Buffer.from(good);crc[14]^=1;
 await assert.rejects(extractDocxXml(crc),/INVALID_DOCUMENT/);
 for(const file of ['../evil','WORD/document.xml','word/vbaProject.bin','word/embeddings/a.bin','word/activeX/a.xml'])await assert.rejects(extractDocxXml(zip(body(para('x')),[[file,'x']])),/UNSAFE_DOCUMENT/,file);
 await assert.rejects(extractDocxXml(zip(body(para('a'.repeat(2_000_000))))),/DOCUMENT_LIMIT/);
 await assert.rejects(extractDocxXml(zip('<!DOCTYPE x [<!ENTITY e SYSTEM "https://example.invalid">]>'+body(para('&e;')))),/UNSAFE_DOCUMENT/);
 await assert.rejects(extractDocxXml(good.subarray(0,-4)),/INVALID_DOCUMENT/);
});
test('real Chromium browser under production CSP: PDF and DOCX local import, retrieval, malicious input and cancellation',{skip:!canBrowser,timeout:60000},async()=>{
 const requests=[],external=[],messages=[],csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   requests.push({path,method:req.method});
   res.setHeader('Content-Security-Policy',csp);res.setHeader('X-Content-Type-Options','nosniff');
   if(path==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Document browser regression</title>');return;}
   if(!/^\/(?:knowledge-document(?:s|-import)\.js|document-processing\/[a-z-]+\.js|vendor\/pdfjs-5\.6\.205\/pdf(?:\.worker)?\.min\.js)$/.test(path)){res.writeHead(404);res.end();return;}
   res.setHeader('Content-Type','text/javascript');res.end(await readFile(new URL('.'+path,root)));
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:executable,headless:true,args:['--no-sandbox']});
  const context=await browser.newContext();
  await context.route('**/*',route=>{if(!route.request().url().startsWith(origin+'/')){external.push(route.request().url());return route.abort();}return route.continue();});
  const page=await context.newPage();
  page.on('dialog',d=>{messages.push('dialog');void d.dismiss();});
  page.on('pageerror',e=>messages.push(e.message));
  await page.goto(origin);
  async function run(bytes,name,abort=false){
   return page.evaluate(async({bytes,name,abort})=>{
    const {importBrowserDocument}=await import('/knowledge-document-import.js');
    const {retrieveDocumentChunks,createDocumentStudyPack}=await import('/knowledge-documents.js');
    const file=new File([Uint8Array.from(bytes)],name),controller=new AbortController();
    if(abort)controller.abort();
    try{const document=await importBrowserDocument(file,{signal:controller.signal});return {document,search:retrieveDocumentChunks(document,'tim kiem nhi phan'),study:createDocumentStudyPack(document)};}
    catch(error){return {error:error.code};}
   },{bytes:Array.from(bytes),name,abort});
  }
  const docx=zip(body(para('Tìm kiếm nhị phân là quá trình chia đôi khoảng tìm kiếm. &#60;script&#62;alert(1)&#60;/script&#62;')+
   '<w:p><w:r><w:t>Second paragraph.</w:t><w:instrText>FIELD_SECRET</w:instrText></w:r></w:p>'),
   [['word/_rels/document.xml.rels','<Relationships><Relationship TargetMode="External" Target="https://example.invalid/private"/></Relationships>']]);
  const d=await run(docx,'lecture.docx');assert.ok(d.document,JSON.stringify(d));assert.deepEqual(d.document.chunks.map(c=>c.location.paragraph),[1,2]);
  assert.match(d.document.chunks[0].text,/<script>alert\(1\)<\/script>/);assert.ok(!d.document.chunks[1].text.includes('FIELD_SECRET'));
  assert.equal(d.search.rows[0].location.paragraph,1);assert.equal(d.study.untrusted,true);
  const p=await run(pdf(['Binary search halves the search space.','','Integral is another topic.'],true),'lesson.pdf');
  assert.ok(p.document,JSON.stringify(p));assert.deepEqual(p.document.chunks.map(c=>c.location.page),[1,3]);assert.match(p.document.chunks[0].text,/Binary search/);
  const sectionDoc=await run(zip(body('<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Algorithms</w:t></w:r></w:p>'+para('Tìm kiếm nhị phân chia đôi phạm vi.'))),'sections.docx');
  assert.equal(sectionDoc.document?.chunks[1]?.location.section?.title,'Algorithms');
  assert.equal(sectionDoc.search.rows[0].source.location.section.paragraph,1);
  const sectionPdf=await run(pdf(['Chapter 1 Binary search','Binary search halves the search space.']),'sections.pdf');
  assert.equal(sectionPdf.document?.chunks[1]?.location.section?.page,1);
  assert.equal(sectionPdf.document?.chunks[1]?.location.page,2);
  const viPdf=await run(unicodePdf('Tìm kiếm nhị phân chia đôi phạm vi.'),'vi.pdf');
  assert.match(viPdf.document?.chunks[0]?.text||'',/Tìm kiếm nhị phân chia đôi phạm vi/,JSON.stringify(viPdf));
  for(const [bytes,name,code] of [[Buffer.from('bad'),'bad.pdf','INVALID_DOCUMENT'],[pdf(['x']),'spoof.docx','INVALID_DOCUMENT'],[Buffer.from('%PDF-bogus'),'broken.pdf','INVALID_DOCUMENT'],[pdf(['']),'scan.pdf','NO_EXTRACTABLE_TEXT'],[pdf(Array(101).fill('x')),'large.pdf','DOCUMENT_LIMIT'],[zip(body(para('x')),[['../evil','x']]),'traversal.docx','UNSAFE_DOCUMENT'],[zip('<!DOCTYPE x [<!ENTITY y SYSTEM "https://example.invalid/private">]>'+body(para('&y;'))),'xxe.docx','UNSAFE_DOCUMENT'],[zip(body('<w:p>')),'broken.docx','INVALID_DOCUMENT'],[zip(body(para('a'.repeat(2_000_000)))),'bomb.docx','DOCUMENT_LIMIT']]){
   assert.equal((await run(bytes,name)).error,code,name);
  }
  assert.equal((await run(docx,'cancel.docx',true)).error,'DOCUMENT_CANCELLED');
  const mid=await page.evaluate(async bytes=>{const {importBrowserDocument}=await import('/knowledge-document-import.js');const controller=new AbortController();const p=importBrowserDocument(new File([Uint8Array.from(bytes)],'cancel.pdf'),{signal:controller.signal});setTimeout(()=>controller.abort(),1);try{await p;return 'unexpected success';}catch(e){return e.code;}},Array.from(pdf(Array(50).fill('Page text.'))));
  assert.equal(mid,'DOCUMENT_CANCELLED');
  const oversized=await page.evaluate(async()=>{const {importBrowserDocument}=await import('/knowledge-document-import.js');try{await importBrowserDocument(new File([new Uint8Array(10*1024*1024+1)],'big.pdf'));}catch(e){return e.code;}});
  assert.equal(oversized,'DOCUMENT_LIMIT');
  assert.deepEqual(external,[]);assert.deepEqual(messages,[]);
  assert.ok(requests.some(r=>r.path.endsWith('pdf.worker.min.js')));
  assert.ok(requests.some(r=>r.path.endsWith('docx-worker.js')));
  assert.ok(requests.every(r=>r.method==='GET'&&!r.path.startsWith('/api/')));
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
