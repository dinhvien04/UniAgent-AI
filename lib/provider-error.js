// Workers AI documented codes: https://developers.cloudflare.com/workers-ai/platform/errors/
// Never expose provider message text, response bodies, account identifiers or headers.
import {readBoundedJSON} from './request-guard.js';

const DEFAULT_RETRY=60, MAX_RETRY=86400;
const utcReset=now=>Math.ceil((86400000-now%86400000)/1000);
export function retrySeconds(value,now=Date.now()){
 if(typeof value!=='string')return null;
 const text=value.trim();
 let seconds;
 if(/^\d{1,8}$/.test(text))seconds=Number(text);
 else if(/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(text))seconds=Math.ceil((Date.parse(text)-now)/1000);
 else return null;
 return Number.isFinite(seconds)&&seconds>=0?Math.max(1,Math.min(MAX_RETRY,seconds)):null;
}
function documentedCode(data){
 // REST errors[] and OpenAI-compatible error.code both occur. Only interpret
 // documented codes, not arbitrary numbers in free-form provider messages.
 const candidates=[data?.error?.code,data?.code,...[data?.errors,data?.error?.errors].flatMap(list=>Array.isArray(list)?list.slice(0,8).map(e=>e?.code):[])];
 if(candidates.some(c=>c===3036||c==='3036'))return 3036;
 if(candidates.some(c=>c===3040||c==='3040'))return 3040;
 if(candidates.includes('rate_limit_exceeded'))return 'rate_limit_exceeded';
 return null;
}
export async function classifyProviderError(response,now=Date.now()){
 const status=response.status;
 if(status!==429){
  void response.body?.cancel().catch(()=>{});
  return {status:502,body:{error:status===401||status===403?'Cloudflare refused the token or model. Check permissions and plan.':'Cloudflare could not complete the request. Try again.',code:'AI_UNAVAILABLE'}};
 }
 let payload;
 try{payload=await readBoundedJSON(response,{maxBytes:16384,maxChars:16384})}catch{/* unknown cause; no unbounded reads or raw text */}
 const providerCode=documentedCode(payload);
 const upstreamRetry=retrySeconds(response.headers.get('Retry-After'),now);
 if(providerCode===3036)return {status:429,retryAfter:Math.max(utcReset(now),upstreamRetry??0),body:{error:'Cloudflare daily AI allocation exhausted. Try again after the UTC daily reset.',code:'AI_PROVIDER_DAILY_LIMIT',providerCode}};
 if(providerCode===3040)return {status:429,retryAfter:upstreamRetry??DEFAULT_RETRY,body:{error:'Cloudflare AI capacity is temporarily unavailable. Try again later.',code:'AI_PROVIDER_CAPACITY',providerCode}};
 if(providerCode==='rate_limit_exceeded')return {status:429,retryAfter:upstreamRetry??DEFAULT_RETRY,body:{error:'Cloudflare reported an AI request-rate limit. Try again later.',code:'AI_PROVIDER_RATE_LIMIT'}};
 return {status:429,retryAfter:upstreamRetry??DEFAULT_RETRY,body:{error:'Cloudflare rejected the AI request with HTTP 429. The specific limit is unknown; try again later.',code:'AI_PROVIDER_LIMIT_UNKNOWN'}};
}
