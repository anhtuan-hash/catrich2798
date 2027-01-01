import assert from 'node:assert/strict';
import {eggs,chapters,defaults,keyFor,load,save,discover,countClick,rare} from './model.mjs';
assert.equal(eggs.length,30);assert.equal(new Set(eggs.map(x=>x.id)).size,30);assert.deepEqual(chapters.map((_,i)=>eggs.filter(e=>e.chapter===i).length),[5,5,7,6,4,3]);
const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
let s=load(storage,'a');assert.equal(discover(s,'vault'),null);assert.equal(discover(s,'unknown'),null);
for(const e of eggs.slice(0,29))s=discover(s,e.id);assert.equal(s.found.length,29);s=discover(s,'vault');assert.equal(s.found.length,30);assert.deepEqual(discover(s,'vault'),s);assert(save(storage,'a',s));assert.deepEqual(load(storage,'a'),s);assert.equal(load(storage,'b').found.length,0);assert.equal(keyFor(null),null);assert.equal(save(storage,null,s),false);
assert.equal(discover({...s,config:{...defaults(),enabled:false}},'sun'),null);assert.equal(discover({...s,config:{...defaults(),groups:[false,true,true,true,true,true]}},'sun'),null);assert.equal(discover({...s,config:{...defaults(),passport:false}},'sun').found.length,30);
let c=countClick(null,0,3);c=countClick(c,100,3);assert.equal(countClick(c,200,3).hit,true);assert.equal(countClick(c,6000,3).count,1);assert(rare(()=>.019));assert(!rare(()=>.02));assert.deepEqual(load({getItem(){throw Error('blocked')}},'a').found,[]);
console.log('Heritage catalog, storage isolation, gating, triggers, rarity and vault checks passed');

import {artZone,seasonal,localEgg,anchorFor,isHeritageShortcut} from './interactions.mjs';
assert.equal(artZone('city',.8,.1),'sun');
assert.equal(artZone('city',.7,.4),'cranes');
assert.equal(artZone('city',.7,.4,true),'palace-lanterns');
assert.equal(artZone('city',.9,.4),'petals');
assert.equal(artZone('city',.9,.9),'emperor');
assert.equal(artZone('river',.6,.1),'rain');
assert.equal(artZone('river',.9,.1),'sunset');
assert.equal(artZone('river',.8,.4),'bell');
assert.equal(artZone('river',.6,.8),'boat');
assert.equal(artZone('river',.9,.8),'wish');
assert.equal(artZone('river',.2,.8),null);
assert.deepEqual(seasonal(new Date('2027-02-05T17:00:00Z')),['tet']);
assert.deepEqual(seasonal(new Date('2027-09-14T17:00:00Z')),['mid-autumn']);
assert.deepEqual(seasonal(new Date('2027-11-19T17:00:00Z')),['teachers']);
assert.deepEqual(seasonal(new Date('2027-01-01T04:11:00Z')),['clock']);
assert.equal(anchorFor('boat'),'.pek-title-group');
assert.equal(anchorFor('koi'),'.lw-world');
for(const e of eggs){const localized=localEgg(e,'en');assert.equal(localized.id,e.id);assert(localized.title&&localized.message)}
console.log('Heritage interaction zones, 2027 season boundaries and 30 bilingual entries passed');


const shortcut={altKey:true,shiftKey:true,code:'KeyH',key:'H'};
assert(isHeritageShortcut(shortcut));
assert(isHeritageShortcut({...shortcut,key:'Ó'}));
assert(isHeritageShortcut({...shortcut,key:'˙'}));
assert(isHeritageShortcut({...shortcut,code:undefined,key:'h'}));
for(const invalid of [{code:'KeyJ'},{altKey:false},{shiftKey:false},{ctrlKey:true},{metaKey:true},{repeat:true},{isComposing:true},{defaultPrevented:true},{target:{closest:()=>true}}])assert(!isHeritageShortcut({...shortcut,...invalid}));
console.log('Heritage Mac Option+Shift+H, Windows shortcut and input safety checks passed');
