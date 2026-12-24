import assert from 'node:assert/strict';
import {slotKey,orderSlots,groupedPeriods,classContext,matchesHomeroom,subjectMatrix} from '../src/features/pek-timetable/teaching-insights.mjs';
const slots=[
  {teacherId:'a',className:'12.6',subject:'Tiếng Anh',day:2,shift:'C',period:1},
  {teacherId:'b',className:'12.6',subject:'Toán',day:2,shift:'S',period:5},
  {teacherId:'c',className:'12.6',subject:'Văn',day:2,shift:'C',period:2},
  {teacherId:'b',className:'12.6',subject:'Toán',day:3,shift:'S',period:1},
  {teacherId:'a',className:'11.3',subject:'Tiếng Anh',day:2,shift:'C',period:2},
  {teacherId:'d',className:'12.6',subject:'Tiếng Anh',day:3,shift:'C',period:1},
];
assert.equal(orderSlots(slots)[0].teacherId,'b');
const context=classContext(slots,slots[0]);
assert.equal(context.previous.teacherId,'b');assert.equal(context.next.teacherId,'c');
assert.equal(context.week.length,5);assert.equal(context.colleagues[0].periods,2);
assert.equal(groupedPeriods(slots,s=>s.className).reduce((n,r)=>n+r.periods,0),slots.length);
const matrix=subjectMatrix(slots.filter(s=>s.subject==='Tiếng Anh'));
assert.deepEqual(matrix.classes,['11.3','12.6']);assert.equal(matrix.rows[0].counts['12.6'],1);
assert.equal(matrix.rows.reduce((n,r)=>n+r.periods,0),3);
assert.equal(matchesHomeroom({className:'Lớp 12.6'},'12.6'),true);
assert.equal(matchesHomeroom({className:'12.60'},'12.6'),false);
assert.equal(matchesHomeroom(null,'12.6'),false);
assert.equal(classContext(slots,null),null);
assert.equal(new Set(slots.map(slotKey)).size,slots.length);
console.log('PASS: planned-period grouping, chronological context, shared teachers, matrix and exact homeroom matching.');
