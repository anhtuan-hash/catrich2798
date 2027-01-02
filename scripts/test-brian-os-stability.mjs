import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSharedCache} from '../src/features/timetable/sharedCache.mjs';
import {claimPreloadRecovery} from '../src/utils/preloadRecovery.mjs';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const lock=(_owner,_id,work)=>work();
const catalog={rows:[{id:'snapshot-a'}],canPublish:false};
const row={id:'snapshot-a',payload:{week:{id:'a'}}};
test('bounded preload recovery persists cooldown and fails closed',()=>{
  const s=storage();
  assert.equal(claimPreloadRecovery(s,1000),true);
  assert.equal(claimPreloadRecovery(s,9000),false);
  assert.equal(claimPreloadRecovery(s,61000),true);
  assert.equal(claimPreloadRecovery(null,1000),false);
  assert.equal(claimPreloadRecovery({getItem:()=>null,setItem:()=>{throw Error()}},1000),false);
});
test('stuck catalog aborts and a later explicit retry works',async()=>{
  const cache=createSharedCache({lock,requestTimeout:20});
  let signal;
  await assert.rejects(cache.list('a',(_body,s)=>{signal=s;return new Promise(()=>{})}),/timed out/);
  assert.equal(signal.aborted,true);
  assert.deepEqual((await cache.list('a',async()=>catalog)).rows,catalog.rows);
});
test('stuck snapshot aborts and releases flight; successful read is shared',async()=>{
  const cache=createSharedCache({lock,requestTimeout:20});let count=0;
  const first=async(body)=>body.action==='shared-list'?catalog:new Promise(()=>{});
  await assert.rejects(cache.read('a','snapshot-a',first),/timed out/);
  const request=async()=>{count++;return row};
  const [a,b]=await Promise.all([cache.read('a','snapshot-a',request),cache.read('a','snapshot-a',request)]);
  assert.deepEqual(a,b);assert.equal(count,1);
  await cache.read('a','snapshot-a',request);assert.equal(count,1);
});
test('closing one caller does not cancel a shared flight',async()=>{
  const cache=createSharedCache({lock,requestTimeout:100});const ctl=new AbortController();
  let calls=0;const request=async()=>{calls++;await new Promise(r=>setTimeout(r,10));return catalog};
  const first=cache.list('a',request,ctl.signal);const second=cache.list('a',request);
  ctl.abort();await assert.rejects(first);assert.deepEqual((await second).rows,catalog.rows);assert.equal(calls,1);
});
test('catalog authorization prevents cross-account persistent reads',async()=>{
  let gets=0;const cache=createSharedCache({lock,storage:{get:async()=>{gets++;return {at:Date.now(),payload:row.payload}}}});
  await cache.read('a','snapshot-a',async()=>catalog);
  await assert.rejects(cache.read('b','snapshot-a',async()=>({rows:[]})),/unavailable/);
  assert.equal(gets,1);
});
test('session change during snapshot fetch cannot repopulate old in-memory cache',async()=>{
  const cache=createSharedCache({lock,requestTimeout:100});
  await cache.list('a',async()=>catalog);
  let release,started;const ready=new Promise(r=>{started=r});
  const reading=cache.read('a','snapshot-a',()=>new Promise(r=>{release=r;started()}));
  await ready;await cache.clear();release(row);
  await assert.rejects(reading,/Session or timetable access changed/);
  assert.deepEqual(cache.peek('a'),[]);
});
test('liquid motion ownership, reduced-motion guard and original Vite error',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  assert.match(read('src/features/brian-os/LiquidWorkspace.jsx'),/data-liquid-id=\{id\} data-motion-managed/);
  assert.match(read('src/features/brian-os/LiquidWorkspace.jsx'),/motionReduced==='true'/);
  assert.match(read('src/styles/v1159.css'),/:not\(\.bos-liquid-object\):is\(/);
  assert.match(read('src/features/brian-os/brian-os-liquid.css'),/html\[data-motion-reduced=true\] \.bos\.bos-liquid \.bos-liquid-object/);
  const listener=read('src/main.jsx').split("window.addEventListener('vite:preloadError'")[1].split('const Home')[0];
  assert.doesNotMatch(listener,/event\.preventDefault\(/);assert.match(listener,/claimPreloadRecovery/);
});
