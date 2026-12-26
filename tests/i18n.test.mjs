import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translate,normalizeLanguage,languageLocale,readLanguage,writeLanguage,LANGUAGE_KEY} from '../public/i18n.js';
import {readFileSync} from 'node:fs';
test('only supported languages are accepted and defaults preserve English',()=>{
 assert.equal(normalizeLanguage(undefined),'en');assert.equal(normalizeLanguage('fr'),'en');
 assert.equal(languageLocale('vi'),'vi-VN');assert.equal(languageLocale('en'),'en-US');
 assert.equal(translate('en','Settings & data'),'Settings & data');
 assert.equal(translate('vi','Settings & data'),'Cài đặt và dữ liệu');
 assert.equal(translate('vi','constructor'),'constructor');
 assert.equal(translate('vi','unknown user content'),'unknown user content');
});
test('interpolation preserves values and localizes numerical grammar',()=>{
 assert.equal(translate('vi','{n} tasks need your attention',{n:3}),'3 công việc cần chú ý');
 assert.equal(translate('en','{n} task needs your attention',{n:1}),'1 task needs your attention');
 assert.equal(translate('vi','Explain {topic} with a practical example.',{topic:'HTML {n}'}),'Giải thích HTML {n} bằng ví dụ thực tế.');
});
test('preference storage is isolated from workspace and safely handles unavailable storage',()=>{
 const data=new Map([['uniagent-workspace-v1','unchanged']]);
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 assert.equal(readLanguage(storage),'en');assert.equal(writeLanguage(storage,'vi'),'vi');
 assert.equal(data.get(LANGUAGE_KEY),'vi');assert.equal(readLanguage(storage),'vi');
 assert.equal(data.get('uniagent-workspace-v1'),'unchanged');
 assert.equal(writeLanguage(storage,'bad'),'en');
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 assert.equal(readLanguage(blocked),'en');assert.equal(writeLanguage(blocked,'vi'),'vi');
});
test('all literal interface messages in templates and shell have Vietnamese entries',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const keys=[...app.matchAll(/\btr\((['"])(.*?)\1(?=[,)])/g)].map(m=>m[2]).concat([...html.matchAll(/data-i18n(?:-label)?="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&')));
 const exceptions=new Set(['Cloudflare account ID','Workers AI API token','Model ID']);
 for(const key of keys)if(!exceptions.has(key))assert.notEqual(translate('vi',key),key,'missing translation: '+key);
 assert.ok(keys.length>150);
});
