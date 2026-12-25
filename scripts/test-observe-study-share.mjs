import assert from 'node:assert/strict';
import {newStudy} from '../public/observe-preview/lesson-study.js';
import {sharedStudy,importSharedStudy} from '../public/observe-preview/study-share.js';
const id='11111111-1111-4111-8111-111111111111',x=newStudy({title:'Questions',question:'How?',owner:'Test'},'2026-12-25');
x.cycles[0].sessionId='private'; x.secret='private';x.tasks.push({id:'t',title:'Task'});
const s=sharedStudy(x,id);assert.equal(s.id,id);assert.equal(s.cycles[0].sessionId,'');assert.equal(s.secret,undefined);assert.equal(s.tasks.length,1);
const a=importSharedStudy([x],x,id);assert.equal(a.length,2);assert.equal(a[0],x);
assert.throws(()=>importSharedStudy(a,x,id));assert.equal(importSharedStudy(a,x,id,true).length,2);assert.throws(()=>sharedStudy(x,'invalid'));assert.throws(()=>sharedStudy(null));
console.log('PASS study collaboration data validation, private link removal, copy isolation, explicit replacement');
