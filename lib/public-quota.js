// Public AI uses a shared, atomic budget, not the per-instance rate limiter alone.
// Only pseudonymous client buckets and counters are stored; no prompts or workspace data.
import {createHmac,createHash} from 'node:crypto';
import {isIP} from 'node:net';
import {readBoundedJSON} from './request-guard.js';

const bounded=(value,fallback,min,max)=>/^\d+$/.test(value??'')?Math.max(min,Math.min(max,Number(value))):fallback;
export function publicQuotaConfig(env){
 if(env.UNIAGENT_PUBLIC_AI==='0')return null;
 const worker=env.UNIAGENT_QUOTA_WORKER_URL!==undefined||env.UNIAGENT_QUOTA_WORKER_TOKEN!==undefined;
 const url=worker?env.UNIAGENT_QUOTA_WORKER_URL:env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL;
 const token=worker?env.UNIAGENT_QUOTA_WORKER_TOKEN:env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN;
 try{
  const endpoint=new URL(url);
  if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.port||endpoint.search||endpoint.hash||typeof token!=='string')return null;
  if(worker?(!endpoint.hostname.endsWith('.workers.dev')||endpoint.pathname!=='/reserve'||!/^[a-f0-9]{64}$/.test(token)):(!endpoint.hostname.endsWith('.upstash.io')||endpoint.pathname!=='/'||token.length<15))return null;
  return {url:endpoint.href,token,...(worker?{backend:'cloudflare'}:{}),
   minute:bounded(env.UNIAGENT_PUBLIC_IP_MINUTE_CALLS,8,2,30),
   day:bounded(env.UNIAGENT_PUBLIC_IP_DAILY_CALLS,24,2,100),
   global:bounded(env.UNIAGENT_PUBLIC_DAILY_CALLS,240,2,2000)};
 }catch{return null}
}
export function publicClient(request,env,quota){
 // Vercel overwrites x-vercel-forwarded-for at its ingress. Never trust arbitrary
 // X-Forwarded-For, body/session IDs, or local-development headers.
 let ip=env.VERCEL==='1'?request.headers.get('x-vercel-forwarded-for')?.trim():'';
 if(!isIP(ip||''))ip='unknown';
 else if(isIP(ip)===6){
  // Canonicalize and bucket IPv6 by /64 to limit privacy-address rotation.
  const canonical=new URL('http://['+ip+']/').hostname.slice(1,-1);
  const [left,right]=canonical.split('::');
  const a=left?left.split(':'):[],b=right?right.split(':'):[];
  const parts=right===undefined?a:[...a,...Array(8-a.length-b.length).fill('0'),...b];
  ip=parts[0]==='0'&&parts[1]==='0'&&parts[2]==='0'&&parts[3]==='0'&&parts[4]==='0'&&parts[5]==='ffff'?
   [parseInt(parts[6],16)>>8,parseInt(parts[6],16)&255,parseInt(parts[7],16)>>8,parseInt(parts[7],16)&255].join('.'):
   parts.slice(0,4).join(':')+'::/64';
 }
 return createHmac('sha256',quota.token).update(ip).digest('hex').slice(0,32);
}
// Atomic check AND reservation. Reserve before inference; never refund ambiguous
// timeouts. Fixed UTC windows, keys expire. Redis executes this as one script.
export const RESERVE_SCRIPT=`local units = tonumber(ARGV[1])
for i = 1, 3 do
 local current = tonumber(redis.call('GET', KEYS[i]) or '0')
 if current + units > tonumber(ARGV[i+1]) then return i end
end
for i = 1, 3 do
 redis.call('INCRBY', KEYS[i], units)
 redis.call('EXPIRE', KEYS[i], tonumber(ARGV[i+4]))
end
return 0`;

export async function reservePublicQuota(quota,account,client,units,upstream=fetch,now=Date.now()){
 // Account-wide global budget shared by all deployments/instances using the store.
 const namespace=createHash('sha256').update(account.toLowerCase()).digest('hex').slice(0,16);
 const ns='uniagent:public:v1:'+namespace;
 const minute=Math.floor(now/60000),day=Math.floor(now/86400000);
 const resetMinute=Math.ceil((60000-now%60000)/1000),resetDay=Math.ceil((86400000-now%86400000)/1000);
 const keys=[ns+':ip:'+client+':m:'+minute,ns+':ip:'+client+':d:'+day,ns+':global:d:'+day];
 const args=quota.backend==='cloudflare'?{namespace,client,units,minute:quota.minute,day:quota.day,global:quota.global}:
  ['EVAL',RESERVE_SCRIPT,3,...keys,units,quota.minute,quota.day,quota.global,resetMinute+60,resetDay+60,resetDay+60];
 try{
  const res=await upstream(quota.url,{method:'POST',headers:{Authorization:'Bearer '+quota.token,'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(2500)});
  if(!res.ok){void res.body?.cancel().catch(()=>{});return {status:503}}
  const data=await readBoundedJSON(res,{maxBytes:4096});
  if(data?.result===0)return {status:200};
  if([1,2,3].includes(data?.result))return {status:429,scope:['','minute','client-day','global-day'][data.result],retryAfter:data.result===1?resetMinute:resetDay};
 }catch{/* fail closed; never retry a possibly committed reservation */}
 return {status:503};
}
