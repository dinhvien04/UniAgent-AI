import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {icon,metricIcons} from '../public/ui.js';
const contents=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('all eight workspace routes and skip navigation remain available',()=>{
 const html=contents('public/index.html');
 assert.deepEqual([...html.matchAll(/data-view="([^"]+)"/g)].map(m=>m[1]),['dashboard','assistant','tasks','calendar','courses','library','review','settings']);
 assert.match(html,/href="#app"/);assert.match(html,/aria-controls="sidebar"/);assert.match(html,/id="nav-scrim"/);assert.match(html,/href="\/design-system.css"/);
});
test('icons are fixed safe markup, not untrusted SVG interpolation',()=>{
 for(const name of ['overview','spark','tasks','calendar','courses','library','review','settings','sun','moon','menu',...Object.values(metricIcons)])assert.match(icon(name),/^<svg[^>]*aria-hidden="true"[^>]*>/);
 for(const name of ['__proto__','constructor','<img src=x onerror=alert(1)>','missing'])assert.equal(icon(name),'');
});
test('3D interaction remains accessible and reduced-motion aware',()=>{
 const css=contents('public/design-system.css'),app=contents('public/app.js');
 for(const contract of ['perspective:','transform-style:preserve-3d','rotateY(180deg)','translateZ(','backface-visibility:hidden','prefers-reduced-motion:reduce','animation:none!important'])assert.ok(css.includes(contract),contract);
 assert.match(app,/aria-pressed/);assert.match(app,/aria-hidden/);assert.match(app,/role="log"/);assert.match(app,/sidebar\.inert/);
});
test('original webp asset is local and meets size budget',()=>{
 const path=new URL('../public/assets/orbital-core.webp',import.meta.url);
 const bytes=readFileSync(path);
 assert.equal(bytes.subarray(0,4).toString(),'RIFF');assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 assert.ok(statSync(path).size<100*1024);
 assert.match(contents('public/app.js'),/\/assets\/orbital-core\.webp/);
 assert.match(contents('server.mjs'),/'\.webp':'image\/webp'/);
});
test('redesign adds no production dependency or remote rendering requirement',()=>{
 const pkg=JSON.parse(contents('package.json'));
 assert.equal(Object.keys(pkg.dependencies||{}).length,0);
 assert.doesNotMatch(contents('public/design-system.css'),/@import|url\(\s*['"]?https?:/);
 assert.match(contents('vercel.json'),/script-src 'self'/);
});

test('Orbital Focus uses actual workspace facts, selected controls and a mobile agenda',()=>{
 const app=contents('public/app.js'),css=contents('public/design-system.css');
 assert.match(app,/due\.length\+' '\+\(due\.length===1/);
 assert.match(app,/role="group" aria-label="Filter tasks"/);
 assert.match(app,/aria-pressed="'\+\(taskFilter===k\)/);
 assert.match(app,/aria-label="Appearance"/);
 assert.match(app,/day-heading/);assert.match(app,/day-items/);
 assert.match(css,/\.calendar-week \{grid-template-columns:1fr;min-width:0/);
 assert.match(app,/max-width: 900px/);
});
test('new static action icons and dialog labels are accessible',()=>{
 for(const name of ['inbox','info','edit','trash','file','upload','close','chevron-left','chevron-right'])assert.match(icon(name),/^<svg[^>]*aria-hidden="true"[^>]*>/);
 assert.match(contents('public/index.html'),/aria-labelledby="modal-title"/);
 assert.match(contents('public/app.js'),/id="modal-title"/);
 assert.match(contents('public/app.js'),/aria-label="Import backup"/);
});
