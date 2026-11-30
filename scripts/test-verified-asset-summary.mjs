import assert from 'node:assert/strict';
import { summarizeVerifiedAssets } from '../src/utils/verifiedAssetSummary.js';
const s=summarizeVerifiedAssets({a:{url:'secret',originalBytes:100,optimizedBytes:30},b:{originalBytes:300,optimizedBytes:100},c:{originalBytes:2,optimizedBytes:3}},{x:{originalBytes:100,optimizedBytes:75}});
assert.deepEqual(s.fonts,{count:2,originalBytes:400,optimizedBytes:130,savedBytes:270,savedPercent:67.5});
assert.equal(s.media.savedPercent,25);
assert.equal(summarizeVerifiedAssets().fonts.savedPercent,null);
assert.equal(JSON.stringify(s).includes('secret'),false);
console.log('Verified asset summary tests PASS (exact byte totals, invalid row rejection, no URLs)');
