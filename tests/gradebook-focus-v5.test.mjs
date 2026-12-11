import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {summarizeGradebookProgress} from '../src/utils/gradebookProgressDeck.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=read('src/pages/GradebookStudio.jsx');
const engine=read('src/components/gradebook/GradebookMacEngine.jsx');
const shell=read('src/features/gradebook/shell/GradebookShell.jsx');
const css=read('src/features/gradebook/design-system/workspace.css');
const shellCss=read('src/features/gradebook/design-system/shell.css');

assert.match(page,/<GradebookShell/);
assert.match(page,/switchGradebookClass\(event.target.value\)/);
assert.match(engine,/const \[missingOnly, setMissingOnly\] = useState\(false\)/);
assert.match(engine,/const scoreScreen=studioScreen==='grades'\|\|studioScreen==='mock'/);
assert.match(engine,/className="ags-grade-content" hidden=\{!scoreScreen/);
assert.match(engine,/studioScreen==='reports'\?<WorkspaceToolbar/);
assert.match(engine,/focusNextEmptyScore/);
assert.match(engine,/onClick=\{focusNextEmptyScore\}/);
assert.match(engine,/onBulkPaste=\{bulkPasteMockExam\} onSetLock=\{setMockExamLock\}/);
assert.match(engine,/gradeRoundBonus\(activeRound,student\.id,studentIds\)/);
assert.match(engine,/roundScore\(activeRound,student\.id,studentIds\)/);
assert.match(engine,/onChange=\{\(value\) => updateRegularScore\(student.id,column.id,value\)\}/);
assert.match(engine,/if \(!dirty \|\| savePending\) return;/);
assert.match(engine,/const commitResult = await onCommit/);
assert.match(engine,/const statusText=savePending\?'Đang lưu…':dirty\?'Chưa lưu':'Đã lưu'/);
assert.match(engine,/disabled=\{finalized\}/);
assert.match(css,/\.aug-regular-toolbar\{display:flex/);
assert.match(css,/\.aug-data-scroll\{[^}]*overflow:auto/);
assert.match(shellCss,/\.aug-scroll-area\{overflow:auto/);
assert.match(shellCss,/@media\(prefers-reduced-motion:reduce\)/);
assert.doesNotMatch(css+shellCss,/\.brian-nav\b|\.bes-top-chrome|html body footer/);
assert.match(read('src/components/gradebook/GradebookMockExams.jsx'),/selectVisibleMockExams/);
const score= summarizeGradebookProgress([{id:'a'},{id:'b'}],{
 regular:Array.from({length:4},()=>({columns:[{id:'x'}],scores:{a:{x:'0'},b:{x:''}}})),
 midterm:{scores:{a:'7'}},final:{scores:{}}
});
assert.equal(score.filled,5);
assert.equal(score.total,12);
assert.equal(score.missing,7);
console.log('PASS current score workspace: save, separate reports, mocks, responsive and zero scores');
