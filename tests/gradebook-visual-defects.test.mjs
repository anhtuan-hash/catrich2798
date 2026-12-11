import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=read('src/pages/GradebookStudio.jsx');
const engine=read('src/components/gradebook/GradebookMacEngine.jsx');
const workspace=read('src/components/gradebook/GradebookWorkspace.jsx');
const shell=read('src/features/gradebook/shell/GradebookShell.jsx');
const css=read('src/features/gradebook/design-system/workspace.css');
const shellCss=read('src/features/gradebook/design-system/shell.css');

test('Compact grade controls are in the current toolbar, with protected edit actions',()=>{
 assert.match(engine,/aug-regular-toolbar/);assert.match(engine,/aug-regular-actions/);
 assert.match(engine,/onClick=\{addRegularColumn\}/);assert.match(engine,/disabled=\{finalized\}/);
 assert.match(engine,/QuickGradeImport/);assert.match(css,/\.aug-regular-toolbar\{display:flex/);
});
test('Report actions retain XLSX and PDF export in a responsive layout',()=>{
 assert.match(engine,/onClick=\{openClassGradebook\}/);assert.match(engine,/onClick=\{openStudentReport\}/);
 assert.match(engine,/Sổ điểm cả lớp <small>XLSX<\/small>/);
 assert.match(engine,/Phiếu điểm cá nhân <small>PDF<\/small>/);
 assert.match(css,/\.aug-report-choices\{display:grid/);
 assert.match(css,/@media\(max-width:767px\)\{\.august-gradebook \.aug-report-choices\{grid-template-columns:minmax\(0,1fr\)/);
});
test('Score tabs and save controls remain visible in the score workspace',()=>{
 assert.match(engine,/aug-tabs aug-tabs-scores/);assert.match(engine,/VIEWS.filter/);
 assert.match(engine,/onClick=\{save\}/);assert.match(engine,/disabled=\{!dirty\|\|savePending\}/);
 assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
});
test('Score calculations, persistence and lock guards are retained',()=>{
 assert.match(engine,/gradeRoundBonus\(activeRound,student.id,studentIds\)/);
 assert.match(engine,/roundScore\(activeRound,student.id,studentIds\)/);
 assert.match(engine,/await onCommit\(/);assert.match(engine,/onClick=\{addRegularColumn\}/);
 assert.match(engine,/if \(finalized \|\| !activeRound\) return/);
 assert.doesNotMatch(css,/\.brian-nav|\.bes-top-chrome|\.signature-footer|html body footer/);
});
