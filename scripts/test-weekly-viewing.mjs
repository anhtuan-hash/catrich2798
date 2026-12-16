import assert from 'node:assert/strict';
import {normalizeViewed,mergeVisibleRanges} from '../src/utils/weeklyViewing.js';
assert.deepEqual(normalizeViewed([1,1,2,10,11,0,'3']),[1,2,10]);let r=mergeVisibleRanges([],0,300,1000);r=mergeVisibleRanges(r,800,1000,1000);assert.equal(r.length,2);r=mergeVisibleRanges(r,250,810,1000);assert.deepEqual(r,[[0,1000]]);assert.deepEqual(mergeVisibleRanges([],0,500,500),[[0,500]]);console.log('PASS: viewing coverage rejects skipped middle and deduplicates activities');
