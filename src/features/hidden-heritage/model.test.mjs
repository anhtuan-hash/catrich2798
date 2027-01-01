import assert from 'node:assert/strict';
import {eggs,chapters,defaults,keyFor,load,save,discover,countClick,rare} from './model.mjs';
assert.equal(eggs.length,30);assert.equal(new Set(eggs.map(x=>x.id)).size,30);assert.deepEqual(chapters.map((_,i)=>eggs.filter(e=>e.chapter===i).length),[5,5,7,6,4,3]);
const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
let s=load(storage,'a');assert.equal(discover(s,'vault'),null);assert.equal(discover(s,'unknown'),null);
for(const e of eggs.slice(0,29))s=discover(s,e.id);assert.equal(s.found.length,29);s=discover(s,'vault');assert.equal(s.found.length,30);assert.deepEqual(discover(s,'vault'),s);assert(save(storage,'a',s));assert.deepEqual(load(storage,'a'),s);assert.equal(load(storage,'b').found.length,0);assert.equal(keyFor(null),null);assert.equal(save(storage,null,s),false);
assert.equal(discover({...s,config:{...defaults(),enabled:false}},'sun'),null);assert.equal(discover({...s,config:{...defaults(),groups:[false,true,true,true,true,true]}},'sun'),null);assert.equal(discover({...s,config:{...defaults(),passport:false}},'sun').found.length,30);
let c=countClick(null,0,3);c=countClick(c,100,3);assert.equal(countClick(c,200,3).hit,true);assert.equal(countClick(c,6000,3).count,1);assert(rare(()=>.019));assert(!rare(()=>.02));assert.deepEqual(load({getItem(){throw Error('blocked')}},'a').found,[]);
console.log('Heritage catalog, storage isolation, gating, triggers, rarity and vault checks passed');
