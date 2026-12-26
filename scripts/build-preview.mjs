// Private, offline review artifact. Never used as production app code.
// Same frontend and stylesheet; a separate file-origin workspace and disabled provider.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const out=resolve(process.argv[2]||'UniAgent-Folio-preview.html');
const read=name=>readFile(resolve(root,name),'utf8');
const displayFont=await readFile(resolve(root,'fonts/Lora-Regular.ttf'));
const data=(type,value)=>'data:'+type+';base64,'+Buffer.from(value).toString('base64');
const modules=['i18n.js','ui.js','core.js','knowledge-extra.js','knowledge-data.js','knowledge.js','conversation.js','academic-retrieval.js','workspace-agent.js','precise-agent.js','app.js'];
const imports={};
for (const name of modules){
 let js=await read(name);
 if(name==='i18n.js')js=js.replace('uniagent-language-v1','uniagent-folio-offline-language-v1');
 if(name==='app.js'){
  if(!js.includes("const key='uniagent-workspace-v1'"))throw Error('Workspace key contract changed');
  js=js.replace("const key='uniagent-workspace-v1'","const key='uniagent-folio-offline-preview-v1'");
  js=js.replace('<option value="byok" ', '<option value="byok" disabled ');
  // No accidental provider credentials or network requests in this demo.
  js="const fetch=async()=>{throw Error('Offline review: AI provider requests disabled.');};\n"+js;
 }
 js=js.replace(/from\s+(['"])\.\/([\w-]+\.js)\1/g,(_match,quote,dep)=>{if(!modules.includes(dep))throw Error('New dependency '+dep);return 'from '+quote+'@folio/'+dep+quote});
 imports['@folio/'+name]=data('text/javascript',js);
}
let html=await read('index.html');
html=html.replace('<link rel="icon" href="/favicon.svg" type="image/svg+xml">','<link rel="icon" href="'+data('image/svg+xml',await read('favicon.svg'))+'">')
 .replace('<link rel="stylesheet" href="/styles.css">','<style>'+await read('styles.css')+'</style>')
 .replace('<link rel="stylesheet" href="/design-system.css">','<style>'+(await read('design-system.css')).replace('/fonts/Lora-Regular.ttf','data:font/ttf;base64,'+displayFont.toString('base64'))+'\n.offline-preview-note{background:var(--feature);color:var(--feature-text);font-size:12px;text-align:center;padding:8px 14px}.offline-preview-note strong{color:var(--accent)}</style>')
 .replace('<script type="module" src="/app.js"></script>','<script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "@folio/app.js";</script>')
 .replace('<div class="shell">','<div class="offline-preview-note" role="note"><strong>Offline preview</strong> · Sample workspace · Provider connections disabled · Open the live preview for connected AI.</div><div class="shell">')
 .replace('<title>UniAgent AI — Your academic workspace</title>','<title>UniAgent AI — Folio offline preview</title>');
if(html.includes('src="/app.js"')||html.includes('href="/styles.css"')||html.includes('href="/design-system.css"'))throw Error('Preview build did not inline required frontend files');
await mkdir(dirname(out),{recursive:true});await writeFile(out,html);console.log('Built offline review HTML ('+Buffer.byteLength(html)+' bytes)');
