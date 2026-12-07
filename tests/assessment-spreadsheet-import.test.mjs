import test from 'node:test';
import assert from 'node:assert/strict';
import { DETAIL_HEADERS, EXCEL_DETAIL_HEADERS, parseAssessmentCsv, planAssessmentImport } from '../src/utils/lessonCheckAssessmentImport.js';

const roster=[{className:'12.6',grade:'12',students:[{ref:'r1',code:'CP-TEST',fullName:'Học sinh A'}]}];
const summary=parseAssessmentCsv('\uFEFF"Học sinh","Mã HS","Số lần đánh giá","Điểm TB /10","Chuyên đề","Lần gần nhất"\r\n"Học sinh A","CP-TEST","3","8.70","Vocabulary, Grammar","18:24 22/10/2026"');
const prior=[8.1,9,9].map((grade10,i)=>({className:'12.6',studentCode:'CP-TEST',studentRef:'r1',sessionId:'s'+i,grade10,focusArea:i===1?'grammar':'vocabulary',completedAt:'2026-10-'+(20+i)+'T11:24:00Z'}));
const detail=['Học sinh A','CP-TEST','12.6','Vocabulary','Unit 5','07/12/2026','8,5'];
test('legacy quoted CSV: identical existing summary is skipped',()=>{
  assert.equal(summary[1][4],'Vocabulary, Grammar');
  const plan=planAssessmentImport(summary,roster,prior,[]);
  assert.equal(plan.entries[0].status,'skip');assert.equal(plan.payloads.length,0);
});
test('missing detail is never fabricated',()=>{
  const plan=planAssessmentImport(summary,roster,[],[]);
  assert.equal(plan.entries[0].status,'error');assert.equal(plan.payloads.length,0);
});
test('new detailed row, decimal comma and Vietnam date',()=>{
  const p=planAssessmentImport([DETAIL_HEADERS,detail],roster,[],[]);
  assert.equal(p.payloads[0].results[0].grade10,8.5);
  assert.equal(p.payloads[0].completedAt,'2026-12-06T17:00:00.000Z');
});
test('wrong class, invalid score/date, blank roster row',()=>{
  const rows=[DETAIL_HEADERS,[...detail.slice(0,2),'11.3',...detail.slice(3)],[...detail.slice(0,6),'11'],[...detail.slice(0,5),'31/02/2026','8'],[...detail.slice(0,3),'','','','']];
  const p=planAssessmentImport(rows,roster,[],[]);
  assert.deepEqual(p.entries.map(r=>r.status),['error','error','error','skip']);
  assert.equal(p.payloads.length,0);
});
test('reimport skips exact detailed result and rejects changed result',()=>{
  const r={...prior[0],activityTitle:'Unit 5',grade10:8.5,completedAt:'2026-12-06T17:00:00.000Z'};
  assert.equal(planAssessmentImport([DETAIL_HEADERS,detail],roster,[r],[]).entries[0].status,'skip');
  assert.equal(planAssessmentImport([DETAIL_HEADERS,detail],roster,[{...r,grade10:7}],[]).entries[0].status,'error');
});

test('DULIEU eight-column layout imports Excel serial date and time and resolves unique class/name',()=>{
 const detail=['12.6','Học sinh A',1,46235,0.34027777777777779,'The Last Rope','Vocabulary',6.13];
 const p=planAssessmentImport([EXCEL_DETAIL_HEADERS.slice(0,8),detail],roster,[],[]);
 assert.equal(p.entries[0].status,'ready');
 assert.equal(p.payloads[0].completedAt,'2026-08-01T01:10:00.000Z');
 assert.equal(p.payloads[0].results[0].studentCode,'CP-TEST');
});
test('native Excel template blank row is skipped',()=>{
 const p=planAssessmentImport([EXCEL_DETAIL_HEADERS,['12.6','Học sinh A',1,'','','','','','CP-TEST']],roster,[],[]);
 assert.equal(p.entries[0].status,'skip');
});
