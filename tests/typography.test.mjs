import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const font=read('public/fonts/Lora-Regular.ttf');
// Minimal read-only TrueType cmap parser: verify that the actual shipped binary
// covers all Vietnamese vowel/tone combinations in NFC and NFD (not merely CSS).
const tables=new Map();
for(let i=0;i<font.readUInt16BE(4);i++){
 const o=12+i*16;tables.set(font.toString('ascii',o,o+4),font.readUInt32BE(o+8));
}
function glyph(cp){
 const cmap=tables.get('cmap');let found=0;
 for(let i=0;i<font.readUInt16BE(cmap+2);i++){
  const sub=cmap+font.readUInt32BE(cmap+4+i*8+4),fmt=font.readUInt16BE(sub);
  if(fmt===4&&cp<=0xffff){
   const n=font.readUInt16BE(sub+6)/2,end=sub+14,start=end+2*n+2,delta=start+2*n,range=delta+2*n;
   for(let j=0;j<n;j++){
    if(cp<font.readUInt16BE(start+j*2)||cp>font.readUInt16BE(end+j*2))continue;
    const r=font.readUInt16BE(range+j*2),d=font.readInt16BE(delta+j*2);
    if(!r)found=(cp+d)&65535;
    else {const g=font.readUInt16BE(range+j*2+r+2*(cp-font.readUInt16BE(start+j*2)));if(g)found=(g+d)&65535;}
    break;
   }
  }else if(fmt===12){
   for(let j=0;j<font.readUInt32BE(sub+12);j++){const o=sub+16+j*12,begin=font.readUInt32BE(o),end=font.readUInt32BE(o+4);if(cp>=begin&&cp<=end){found=font.readUInt32BE(o+8)+cp-begin;break}}
  }
  if(found)return found;
 }
 return 0;
}
test('local display font covers Vietnamese tone marks and graphemes',()=>{
 assert.ok(tables.has('GPOS')&&tables.has('GSUB'));
 const letters='aăâeêioôơuưyđAĂÂEÊIOÔƠUƯYĐ';
 for(const letter of letters)for(const tone of ['','\u0300','\u0301','\u0309','\u0303','\u0323']){
  for(const norm of ['NFC','NFD'])for(const ch of (letter+tone).normalize(norm))assert.ok(glyph(ch.codePointAt(0)),'missing '+ch+' U+'+ch.codePointAt(0).toString(16));
 }
 assert.equal(createHash('sha256').update(font).digest('hex'),'7ed00e7c9cdf16ab7e2fd2361fe45d4f0b61263cd60aae398b27b7ee08108827');
 assert.match(read('public/fonts/Lora-OFL.txt').toString(),/SIL OPEN FONT LICENSE Version 1.1/);
});
test('Folio uses same-origin font with safe fallback and Vietnamese tracking',()=>{
 const css=read('public/design-system.css').toString(),vercel=read('vercel.json').toString();
 assert.match(css,/src:url\("\/fonts\/Lora-Regular\.ttf"\)/);
 assert.match(css,/--serif:"Lora",Arial,"Segoe UI",system-ui,sans-serif/);
 assert.match(css,/html\[lang=vi\] \.page-head h1\{line-height:1.2;letter-spacing:-.5px/);
 assert.match(vercel,/font-src 'self'/);
 assert.match(read('server.mjs').toString(),/\.ttf':'font\/ttf'/);
 assert.match(read('scripts/build-preview.mjs').toString(),/data:font\/ttf;base64/);
});
