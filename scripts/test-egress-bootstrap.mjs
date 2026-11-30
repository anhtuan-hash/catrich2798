import assert from 'node:assert/strict';
import { scheduleEgressBootstrap } from '../src/utils/egressBootstrap.js';

async function simulate(results, optimized) {
  const queue = [], timers = [], scheduled = [];
  let calls = 0;
  scheduleEgressBootstrap(async () => {
    const value = results[calls++];
    if (value instanceof Error) throw value;
    return value;
  }, timers, {
    optimized,
    schedule: (fn, delay) => { queue.push(fn); scheduled.push(delay); return queue.length; },
  });
  while (queue.length) await queue.shift()();
  return { calls, scheduled };
}
assert.deepEqual(await simulate([true], true), { calls: 1, scheduled: [0] });
assert.deepEqual(await simulate([false, true], true), { calls: 2, scheduled: [0, 900] });
assert.deepEqual(await simulate([new Error('temporary'), false, true], true), { calls: 3, scheduled: [0, 900, 1900] });
assert.deepEqual(await simulate([false, false, false, false], true), { calls: 4, scheduled: [0, 900, 1900, 5200] });
assert.deepEqual(await simulate([true, true, true, true], false), { calls: 4, scheduled: [0, 900, 2800, 8000] });
console.log('Egress bootstrap tests PASS (success, failure, bounded retry, standalone compatibility)');
