// Best-effort warm-instance protection, not a distributed quota. A provider
// denial never caches a successful answer or grants a new reservation.
export function createProviderBackoff({now=Date.now,maxEntries=128}={}){
 const entries=new Map();
 const key=(account,model,kind)=>JSON.stringify([account.toLowerCase(),model,kind]);
 const daily=account=>key(account,'','daily');
 function getEntry(k,time){
  const entry=entries.get(k);
  if(entry&&entry.until<=time){entries.delete(k);return null}
  return entry??null;
 }
 return {
  get(account,model,kind){
   const time=now(),entry=getEntry(daily(account),time)??getEntry(key(account,model,kind),time);
   return entry?{status:429,body:{...entry.body},retryAfter:Math.ceil((entry.until-time)/1000)}:null;
  },
  record(account,model,kind,failure){
   if(failure.status!==429||!Number.isFinite(failure.retryAfter)||failure.retryAfter<=0)return;
   const time=now(),k=failure.body.code==='AI_PROVIDER_DAILY_LIMIT'?daily(account):key(account,model,kind);
   const until=time+Math.min(86400,Math.ceil(failure.retryAfter))*1000;
   const previous=getEntry(k,time);
   if(previous&&previous.until>=until)return;
   for(const [id,entry] of entries)if(entry.until<=time)entries.delete(id);
   if(!entries.has(k)&&entries.size>=maxEntries)entries.delete(entries.keys().next().value);
   entries.set(k,{until,body:{...failure.body}});
  }
 };
}
// Separate injected transports in tests; production uses the stable fetch.
const stores=new WeakMap();
export function providerBackoffFor(transport){
 let store=stores.get(transport);
 if(!store){store=createProviderBackoff();stores.set(transport,store)}
 return store;
}
