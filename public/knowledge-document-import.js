// Local-first browser document adapter. No fetch/upload, no persistence or UI
// mutation. Inputs and excerpts are untrusted; render as text, never markup.
import {chunkDocument} from './knowledge-documents.js';
import {LIMITS,DocumentImportError,fail} from './document-processing/docx-zip.js';
import {parseDocxXml} from './document-processing/docx-xml.js';
export {DocumentImportError,LIMITS as BROWSER_DOCUMENT_LIMITS};
export {retrieveDocumentChunks,documentStudyEvidence,createDocumentStudyPack} from './knowledge-documents.js';
const pdfModule=new URL('./vendor/pdfjs-5.6.205/pdf.min.js',import.meta.url);
const pdfWorker=new URL('./vendor/pdfjs-5.6.205/pdf.worker.min.js',import.meta.url);
const docxWorker=new URL('./document-processing/docx-worker.js',import.meta.url);
const errors=new Set(['DOCUMENT_LIMIT','INVALID_DOCUMENT','UNSAFE_DOCUMENT','NO_EXTRACTABLE_TEXT','EXTRACTOR_UNAVAILABLE','DOCUMENT_TIMEOUT','DOCUMENT_CANCELLED']);
function check(signal){if(signal.aborted)fail(signal.reason==='timeout'?'DOCUMENT_TIMEOUT':'DOCUMENT_CANCELLED');}
function abortable(promise,signal){
 check(signal);
 return new Promise((resolve,reject)=>{
  const abort=()=>reject(new DocumentImportError(signal.reason==='timeout'?'DOCUMENT_TIMEOUT':'DOCUMENT_CANCELLED'));
  signal.addEventListener('abort',abort,{once:true});
  Promise.resolve(promise).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
 });
}
function bytesMatch(bytes,kind){return kind==='pdf'?bytes.length>=5&&[37,80,68,70,45].every((b,i)=>bytes[i]===b):bytes.length>=4&&[80,75,3,4].every((b,i)=>bytes[i]===b);}
function workerFor(url){
 if(typeof Worker!=='function')fail('EXTRACTOR_UNAVAILABLE');
 try{return new Worker(url,{type:'module'});}catch{fail('EXTRACTOR_UNAVAILABLE');}
}
async function docx(buffer,signal){
 const worker=workerFor(docxWorker);
 try{
  const result=await abortable(new Promise((resolve,reject)=>{
   worker.onmessage=e=>e.data?.ok?resolve(e.data):reject(new DocumentImportError(errors.has(e.data?.code)?e.data.code:'INVALID_DOCUMENT'));
   worker.onerror=()=>reject(new DocumentImportError('EXTRACTOR_UNAVAILABLE'));
   worker.postMessage(buffer,[buffer]);
  }),signal);
  check(signal);return parseDocxXml(result);
 }finally{worker.terminate();}
}
async function pdf(buffer,signal){
 let lib;
 try{lib=await abortable(import(pdfModule.href),signal);}catch(e){if(e instanceof DocumentImportError)throw e;fail('EXTRACTOR_UNAVAILABLE');}
 check(signal);if(lib.version!=='5.6.205')fail('EXTRACTOR_UNAVAILABLE');
 const port=workerFor(pdfWorker);let worker,task,passwordRequested=false;
 try{
  // Explicit real worker; no fake-worker fallback, no PDF URL or resource URL.
  worker=lib.PDFWorker.create({port,verbosity:0});
  task=lib.getDocument({data:new Uint8Array(buffer),worker,verbosity:0,stopAtErrors:true,isEvalSupported:false,enableXfa:false,
   useWorkerFetch:false,useWasm:false,useSystemFonts:false,disableFontFace:true,disableRange:true,disableStream:true,disableAutoFetch:true,
   maxImageSize:1,canvasMaxAreaInBytes:1024});
  task.onPassword=()=>{passwordRequested=true;void task.destroy().catch(()=>{});};
  const document=await abortable(task.promise,signal);
  if(document.numPages<1||document.numPages>LIMITS.pages)fail('DOCUMENT_LIMIT');
  const permissions=await abortable(document.getPermissions(),signal);
  if(permissions!==null)fail('UNSAFE_DOCUMENT');
  const blocks=[];let total=0,itemCount=0;
  for(let n=1;n<=document.numPages;n++){
   check(signal);
   const page=await abortable(document.getPage(n),signal),reader=page.streamTextContent({includeMarkedContent:false}).getReader();
   let value='';
   try{
    while(true){
     const {done,value:result}=await abortable(reader.read(),signal);if(done)break;
     for(const item of result.items){
      if(typeof item.str!=='string')continue;
      if(++itemCount>60000)fail('DOCUMENT_LIMIT');
      const text=item.str+(item.hasEOL?'\n':' ');
      total+=text.length;if(total>LIMITS.characters)fail('DOCUMENT_LIMIT');
      value+=text;
     }
    }
   }finally{void reader.cancel().catch(()=>{});reader.releaseLock();page.cleanup();}
   if(value.trim())blocks.push({location:{page:n},text:value.trim()});
  }
  return blocks;
 }catch(e){if(e instanceof DocumentImportError)throw e;if(passwordRequested||e?.name==='PasswordException')fail('UNSAFE_DOCUMENT');fail('INVALID_DOCUMENT');}
 finally{
  // Hard terminate the dedicated worker even if teardown is blocked.
  if(task)void task.destroy().catch(()=>{});
  if(worker)worker.destroy();port.terminate();
 }
}
/**
 * Browser File in -> existing version-1 private document/chunks contract.
 * Caller owns explicit selection, review, persistence and deletion.
 */
export async function importBrowserDocument(file,{signal}={}){
 if(typeof Blob!=='function'||!(file instanceof Blob)||typeof file.name!=='string')fail('INVALID_DOCUMENT');
 if(file.size<1||file.size>LIMITS.bytes)fail('DOCUMENT_LIMIT');
 const name=file.name,kind=name.toLowerCase().match(/\.(pdf|docx)$/u)?.[1];
 if(!kind||name.length>200||/[\\/\x00-\x1f\x7f]/u.test(name)||!name.trim())fail('INVALID_DOCUMENT');
 if(!globalThis.crypto?.subtle||typeof AbortController!=='function')fail('EXTRACTOR_UNAVAILABLE');
 const controller=new AbortController(),onAbort=()=>controller.abort('cancelled');
 if(signal?.aborted)onAbort();else signal?.addEventListener('abort',onAbort,{once:true});
 const timeout=setTimeout(()=>controller.abort('timeout'),LIMITS.timeoutMs),local=controller.signal;
 try{
  const buffer=await abortable(file.arrayBuffer(),local),bytes=new Uint8Array(buffer);
  if(!bytesMatch(bytes,kind))fail('INVALID_DOCUMENT');
  const hash=await abortable(crypto.subtle.digest('SHA-256',bytes),local);
  const id=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  const blocks=await (kind==='pdf'?pdf(buffer,local):docx(buffer,local));
  check(local);if(!blocks.length)fail('NO_EXTRACTABLE_TEXT');
  try{return chunkDocument({id,name,kind,blocks});}catch{fail('DOCUMENT_LIMIT');}
 }catch(e){if(e instanceof DocumentImportError)throw e;fail('INVALID_DOCUMENT');}
 finally{clearTimeout(timeout);signal?.removeEventListener('abort',onAbort);}
}
