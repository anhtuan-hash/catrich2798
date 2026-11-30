import assert from 'node:assert/strict';
import { summarizeDirectStorageMedia, summarizeEgressSession } from '../src/utils/egressSessionSummary.js';
const root = 'https://xpkbgqdlfonsinriggmj.supabase.co/storage/v1/object/public/';
const media = summarizeDirectStorageMedia([
  { name: root+'test/a.jpg', initiatorType:'img', transferSize:1234 },
  { name: root+'test/b.jpg', initiatorType:'img', transferSize:0 },
  { name: root+'test/c.ttf', initiatorType:'css', transferSize:456 },
  { name: root+'test/d.jpg', initiatorType:'fetch', transferSize:789 },
  { name:'https://other.supabase.co/storage/v1/object/public/a.jpg', initiatorType:'img', transferSize:123 },
  { name:'https://xpkbgqdlfonsinriggmj.supabase.co/rest/v1/a', initiatorType:'img', transferSize:123 },
]);
assert.deepEqual(media,{entries:3,knownTransferBytes:1690,zeroOrUnavailable:1});
const s = summarizeEgressSession({networkRequests:8,cacheHits:2,coalescedReads:0,rateLimitedResponses:1}, media);
assert.equal(s.avoidedReads,2);
assert.equal(s.avoidancePercent,20);
assert.equal(s.rateLimitObserved,true);
assert.equal(summarizeEgressSession().avoidancePercent,null);
assert.equal(JSON.stringify(s).includes(root),false);
console.log('Egress Guardian session tests PASS (project scoping, no double counting, no URL retention)');
