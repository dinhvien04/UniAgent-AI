// Pure policy shared by the production Durable Object and offline tests.
export function validReservation(x) {
  const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  return !!x && typeof x.namespace === 'string' && /^[a-f0-9]{16}$/.test(x.namespace)
    && typeof x.client === 'string' && /^[a-f0-9]{32}$/.test(x.client)
    && int(x.units, 1, 6) && int(x.minute, 2, 30) && int(x.day, 2, 100)
    && int(x.global, 2, 2000);
}
export const quotaDay = now => Math.floor(now / 86400000);
// Caller must invoke inside one synchronous storage transaction.
export function reserveCounts(x, now, read, add) {
  const keys = ['m:' + x.client + ':' + Math.floor(now / 60000), 'd:' + x.client, 'g'];
  const limits = [x.minute, x.day, x.global];
  for (let i = 0; i < keys.length; i++) {
    if (read(keys[i]) + x.units > limits[i]) return i + 1;
  }
  for (const key of keys) add(key, x.units);
  return 0;
}
