// Regenerate only public academic-note vectors. This script uses Cloudflare quota.
// Never runs during normal build or deploy. Existing server-only credentials suffice.
import {createHash} from 'node:crypto';
import {mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {KNOWLEDGE} from '../public/knowledge.js';
const account=process.env.CF_ACCOUNT_ID,token=process.env.CF_AI_TOKEN;
if(!/^[a-f0-9]{32}$/i.test(account||'')||!token)throw Error('Set CF_ACCOUNT_ID and CF_AI_TOKEN securely before running.');
const model='@cf/baai/bge-m3',dimensions=1024;
const dest=fileURLToPath(new URL('../lib/vectors/',import.meta.url));
const stage=join(dirname(dest),'vectors-stage-'+process.pid);
const encode=k=>k.title+' | '+k.category+' | '+k.aliases.join('; ')+' | '+k.text;
const hash=s=>createHash('sha256').update(s).digest('hex');
await mkdir(stage,{recursive:false});
try{
 const names=[];
 for(let offset=0;offset<KNOWLEDGE.length;offset+=24){
  const notes=KNOWLEDGE.slice(offset,offset+24),texts=notes.map(encode);
  const res=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+model,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({text:texts}),signal:AbortSignal.timeout(60000)});
  if(!res.ok)throw Error('Embedding provider status '+res.status);
  const j=await res.json(),vs=j.result?.data;
  if(j.success===false||!Array.isArray(vs)||vs.length!==notes.length)throw Error('Invalid batch response');
  const buf=Buffer.alloc(notes.length*dimensions);
  vs.forEach((v,i)=>{if(!Array.isArray(v)||v.length!==dimensions||v.some(x=>!Number.isFinite(x)))throw Error('Invalid dimensions or value');const max=Math.max(...v.map(Math.abs));if(!max)throw Error('Zero vector');v.forEach((x,k)=>buf.writeInt8(Math.round(127*x/max),i*dimensions+k));});
  const name='shard-'+String(names.length).padStart(2,'0')+'-'+hash(buf).slice(0,12)+'.js';
  names.push(name);await writeFile(join(stage,name),'export default '+JSON.stringify({model,dimensions,ids:notes.map(n=>n.id),hashes:texts.map(hash),base64:buf.toString('base64')})+';\n');
  console.log('Embedded',offset+notes.length,'/',KNOWLEDGE.length);
 }
 const manifest='// Generated vector manifest.\n'+names.map((n,i)=>"import s"+i+" from './"+n+"';\n").join('')+'export default ['+names.map((_,i)=>'s'+i).join(',')+'];\n';
 // Write immutable shards first; publish the manifest last, after all requests succeed.
 await mkdir(dest,{recursive:true});for(const n of names)await rename(join(stage,n),join(dest,n));
 await writeFile(join(stage,'index.js'),manifest);await rename(join(stage,'index.js'),join(dest,'index.js'));
 console.log('Index rebuilt. Run npm test and npm run build; review and remove unused old shard files before committing.');
}finally{await rm(stage,{recursive:true,force:true});}
