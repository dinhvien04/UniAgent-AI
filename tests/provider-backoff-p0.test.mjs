import test from 'node:test';
import assert from 'node:assert/strict';
import {createProviderBackoff} from '../lib/provider-backoff.js';

const failure=(code,seconds)=>({status:429,retryAfter:seconds,body:{code,error:'safe error'}});
test('warm cooldown is scoped to account, model and operation and counts down without extending on reads',()=>{
 let time=0;
 const b=createProviderBackoff({now:()=>time});
 b.record('ABC','chat-model','chat',failure('AI_PROVIDER_LIMIT_UNKNOWN',10));
 assert.equal(b.get('abc','chat-model','chat').retryAfter,10);
 assert.equal(b.get('abc','embedding-model','embedding'),null);
 assert.equal(b.get('other','chat-model','chat'),null);
 assert.equal(b.get('abc','other-chat','chat'),null);
 time=1500;assert.equal(b.get('abc','chat-model','chat').retryAfter,9);
 b.record('abc','chat-model','chat',failure('AI_PROVIDER_CAPACITY',1));
 assert.equal(b.get('abc','chat-model','chat').retryAfter,9);
 time=10000;assert.equal(b.get('abc','chat-model','chat'),null);
});
test('daily quota cooldown has account scope; independent models and operation-specific records resume after expiry',()=>{
 let time=0;
 const b=createProviderBackoff({now:()=>time});
 b.record('a','embed','embedding',failure('AI_PROVIDER_DAILY_LIMIT',20));
 assert.equal(b.get('a','chat','chat').body.code,'AI_PROVIDER_DAILY_LIMIT');
 assert.equal(b.get('b','chat','chat'),null);
 time=20000;assert.equal(b.get('a','chat','chat'),null);
});
test('bounded cache evicts old entries and ignores non-429 failures',()=>{
 const b=createProviderBackoff({now:()=>0,maxEntries:2});
 b.record('a','m','chat',failure('AI_PROVIDER_CAPACITY',12));
 b.record('b','m','chat',failure('AI_PROVIDER_CAPACITY',12));
 b.record('c','m','chat',failure('AI_PROVIDER_CAPACITY',12));
 assert.equal(b.get('a','m','chat'),null);assert.ok(b.get('c','m','chat'));
 b.record('d','m','chat',{status:502,retryAfter:12,body:{code:'AI_UNAVAILABLE'}});
 assert.equal(b.get('d','m','chat'),null);assert.ok(b.get('b','m','chat'));
});
