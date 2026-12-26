// Shared model contract, deliberately independent of the active index.
import {readBoundedJSON,PROVIDER_BYTE_LIMIT} from '../request-guard.js';
export const EMBEDDING_MODEL='@cf/baai/bge-m3',DIMENSIONS=1024;
export const embeddingText=k=>k.title+' | '+k.category+' | '+k.aliases.join('; ')+' | '+k.text;
export function vectorNorm(v){
 if(!v||v.length!==DIMENSIONS)return 0;
 let n=0;for(let i=0;i<v.length;i++){const x=v[i];if(typeof x!=='number'||!Number.isFinite(x))return 0;n+=x*x}
 return Number.isFinite(n)&&n>0?Math.sqrt(n):0;
}
export async function embedText(texts,account,token,upstream=fetch,timeout=5000){
 if(!Array.isArray(texts)||texts.length<1||texts.length>8||texts.some(s=>typeof s!=='string'||!s.trim()||s.length>3200))throw Error('Invalid embedding input');
 const url='https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+EMBEDDING_MODEL;
 const response=await upstream(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({text:texts}),signal:AbortSignal.timeout(timeout)});
 if(!response.ok)throw Error('Embedding provider status '+response.status);
 const j=await readBoundedJSON(response,{maxBytes:PROVIDER_BYTE_LIMIT});const vectors=j?.result?.data;
 if(j?.success===false||!Array.isArray(vectors)||vectors.length!==texts.length||vectors.some(v=>!vectorNorm(v)))throw Error('Invalid embedding response');
 return vectors;
}
