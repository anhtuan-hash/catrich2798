import assert from 'node:assert/strict';
import { createSharedRealtimePool } from '../src/services/runtime/sharedRealtimePool.js';
import { createEgressCounters } from '../src/utils/egressCounters.js';
let opens = 0, closes = 0, events = 0, errors = 0, fire;
const received = [];
const pool = createSharedRealtimePool({
  open: (signature, cb) => { opens++; fire = cb; return {signature}; },
  close: () => { closes++; },
  onEvent: () => { events++; },
  onError: () => { errors++; },
});
const off1 = pool.subscribe('font', 'global', p => received.push(['global', p]));
const off2 = pool.subscribe('font', 'regional', p => received.push(['regional', p]));
const off3 = pool.subscribe('font', 'custom', () => { throw Error('test'); });
assert.equal(opens, 1); assert.equal(pool.size, 1);
fire(123); assert.deepEqual(received, [['global',123],['regional',123]]);
assert.equal(events, 1); assert.equal(errors, 1);
const replacement = pool.subscribe('font','global', p => received.push(['replacement',p]));
off1(); fire(456); assert.deepEqual(received.slice(-2),[['replacement',456],['regional',456]]);
off2(); off3(); assert.equal(closes,0); replacement(); assert.equal(closes,1); assert.equal(pool.size,0);
fire(789); assert.equal(events,2);
const c = createEgressCounters();
c.increment('networkRequests'); c.increment('cacheHits'); c.increment('coalescedReads');
c.response(new Response('x',{headers:{'content-length':'123'}}));
c.response(new Response('x',{status:429}));
const s = c.snapshot();
assert.equal(s.networkRequests,1); assert.equal(s.knownResponseBytes,123);
assert.equal(s.unknownResponseSizes,1); assert.equal(s.rateLimitedResponses,1);
assert.equal(s.cacheHits,1); assert.equal(s.coalescedReads,1); assert.equal(s.billingEquivalent,false);
console.log('Egress runtime tests PASS (shared subscriptions, isolated cleanup, counters)');
