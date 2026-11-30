import assert from 'node:assert/strict';
import {createMissingRpcCooldown} from '../src/utils/missingRpcCooldown.js';
let t=1000;
const c=createMissingRpcCooldown({now:()=>t,ttl:600000});
assert.equal(c.shouldProbe(),true);
for(const code of ['42501','PGRST301','57014','PGRST204','404','NETWORK']){c.observe({code});assert.equal(c.shouldProbe(),true);}
c.observe({code:'PGRST202'});assert.equal(c.shouldProbe(),false);
t+=599999;assert.equal(c.shouldProbe(),false);t++;assert.equal(c.shouldProbe(),true);
c.observe({code:'42883'});assert.equal(c.shouldProbe(),false);
c.observe(null);assert.equal(c.shouldProbe(),true);
console.log('Egress missing RPC cooldown tests PASS (missing function only, bounded retry, no permission suppression)');
