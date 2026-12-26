// Bounds for requests and upstream responses. Never include raw bodies in errors.
export const REQUEST_CHAR_LIMIT=105000;
// Preserve the existing UTF-16 character limit for Vietnamese and other Unicode input.
export const REQUEST_BYTE_LIMIT=REQUEST_CHAR_LIMIT*3;
export const PROVIDER_BYTE_LIMIT=512*1024;
export class BodyError extends Error {
 constructor(status){super(status===413?'Body exceeds limit':'Invalid JSON body');this.status=status;}
}
export async function readBoundedJSON(message,{maxBytes=REQUEST_BYTE_LIMIT,maxChars=Infinity}={}){
 const declared=message.headers.get('content-length');
 if(declared!==null&&/^\d+$/.test(declared)&&Number(declared)>maxBytes) {
   void message.body?.cancel().catch(()=>{});
   throw new BodyError(413);
 }
 if(!message.body)throw new BodyError(400);
 const reader=message.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,raw='';
 try {
  while(true){
   const {done,value}=await reader.read();if(done)break;
   bytes+=value.byteLength;if(bytes>maxBytes)throw new BodyError(413);
   raw+=decoder.decode(value,{stream:true});if(raw.length>maxChars)throw new BodyError(413);
  }
  raw+=decoder.decode();
  if(raw.length>maxChars)throw new BodyError(413);
  return JSON.parse(raw);
 }catch(e){
  // Do not wait for an attacker-controlled stream cancellation promise.
  void reader.cancel().catch(()=>{});
  throw e instanceof BodyError?e:new BodyError(400);
 }finally{reader.releaseLock();}
}

// Best-effort per process only (not a distributed or billing quota).
// Normalize account IDs, cap pending requests and registry size, release in finally.
export function createRateLimiter({windowMs=60000,accountLimit=12,globalLimit=120,accountConcurrent=3,globalConcurrent=24,maxAccounts=1500}={}){
 const accounts=new Map();
 let global={until:0,count:0,active:0};
 return {
  acquire(account,now=Date.now()){
   const key=String(account).toLowerCase();
   if(global.until<=now)global={until:now+windowMs,count:0,active:global.active};
   if(global.count>=globalLimit||global.active>=globalConcurrent)return null;
   for(const [k,s] of accounts)if(s.until<=now&&s.active===0)accounts.delete(k);
   let slot=accounts.get(key);
   if(!slot){
    if(accounts.size>=maxAccounts)return null;
    slot={until:now+windowMs,count:0,active:0};accounts.set(key,slot);
   }else if(slot.until<=now){slot.until=now+windowMs;slot.count=0;}
   if(slot.count>=accountLimit||slot.active>=accountConcurrent)return null;
   slot.count++;slot.active++;global.count++;global.active++;
   let released=false;
   return ()=>{if(released)return;released=true;slot.active--;global.active--;};
  }
 };
}
