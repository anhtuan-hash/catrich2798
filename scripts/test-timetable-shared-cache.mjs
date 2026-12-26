import assert from 'node:assert/strict';
import {createSharedCache,LIST_TTL} from '../src/features/timetable/sharedCache.mjs';
let now=1000, catalog=[{id:'current'},{id:'past'}], calls={list:0,read:0}, fail=false;
const disk=new Map();
const storage={
 get:async(owner,id)=>disk.get(owner+':'+id),
 put:async(owner,id,data)=>disk.set(owner+':'+id,data),
 clear:async()=>disk.clear()
};
const validate=x=>{if(!x?.week)throw new Error('invalid');return x;};
const newCache=()=>createSharedCache({storage,now:()=>now,validate});
async function request(body){
 await Promise.resolve();
 if(body.action==='shared-list'){calls.list++;if(fail)throw new Error('network');return {rows:catalog,canPublish:true};}
 calls.read++;return {id:body.id,payload:{week:body.id}};
}
let cache=newCache();
// Dashboard + modal mounting at once, one shared request per action.
await Promise.all([cache.list('teacher',request),cache.list('teacher',request)]);
await Promise.all([cache.read('teacher','current',request),cache.read('teacher','current',request)]);
assert.deepEqual(calls,{list:1,read:1});
// Reopen and periodic refresh before TTL; no extra requests.
for(let i=0;i<10;i++){await cache.list('teacher',request);await cache.read('teacher','current',request);}
assert.deepEqual(calls,{list:1,read:1});
// Week navigation: first visit fetches, revisits reuse RAM.
await cache.read('teacher','past',request);await cache.read('teacher','current',request);await cache.read('teacher','past',request);
assert.deepEqual(calls,{list:1,read:2});
// Reload: permission catalog fetched, snapshots reused from IndexedDB adapter.
cache=newCache();await cache.read('teacher','current',request);await cache.read('teacher','past',request);
assert.deepEqual(calls,{list:2,read:2});
// New revision and authorization changes refresh by TTL.
now+=LIST_TTL;catalog=[{id:'new'},{id:'past'}];
await assert.rejects(cache.read('teacher','current',request),/unavailable/);
await cache.read('teacher','new',request);
assert.deepEqual(calls,{list:3,read:3});
// Another account can't use the teacher's local snapshot.
await cache.read('other','past',request);
assert.deepEqual(calls,{list:4,read:4});
// Cancel modal while a shared request is in progress; Dashboard still receives it.
const ctl=new AbortController();
cache.invalidate('teacher');
const cancelled=cache.list('teacher',request,ctl.signal);
const survivor=cache.list('teacher',request);ctl.abort();
await assert.rejects(cancelled);assert.equal((await survivor).rows.length,2);
assert.deepEqual(calls,{list:5,read:4});
// An expired catalog must never unlock cached data during a failed request.
now+=LIST_TTL;fail=true;
await assert.rejects(cache.read('teacher','past',request),/network/);
fail=false;await cache.clear();assert.equal(disk.size,0);
await cache.read('teacher','past',request);
assert.deepEqual(calls,{list:7,read:5});
// Broken disk adapter falls back to network.
const broken=createSharedCache({storage:{get:async()=>{throw Error('blocked')},put:async()=>{throw Error('quota')}},validate});
assert.equal((await broken.read('teacher','past',request)).payload.week,'past');
console.log('PASS: concurrent sharing, repeated opens, week caching, reload, expiry, revocation, account separation, cancellation, failure and logout.');

// Two independent tabs must authenticate separately, but one network payload
// read is sufficient after cross-tab locking and IndexedDB write.
const crossDisk=new Map(),locks=new Map();let crossReads=0,crossLists=0;
const lock=(owner,id,work)=>{const k=owner+':'+id;const p=(locks.get(k)||Promise.resolve()).catch(()=>{}).then(work);locks.set(k,p);return p;};
const crossStorage={get:async(owner,id)=>crossDisk.get(owner+':'+id),put:async(owner,id,value)=>crossDisk.set(owner+':'+id,value)};
let revisionDate='2026-12-26T00:00:00Z',allow=true;
const crossReq=async body=>{if(body.action==='shared-list'){crossLists++;return {rows:allow?[{id:'same',week_id:'1',week_label:'Week',exported_at:revisionDate,teams_complete:true}]:[]};}
  crossReads++;return {id:'same',payload:{week:{id:'1',name:'Week'},exportedAt:revisionDate,teamsComplete:true}};};
const cfg={storage:crossStorage,lock,validate,now:()=>now};
const tabA=createSharedCache(cfg),tabB=createSharedCache(cfg);
await Promise.all([tabA.read('owner','same',crossReq),tabB.read('owner','same',crossReq)]);
assert.equal(crossReads,1);assert.equal(crossLists,2);
revisionDate='2026-12-26T01:00:00Z';tabB.invalidate('owner');
assert.equal((await tabB.read('owner','same',crossReq)).payload.exportedAt,revisionDate);
assert.equal(crossReads,2);
allow=false;tabA.invalidate('owner');await assert.rejects(tabA.read('owner','same',crossReq),/unavailable/);
assert.equal(crossReads,2);
console.log('PASS: two-tab payload single-flight, independent authorization, exact revision validation and revocation.');
