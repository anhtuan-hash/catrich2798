import assert from 'node:assert/strict';import {initial,readCat,writeCat,updateCat,routine,hueHour,hueDay} from '../src/features/meo-ngu/model.mjs';
let s=initial();const t=Date.parse('2027-01-01T03:00:00Z');
s=updateCat(s,{type:'visit'},t);assert.equal(s.bond,13);assert.equal(updateCat(s,{type:'visit'},t),s);
for(let i=1;i<=20;i++)s=updateCat(s,{type:['pet','feed','play'][i%3]},t+i*2000);assert.equal(s.gifts.length,4);assert.equal(s.pets+s.meals+s.plays,20);
assert.equal(updateCat(s,{type:'pet'},t+40001),s);s=updateCat(s,{type:'place',place:'pond'},t);assert.equal(s.place,'pond');assert.equal(updateCat(s,{type:'place',place:'bad'},t),s);
const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};writeCat(storage,'a',s);assert.deepEqual(readCat(storage,'a'),s);assert.deepEqual(readCat(storage,'b'),initial());m.set('c','bad');assert.deepEqual(readCat(storage,'c'),initial());assert.equal(hueHour(new Date(t)),10);assert.equal(routine(23),'sleep');assert.equal(routine(8),'sun');console.log('Mèo Ngự model: all assertions passed');
