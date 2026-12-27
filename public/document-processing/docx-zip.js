// Strict, bounded ZIP reader for the two required DOCX XML parts only.
// No extraction to disk, no arbitrary paths, never opens relationships.
export const LIMITS=Object.freeze({bytes:10*1024*1024,xml:4*1024*1024,expanded:32*1024*1024,entries:256,characters:200000,blocks:4000,pages:100,timeoutMs:16000});
export class DocumentImportError extends Error{
 constructor(code){super(code);this.name='DocumentImportError';this.code=code;}
}
export const fail=code=>{throw new DocumentImportError(code);};
const require=(condition,code='INVALID_DOCUMENT')=>{if(!condition)fail(code);};
const decoder=new TextDecoder('utf-8',{fatal:true});
const decode=bytes=>{try{return decoder.decode(bytes);}catch{fail('INVALID_DOCUMENT');}};
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let bit=0;bit<8;bit++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
export function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function zipEntries(bytes){
 require(bytes instanceof Uint8Array&&bytes.length>=22&&bytes.length<=LIMITS.bytes,'DOCUMENT_LIMIT');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 let e=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){e=i;break;}
 require(e>=0);require(u16(e+4)===0&&u16(e+6)===0&&u16(e+8)===u16(e+10),'UNSAFE_DOCUMENT');
 const count=u16(e+10),central=u32(e+16),size=u32(e+12);
 require(count>0&&count<=LIMITS.entries,'DOCUMENT_LIMIT');require(central+size===e);
 const entries=new Map(),ranges=[];let p=central,total=0;
 for(let i=0;i<count;i++){
  require(p+46<=e&&u32(p)===0x02014b50);
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),length=u32(p+24),n=u16(p+28),extra=u16(p+30),comment=u16(p+32),local=u32(p+42);
  require(n>0&&n<=512&&p+46+n+extra+comment<=e&&u16(p+34)===0);
  // Allow only UTF-8, data descriptor, and deflate compression-level bits.
  require(!(flags&~0x080e)&&[0,8].includes(method),'UNSAFE_DOCUMENT');
  const nameBytes=bytes.subarray(p+46,p+46+n);
  require((flags&0x800)||nameBytes.every(x=>x<128),'UNSAFE_DOCUMENT');
  const name=decode(nameBytes),key=name.normalize('NFC').toLowerCase();
  require(!/[\\:\x00-\x1f\x7f]/u.test(name)&&!name.startsWith('/')&&!name.split('/').some((s,j,a)=>s==='..'||s==='.'||!s&&j<a.length-1)&&!entries.has(key),'UNSAFE_DOCUMENT');
  const mode=u32(p+38)>>>16;
  require((mode&0xf000)!==0xa000&&!/(?:^|\/)(?:vbaproject\.bin|embeddings|activex)(?:\/|$)/i.test(key),'UNSAFE_DOCUMENT');
  total+=length;require(total<=LIMITS.expanded&&length<=LIMITS.expanded&&(length<=1_000_000||length<=Math.max(1,compressed)*200),'DOCUMENT_LIMIT');
  require(local+30<=central&&u32(local)===0x04034b50&&u16(local+6)===flags&&u16(local+8)===method);
  const ln=u16(local+26),le=u16(local+28),start=local+30+ln+le,end=start+compressed;
  require(ln===n&&start<=central&&end<=central&&nameBytes.every((x,j)=>x===bytes[local+30+j]));
  let finish=end;
  if(flags&8){
   // Data descriptor may have an optional signature. Reject mismatched sizes/CRC.
   if(end+4<=central&&u32(end)===0x08074b50)finish+=4;
   require(finish+12<=central&&u32(finish)===crc&&u32(finish+4)===compressed&&u32(finish+8)===length);finish+=12;
  }else require(u32(local+14)===crc&&u32(local+18)===compressed&&u32(local+22)===length);
  require(method!==0||compressed===length);
  entries.set(key,{name,method,crc,compressed,length,start,end});
  ranges.push([local,finish]);p+=46+n+extra+comment;
 }
 require(p===e);ranges.sort((a,b)=>a[0]-b[0]);
 // Forbid overlapping entries or concealed data between local records.
 require(ranges[0][0]===0&&ranges.at(-1)[1]===central&&ranges.every((r,i)=>i===0||r[0]===ranges[i-1][1]),'UNSAFE_DOCUMENT');
 return entries;
}
async function readEntry(bytes,entry){
 require(entry&&entry.length<=LIMITS.xml,'DOCUMENT_LIMIT');
 const compressed=bytes.subarray(entry.start,entry.end);
 let raw;
 if(entry.method===0)raw=compressed;
 else{
  if(typeof DecompressionStream!=='function')fail('EXTRACTOR_UNAVAILABLE');
  let decompress;
  try{decompress=new DecompressionStream('deflate-raw');}catch{fail('EXTRACTOR_UNAVAILABLE');}
  const reader=new Blob([compressed]).stream().pipeThrough(decompress).getReader();
  const output=new Uint8Array(entry.length);let size=0;
  try{
   while(true){const {done,value}=await reader.read();if(done)break;
    if(size+value.length>entry.length||size+value.length>LIMITS.xml){await reader.cancel().catch(()=>{});fail('DOCUMENT_LIMIT');}
    output.set(value,size);size+=value.length;
   }
  }finally{reader.releaseLock();}
  require(size===entry.length);raw=output;
 }
 require(raw.length===entry.length&&crc32(raw)===entry.crc);
 const xml=decode(raw);
 require(!xml.includes('\x00')&&!/<!\s*(?:DOCTYPE|ENTITY)/iu.test(xml),'UNSAFE_DOCUMENT');
 return xml;
}
export async function extractDocxXml(bytes){
 const entries=zipEntries(bytes),types=entries.get('[content_types].xml'),main=entries.get('word/document.xml');
 require(types&&main);
 return {types:await readEntry(bytes,types),main:await readEntry(bytes,main)};
}
