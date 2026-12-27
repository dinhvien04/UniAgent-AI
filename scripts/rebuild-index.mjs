// Incremental public academic-note embedding. Never invoked by build/deploy.
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {KNOWLEDGE} from '../public/knowledge.js';
import {CANDIDATE_KNOWLEDGE} from '../public/knowledge-candidate.js';
import {EXPANSION_KNOWLEDGE} from '../public/knowledge-expansion.js';
import {EXPANSION_V5_KNOWLEDGE} from '../public/knowledge-expansion-v5.js';
import {EMBEDDING_MODEL as model,DIMENSIONS as dimensions,embeddingText,embedText,vectorNorm} from '../lib/vectors/embedding.js';
import shards from '../lib/vectors/index.js';
const dest=fileURLToPath(new URL('../lib/vectors/',import.meta.url));
const hash=s=>createHash('sha256').update(s).digest('hex');
const BATCH_SIZE=8,SHARD_SIZE=24;

export function planIndex(notes,existing,{full=false}={}){
 const cached=new Map(),byHash=new Map();
 for(const s of existing){
  if(s.model!==model||s.dimensions!==dimensions||!Array.isArray(s.ids)||!Array.isArray(s.hashes)||
    !s.ids.length||s.ids.length!==s.hashes.length||typeof s.base64!=='string')throw Error('Invalid existing shard metadata');
  const bytes=Buffer.from(s.base64,'base64');
  if(bytes.toString('base64')!==s.base64||bytes.length!==s.ids.length*dimensions)throw Error('Invalid existing shard bytes');
  s.ids.forEach((id,i)=>{
   const h=s.hashes[i],vector=bytes.subarray(i*dimensions,(i+1)*dimensions);
   if(typeof id!=='string'||!id||cached.has(id)||!(/^[a-f0-9]{64}$/).test(h)||!vector.some(x=>x!==0))
    throw Error('Invalid or duplicate existing vector');
   cached.set(id,{hash:h,vector});
   // An ID-only rename does not change the exact model input. Reuse genuine
   // bytes from the same model/hash rather than paying for a new embedding.
   if(!byHash.has(h))byHash.set(h,vector);
  });
 }
 const ids=new Set();
 const entries=notes.map(note=>{
  if(typeof note.id!=='string'||!note.id||ids.has(note.id))throw Error('Invalid or duplicate note ID');
  ids.add(note.id);
  if([note.title,note.category,note.text].some(x=>typeof x!=='string'||!x.trim())||
     !Array.isArray(note.aliases)||!note.aliases.length||note.aliases.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid note fields');
  const text=embeddingText(note);
  if(!text.trim()||text.length>3200)throw Error('Invalid embedding input length');
  const digest=hash(text),old=cached.get(note.id);
  return {id:note.id,text,hash:digest,vector:full?null:old?.hash===digest?old.vector:byHash.get(digest)??null};
 });
 if(!entries.length)throw Error('Cannot build an empty index');
 const pending=entries.filter(e=>!e.vector);
 return {entries,pending,summary:{total:entries.length,reused:entries.length-pending.length,
  pending:pending.length,removed:[...cached.keys()].filter(id=>!ids.has(id)).length,requests:Math.ceil(pending.length/BATCH_SIZE)}};
}

export function quantize(vector){
 if(!vectorNorm(vector))throw Error('Invalid embedding vector');
 const max=Math.max(...vector.map(Math.abs));
 return Buffer.from(vector.map(x=>Math.round(127*(x/max))&255));
}

export async function rebuildIndex(notes,existing,{destination=dest,full=false,account,token,upstream=fetch}={}){
 const plan=planIndex(notes,existing,{full});
 if(!plan.pending.length&&!plan.summary.removed)return plan.summary;
 if(plan.pending.length&&(!/^[a-f0-9]{32}$/i.test(account||'')||typeof token!=='string'||token.length<15||token.length>512))
  throw Error('Set authorized CF_ACCOUNT_ID and CF_AI_TOKEN securely before rebuilding.');
 // Resolve all batches before any filesystem write. No partial index on network failure.
 for(let offset=0;offset<plan.pending.length;offset+=BATCH_SIZE){
  const batch=plan.pending.slice(offset,offset+BATCH_SIZE);
  try {
   const data=await embedText(batch.map(e=>e.text),account,token,upstream,60000);
   batch.forEach((e,i)=>{e.vector=quantize(data[i]);});
  } catch {
   throw Error('Embedding batch '+(Math.floor(offset/BATCH_SIZE)+1)+' failed; no index published.');
  }
 }
 await mkdir(dirname(destination),{recursive:true});
 const stage=await mkdtemp(join(dirname(destination),'vectors-stage-'));
 try{
  const names=[];
  for(let offset=0;offset<plan.entries.length;offset+=SHARD_SIZE){
   const batch=plan.entries.slice(offset,offset+SHARD_SIZE);
   const content=JSON.stringify({model,dimensions,ids:batch.map(e=>e.id),hashes:batch.map(e=>e.hash),
    base64:Buffer.concat(batch.map(e=>e.vector)).toString('base64')});
   // Include metadata in the filename hash: equal bytes need not mean equal documents.
   const name='shard-'+String(names.length).padStart(2,'0')+'-'+hash(content).slice(0,24)+'.js';
   names.push(name);await writeFile(join(stage,name),'export default '+content+';\n');
  }
  const manifest='// Generated vector manifest.\n'+names.map((n,i)=>"import s"+i+" from './"+n+"';\n").join('')+'export default ['+names.map((_,i)=>'s'+i).join(',')+'];\n';
  await mkdir(destination,{recursive:true});
  for(const n of names)await rename(join(stage,n),join(destination,n));
  // Keep previous immutable shards; publish complete manifest last.
  await writeFile(join(stage,'index.js'),manifest);await rename(join(stage,'index.js'),join(destination,'index.js'));
  return plan.summary;
 }finally{await rm(stage,{recursive:true,force:true});}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const flags=process.argv.slice(2);
  if(flags.some(x=>!['--plan','--full','--candidate','--candidate-export'].includes(x))||new Set(flags).size!==flags.length||flags.includes('--candidate')&&!flags.includes('--plan')||flags.includes('--candidate-export')&&(flags.includes('--plan')||flags.includes('--candidate')))
   throw Error('Usage: npm run index:rebuild -- [--plan] [--full] [--candidate (plan only) | --candidate-export (isolated temporary output)]');
  const notes=(flags.includes('--candidate')||flags.includes('--candidate-export'))?[...KNOWLEDGE,...CANDIDATE_KNOWLEDGE,...EXPANSION_KNOWLEDGE,...EXPANSION_V5_KNOWLEDGE]:KNOWLEDGE;
  const full=flags.includes('--full');
  if(flags.includes('--candidate-export')){
   // Explicit opt-in, isolated temp index. Never touch the active manifest.
   const account=process.env.CF_ACCOUNT_ID,token=process.env.CF_AI_TOKEN;
   if(!/^[a-f0-9]{32}$/i.test(account||'')||typeof token!=='string'||token.length<15||token.length>512)
    throw Error('Set authorized CF_ACCOUNT_ID and CF_AI_TOKEN securely before exporting.');
   const destination=await mkdtemp(join(tmpdir(),'uniagent-candidate-index-'));
   try{
    const summary=await rebuildIndex(notes,shards,{destination,full,account,token});
    console.log(JSON.stringify({...summary,destination}));
    console.log('Staged index only. No active corpus or manifest changed. Review separately before coordinated promotion.');
   }catch(e){await rm(destination,{recursive:true,force:true});throw e;}
  }else{
  const summary=flags.includes('--plan')?planIndex(notes,shards,{full}).summary:
   await rebuildIndex(notes,shards,{full,account:process.env.CF_ACCOUNT_ID,token:process.env.CF_AI_TOKEN});
  console.log(JSON.stringify(summary));
  console.log(flags.includes('--plan')?'Plan only. No network or filesystem writes.':
   'Complete. Run npm test/build; review and remove unused shards before committing.');
  }
 }catch(e){console.error('Index rebuild failed: '+e.message);process.exitCode=1;}
}
