import assert from 'node:assert/strict';
import { normalizeTeacherScoreInput, scoreEntryDraftIsAllowed } from '../src/utils/gradebookScoreEntry.mjs';

const examples = [
  ['', ''],
  ['0', '0'],
  ['9', '9'],
  ['10', '10'],
  ['100', '10'],
  ['96', '9.6'],
  ['85', '8.5'],
  ['818', '8.2'],
  ['825', '8.3'],
  ['999', '10'],
  ['8.25', '8.25'],
  ['8,25', '8.25'],
  ['8.5', '8.5'],
  ['0.5', '0.5'],
  ['.5', '0.5'],
  [' 96 ', '9.6'],
];
for (const [input, expected] of examples) {
  assert.equal(normalizeTeacherScoreInput(input), expected,
    `Shorthand parse failed: ${JSON.stringify(input)} should become ${expected}`);
}
for (const input of ['10.5', '99.9', '8188', '-1', 'abc', '.']) {
  assert.equal(normalizeTeacherScoreInput(input), null,
    `Invalid score should not be committed: ${input}`);
}
for (const [draft, valid] of [['818', true], ['9.', true], ['8,', true], ['8.25', true], ['8188', false], ['12.345', false]]) {
  assert.equal(scoreEntryDraftIsAllowed(draft), valid,
    `Draft acceptance mismatch: ${draft}`);
}
console.log('Gradebook shorthand entry: all normalization and validation checks passed.');


const {buildMockProgressMap}=await import('../src/utils/gradebookOverview.js');
const students=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'},{id:'d',name:'D'},{id:'e',name:'E'},{id:'inactive',active:false}];
const exams=[{id:'1',scores:{a:'0',b:'8',c:'5',d:'',e:'9',inactive:'3'}},{id:'2',scores:{a:'',b:'7',c:'5',d:'6',e:'11'}},{id:'3',scores:{a:'2,5',b:'6',c:'5',d:'',e:''}}];
const snapshot=JSON.stringify({students,exams});
const mock=buildMockProgressMap(students,exams);
assert.equal(mock.rows.length,5);
assert.deepEqual(mock.rows[0].scores,[0,null,2.5]);
assert.deepEqual(mock.rows[0].changes,[null,null,null]);
assert.equal(mock.rows[0].delta,2.5);
assert.deepEqual(mock.rows[1].changes,[null,-1,-1]);
assert.equal(mock.rows[2].delta,0);
assert.equal(mock.rows[3].delta,null);
assert.equal(mock.rows[4].delta,null);
assert.deepEqual([mock.improved,mock.unchanged,mock.declined,mock.incomparable],[1,1,1,2]);
assert.ok(Math.abs(mock.meanDelta-0.5/3)<1e-10);
assert.equal(buildMockProgressMap(students,[]).meanDelta,null);
assert.equal(JSON.stringify({students,exams}),snapshot);
console.log('Mock exam progression: zero, missing marks, paired changes, active roster and immutability passed.');

const {selectMockProgressGroup}=await import('../src/utils/gradebookOverview.js');
const roster=[{id:'a',name:'A'}];
const emptyGroup={key:'empty',students:roster,mockExams:[]};
const blankGroup={key:'blank',students:roster,mockExams:[{id:'1',scores:{a:''}}]};
const scoredGroup={key:'scored',students:roster,mockExams:[{id:'1',scores:{a:0}}]};
const comparableGroup={key:'comparable',students:roster,mockExams:[{id:'1',scores:{a:5}},{id:'2',scores:{a:6}}]};
assert.equal(selectMockProgressGroup([emptyGroup,scoredGroup]),scoredGroup);
assert.equal(selectMockProgressGroup([emptyGroup,blankGroup,scoredGroup]),scoredGroup);
assert.equal(selectMockProgressGroup([scoredGroup,comparableGroup]),comparableGroup);
assert.equal(selectMockProgressGroup([emptyGroup,blankGroup]),blankGroup);
assert.equal(selectMockProgressGroup([emptyGroup,scoredGroup],'empty'),emptyGroup);
assert.equal(selectMockProgressGroup([emptyGroup,scoredGroup],'deleted'),scoredGroup);
assert.equal(selectMockProgressGroup([]),undefined);
console.log('PASS: mock map defaults to scored classes, prioritizes comparable results, preserves explicit choice and zero.');

const {buildMockTrend}=await import('../src/utils/gradebookOverview.js');
const wave=buildMockTrend([7,8,7.5,null,9,null]);
assert.deepEqual(wave.points.map(p=>[p.index,p.offset]),[[0,0],[1,1],[2,.5],[4,2]]);
assert.deepEqual(wave.segments.map(s=>[s.change,s.gap]),[[1,false],[-.5,false],[1.5,true]]);
assert.equal(wave.delta,2);
assert.deepEqual(buildMockTrend([null,7,8]).points,[]);
assert.equal(buildMockTrend([null,7,8]).delta,null);
assert.equal(buildMockTrend([0,null,2.5]).delta,2.5);
assert.equal(buildMockTrend([9,null,null]).delta,null);
assert.equal(buildMockTrend([8,9,8]).delta,0);
assert.equal(buildMockTrend([9,8,7]).delta,-2);
const absentBaseline=buildMockProgressMap([{id:'a'}],[{scores:{}},{scores:{a:7}},{scores:{a:8}}]);
assert.equal(absentBaseline.rows[0].changes[2],1);
assert.equal(absentBaseline.rows[0].delta,null);
assert.equal(absentBaseline.incomparable,1);
console.log('PASS: fixed first-attempt baseline, signed changes, real gap segments, zero and missing baseline.');
