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

test('Current shared Gradebook hero is native and class changes preserve unsaved scores',()=>{
 assert.match(page,/<GradebookShell/);assert.match(page,/<GradebookHero/);
 assert.match(shell,/className="aug-hero"/);assert.match(shell,/data-hero-config/);
 assert.match(page,/switchGradebookClass\(event.target.value\)/);
 assert.match(page,/const switchGradebookClass = \(nextId\) => \{[\s\S]*?if \(!canLeaveGradebook\(\)\) return/);
 assert.match(page,/const canLeaveGradebook = \(\) => !gradebookDirty/);
 assert.doesNotMatch(workspace,/installGradebookMaterialHero|GradebookEditorialV2|GradebookMaterialHeroRuntime|GradebookColorfulWorkspace|GradebookApprovedV2|GradebookApprovedMockupFour/);
 assert.match(page,/import '\.\.\/features\/gradebook\/design-system\/shell.css'/);
});
test('Class-management, assignments, support, grading and export actions remain wired',()=>{
 assert.match(page,/const openAssignment = async/);assert.match(page,/await openAssignment\(assignment\)/);
 assert.match(page,/onAdd=\{\(\)=>setCreateOpen\(true\)\}/);
 assert.match(page,/lifecycle.rosterEditable \? <SubjectStudentsTab/);
 assert.match(page,/classManagement=\{classManagement\}/);
 assert.match(workspace,/onClick=\{openStudentSupport\}/);
 assert.match(engine,/onClick=\{save\}/);assert.match(engine,/onClick=\{discard\}/);
 assert.match(engine,/onClick=\{openClassGradebook\}/);assert.match(engine,/onClick=\{openStudentReport\}/);
 assert.match(workspace,/<GradebookMacEngine key=\{props.workspace\?\.id\}/);
});
test('Score persistence and automatic scoring remain connected',()=>{
 assert.match(engine,/gradeRoundBonus\(activeRound,student.id,studentIds\)/);
 assert.match(engine,/roundScore\(activeRound,student.id,studentIds\)/);
 assert.match(engine,/await onCommit\(/);
 for(const table of ['regularTable','examTable','summaryTable'])assert.ok(engine.includes('const '+table+' = '));
 assert.match(engine,/value=\{activeSubjectKey\} onChange=\{\(event\)=>setActiveSubjectKey\(event.target.value\)\}/);
 assert.match(engine,/disabled=\{finalized\}/);assert.match(page,/onCommit=\{commit\}/);
});
test('Shared Gradebook CSS does not override global navigation or footer',()=>{
 for(const style of [css,shellCss]){assert.doesNotMatch(style,/\.brian-nav|\.bes-top-chrome|\.signature-footer|html body footer/);assert.equal((style.match(/\{/g)||[]).length,(style.match(/\}/g)||[]).length);}
 assert.match(shellCss,/@media\(max-width:767px\)/);
});
