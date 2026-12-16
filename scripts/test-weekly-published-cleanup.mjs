import assert from 'node:assert/strict';
import {publishedScope} from '../src/utils/weeklyPublishedCleanup.js';
const a={status:'published',grade:'10',school_year:'2026-2027',week_key:'SY26-HK2-W01'};const items=[a,{...a,status:'draft'},{...a,status:'maintenance'},{...a,status:'archived'},{...a,grade:'11'},{...a,week_key:'SY26-HK1-W01'},{...a,school_year:'2025-2026'}];
assert.equal(publishedScope(items,'week','10','2026-2027','SY26-HK2-W01').length,1);
assert.equal(publishedScope(items,'grade','10','2026-2027','SY26-HK2-W01').length,2);
assert.equal(publishedScope(items,'all','10','2026-2027','SY26-HK2-W01').length,4);
console.log('PASS: published cleanup scopes, draft/maintenance/archive exclusion');
assert.equal(publishedScope(items,'all').length,4);
