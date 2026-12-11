import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=read('src/pages/GradebookStudio.jsx');
const engine=read('src/components/gradebook/GradebookMacEngine.jsx');
const shell=read('src/features/gradebook/shell/GradebookShell.jsx');
const css=read('src/features/gradebook/design-system/workspace.css');
const shellCss=read('src/features/gradebook/design-system/shell.css');

const workspace=read('src/components/gradebook/GradebookWorkspace.jsx');
const overview=read('src/features/gradebook/components/GradebookOverview.jsx');
test('Approved shared hero replaces retired Material 3 illustration',()=>{
 assert.match(page,/<GradebookHero/);assert.match(shell,/className="aug-hero-art"/);assert.match(shell,/data-hero-media/);
 assert.match(shell,/src=\{source\}/);assert.match(page,/gradebookHeroHasMedia/);
 assert.doesNotMatch(page+workspace,/GradebookColorfulWorkspace|GradebookApprovedMockupFour|GradebookEditorialV2/);
});
test('Overview receives live progress and assigned-class data',()=>{
 assert.match(page,/<GradebookOverview portfolio=\{portfolio\} progress=\{portfolio.progress\}/);
 assert.match(engine,/<GradebookOverview mockExams=\{mockExams\} mockEligible=\{showMockExams\} students=\{students\}/);
 assert.match(overview,/portfolio/);assert.match(overview,/progress/);
 assert.match(engine,/completedFourRounds = students.filter/);
});
test('Teachers retain assignment, subject, roster and student support paths',()=>{
 assert.match(page,/const openAssignment = async/);
 assert.match(page,/switchGradebookClass\(event.target.value\)/);
 assert.match(page,/if \(!canLeaveGradebook\(\)\) return/);
 assert.match(page,/lifecycle.rosterEditable \? <SubjectStudentsTab/);
 assert.match(page,/onAdd=\{\(\)=>setCreateOpen\(true\)\}/);
 assert.match(engine,/\{classManagement\}\{teachingOverview\}/);
 assert.match(engine,/onClick=\{openSubject\}/);
 assert.match(workspace,/onClick=\{openStudentSupport\}/);
});
test('Scores and exports preserve guards and scroll geometry',()=>{
 assert.match(engine,/gradeRoundBonus\(activeRound/);
 assert.match(engine,/roundScore\(activeRound,student.id,studentIds\)/);
 assert.match(engine,/await onCommit\(/);
 assert.match(engine,/onClick=\{save\}/);assert.match(engine,/onClick=\{discard\}/);
 assert.match(engine,/onClick=\{openClassGradebook\}/);assert.match(engine,/onClick=\{openStudentReport\}/);
 assert.match(css,/\.aug-data-scroll\{[^}]*overflow:auto/);
 assert.match(css,/gbmac-pin-index[^}]*position:sticky;left:0/);
 assert.match(css,/gbmac-pin-name[^}]*position:sticky;left:44px/);
 assert.match(engine,/disabled=\{finalized\}/);
});
test('Scoped styling remains responsive',()=>{
 assert.doesNotMatch(css+shellCss,/\.brian-nav|\.bes-top-chrome|\.signature-footer|html body footer/);
 assert.match(css,/@media\(max-width:767px\)/);
 assert.match(shellCss,/@media\(max-width:1023px\)/);
 for(const style of [css,shellCss])assert.equal((style.match(/\{/g)||[]).length,(style.match(/\}/g)||[]).length);
});
