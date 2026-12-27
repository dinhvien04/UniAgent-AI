import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { validReservation, reserveCounts, quotaDay } from '../cloudflare/quota-policy.mjs';
import { publicQuotaConfig, reservePublicQuota } from '../lib/public-quota.js';

const x = {namespace:'a'.repeat(16), client:'b'.repeat(32), units:2, minute:4, day:6, global:8};
const at = Date.UTC(2026,11,27,0,0);
const env = {UNIAGENT_QUOTA_WORKER_URL:'https://quota.example.workers.dev/reserve',UNIAGENT_QUOTA_WORKER_TOKEN:'c'.repeat(64)};
test('Cloudflare quota config is strict and cannot silently switch budget stores',()=>{
  assert.equal(publicQuotaConfig(env).backend,'cloudflare');
  for(const overrides of [{UNIAGENT_QUOTA_WORKER_URL:'https://evil.test/reserve'},{UNIAGENT_QUOTA_WORKER_URL:'https://quota.example.workers.dev/other'},{UNIAGENT_QUOTA_WORKER_TOKEN:'short'},{UNIAGENT_QUOTA_WORKER_TOKEN:undefined},{UNIAGENT_PUBLIC_AI:'0'}])
    assert.equal(publicQuotaConfig({...env,UPSTASH_REDIS_REST_URL:'https://example.upstash.io',UPSTASH_REDIS_REST_TOKEN:'a'.repeat(32),...overrides}),null);
});
test('quota payload bounds and pseudonymous identifiers',()=>{
  assert.ok(validReservation(x));
  for (const bad of [{client:'192.0.2.1'},{namespace:'x'},{units:7},{units:0},{global:2001},{minute:31},{day:101},{units:'2'}]) assert.equal(validReservation({...x,...bad}),false);
});
test('actual SQLite atomic reservations preserve all counters on denial',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec('CREATE TABLE counters (key TEXT PRIMARY KEY, count INTEGER NOT NULL)');
  const read=db.prepare('SELECT count FROM counters WHERE key = ?');
  const add=db.prepare('INSERT INTO counters (key,count) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET count = count + excluded.count');
  const reserve=(body,time=at)=>{
    db.exec('BEGIN IMMEDIATE');
    try { const r=reserveCounts(body,time,key=>read.get(key)?.count??0,(key,units)=>add.run(key,units));db.exec('COMMIT');return r; } catch(e){db.exec('ROLLBACK');throw e;}
  };
  assert.equal(reserve(x),0);assert.equal(reserve(x),0);assert.equal(reserve(x),1);
  assert.equal(reserve(x,at+60000),0);assert.equal(reserve(x,at+60000),2);
  assert.equal(reserve({...x,client:'d'.repeat(32)}),0);assert.equal(reserve({...x,client:'e'.repeat(32)}),3);
  assert.equal(read.get('g').count,8);
  assert.equal(read.get('d:'+x.client).count,6);
  assert.equal(read.get('d:'+'e'.repeat(32)),undefined);
  assert.notEqual(quotaDay(at),quotaDay(at+86400000));
  db.close();
});
test('worker protocol maps allow, deny and failure without leaking raw account or retrying',async()=>{
  const quota=publicQuotaConfig(env);
  for (const [result,status] of [[0,200],[1,429],[2,429],[3,429],['0',503]]) {
    let calls=0;
    const response=await reservePublicQuota(quota,'f'.repeat(32),x.client,2,async(url,opt)=>{
      calls++;assert.equal(url,env.UNIAGENT_QUOTA_WORKER_URL);assert.equal(opt.headers.Authorization,'Bearer '+env.UNIAGENT_QUOTA_WORKER_TOKEN);
      assert.equal(opt.redirect,'error');const data=JSON.parse(opt.body);assert.ok(validReservation(data));assert.equal(data.client,x.client);assert.notEqual(data.namespace,'f'.repeat(16));
      return Response.json({result});
    },at);
    assert.equal(response.status,status);assert.equal(calls,1);
  }
  assert.equal((await reservePublicQuota(quota,'f'.repeat(32),x.client,2,()=>{throw Error('timeout')},at)).status,503);
});
