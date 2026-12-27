import { DurableObject } from 'cloudflare:workers';
import { validReservation, quotaDay, reserveCounts } from './quota-policy.mjs';

const encoder = new TextEncoder();
const authorized = (request, secret) => {
  const value = request.headers.get('Authorization') || '';
  return typeof secret === 'string' && /^[a-f0-9]{64}$/.test(secret)
    && /^Bearer [a-f0-9]{64}$/.test(value)
    && crypto.subtle.timingSafeEqual(encoder.encode(value.slice(7)), encoder.encode(secret));
};

async function boundedJSON(request) {
  if (!request.body) throw new Error('missing body');
  const reader = request.body.getReader();
  let bytes = 0;
  const chunks = [];
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1024) { await reader.cancel(); throw new Error('body too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const decoder = new TextDecoder('utf-8', {fatal: true});
  return JSON.parse(chunks.map(chunk => decoder.decode(chunk, {stream: true})).join('') + decoder.decode());
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/reserve' || request.method !== 'POST') return new Response(null, {status: 404});
    if (!authorized(request, env.QUOTA_SECRET)) return new Response(null, {status: 401});
    let x;
    try { x = await boundedJSON(request); } catch { return new Response(null, {status: 400}); }
    if (!validReservation(x)) return new Response(null, {status: 400});
    const now = Date.now();
    try {
      const stub = env.QUOTA.get(env.QUOTA.idFromName(x.namespace + ':' + quotaDay(now)));
      const result = await stub.reserve(x, now);
      return Response.json({result}, {headers: {'Cache-Control': 'no-store'}});
    } catch { return new Response(null, {status: 503}); }
  }
};

export class QuotaDay extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.storage = ctx.storage;
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS counters (key TEXT PRIMARY KEY, count INTEGER NOT NULL)');
  }
  async reserve(x, now) {
    // Expire data for the UTC day, not based on the number of requests.
    if (await this.storage.getAlarm() === null) await this.storage.setAlarm((quotaDay(now) + 1) * 86400000 + 300000);
    return this.storage.transactionSync(() => reserveCounts(x, now,
      key => this.sql.exec('SELECT count FROM counters WHERE key = ?', key).toArray()[0]?.count ?? 0,
      (key, units) => this.sql.exec('INSERT INTO counters (key,count) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET count = count + excluded.count', key, units)
    ));
  }
  async alarm() {
    await this.storage.deleteAll();
  }
}
