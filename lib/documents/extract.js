// Explicit local POSIX helper, NOT a Vercel/API handler. No uploads or persistence.
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {chunkDocument} from '../../public/knowledge-documents.js';

export const DOCUMENT_LIMITS=Object.freeze({bytes:10*1024*1024,characters:200000,pages:100,blocks:4000,timeoutMs:16000});
const helper=fileURLToPath(new URL('./extract.py',import.meta.url));
const errors=new Set(['DOCUMENT_LIMIT','INVALID_DOCUMENT','UNSAFE_DOCUMENT','NO_EXTRACTABLE_TEXT','EXTRACTOR_UNAVAILABLE','DOCUMENT_TIMEOUT']);
export class DocumentExtractionError extends Error {
 constructor(code){super(code);this.name='DocumentExtractionError';this.code=code;}
}
const reject=code=>{throw new DocumentExtractionError(code);};
export async function extractLocalDocument(bytes,{name=''}={}){
 if(!(bytes instanceof Uint8Array)||!bytes.byteLength||bytes.byteLength>DOCUMENT_LIMITS.bytes)reject('DOCUMENT_LIMIT');
 if(typeof name!=='string'||name.length>200||/[\\/\x00-\x1f\x7f]/u.test(name))reject('INVALID_DOCUMENT');
 const input=Buffer.from(bytes), ext=name.toLowerCase().match(/\.(pdf|docx)$/u)?.[1];
 if(!ext||!(ext==='pdf'?input.subarray(0,5).equals(Buffer.from('%PDF-')):input.subarray(0,4).equals(Buffer.from([80,75,3,4]))))reject('INVALID_DOCUMENT');
 // Validate malformed inputs consistently on every platform before checking
 // the optional native parser environment.
 if(process.platform!=='linux')reject('EXTRACTOR_UNAVAILABLE');
 const parsed=await new Promise((resolve,rejectPromise)=>{
  const proc=execFile('python3',['-I',helper,ext],{timeout:DOCUMENT_LIMITS.timeoutMs,killSignal:'SIGKILL',maxBuffer:3*1024*1024,
   encoding:'utf8',env:{PATH:process.env.PATH||'/usr/bin:/bin',LANG:'C.UTF-8',LC_ALL:'C.UTF-8'}},(err,stdout)=>{
   if(err){rejectPromise(new DocumentExtractionError(err.code==='ENOENT'?'EXTRACTOR_UNAVAILABLE':err.killed?'DOCUMENT_TIMEOUT':'INVALID_DOCUMENT'));return;}
   try{resolve(JSON.parse(stdout));}catch{rejectPromise(new DocumentExtractionError('INVALID_DOCUMENT'));}
  });
  proc.stdin.on('error',()=>{});proc.stdin.end(input);
 });
 if(parsed?.error)reject(errors.has(parsed.error)?parsed.error:'INVALID_DOCUMENT');
 if(!Array.isArray(parsed?.blocks)||!parsed.blocks.length||parsed.blocks.length>DOCUMENT_LIMITS.blocks)reject('INVALID_DOCUMENT');
 const id=createHash('sha256').update(input).digest('hex');
 return chunkDocument({id,name,kind:ext,blocks:parsed.blocks});
}
