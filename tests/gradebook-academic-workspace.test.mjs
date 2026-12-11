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

test('Native hero and single active scoring engine replace legacy injected UI',()=>{
 assert.match(page,/<GradebookHero/);assert.match(page,/GradebookShell/);
 assert.match(workspace,/<GradebookMacEngine/);
 for(const legacy of ['GradebookEditorialV2','GradebookMaterialHeroRuntime','GradebookColorfulWorkspace','GradebookApprovedV2','GradebookApprovedMockupFour','installGradebookMaterialHero'])assert.ok(!workspace.includes(legacy)&&!page.includes(legacy),legacy);
});
test('Records, permissions, assignments and export remain connected',()=>{
 assert.match(page,/const openAssignment = async/);assert.match(page,/const switchGradebookClass = \(nextId\) =>/);
 assert.match(page,/if \(!canLeaveGradebook\(\)\) return/);assert.match(page,/lifecycle.rosterEditable/);
 assert.match(page,/SubjectStudentsTab/);assert.match(page,/onCommit=\{commit\}/);
 assert.match(engine,/classManagement/);assert.match(engine,/teachingOverview/);
 assert.match(engine,/onClick=\{openStudentReport\}/);assert.match(engine,/onClick=\{openClassGradebook\}/);
 assert.match(workspace,/openStudentSupport/);assert.match(engine,/onClick=\{save\}/);assert.match(engine,/onClick=\{discard\}/);
 assert.match(engine,/await onCommit\(/);assert.match(engine,/isGradebookFinalized/);
});
test('Score table scrolls and freezes roster columns',()=>{
 assert.match(css,/\.aug-data-scroll/);assert.match(css,/gbmac-pin-index[^}]*position:sticky;left:0/);
 assert.match(css,/gbmac-pin-name[^}]*position:sticky;left:44px/);
 const mac=read('src/components/gradebook/GradebookMacEngine.css');
 assert.match(mac,/\.gbmac-table-viewport\s*\{[\s\S]*?overflow:auto/);
 assert.match(mac,/\.gbmac-table thead th[\s\S]*?position:sticky;top:0/);
 assert.match(engine,/activeRound\.columns\.length \* 104/);assert.match(mac,/focus-visible/);
});
test('Sidebar and inner scrolling remain scoped and responsive',()=>{
 assert.match(shellCss,/\.aug-scroll-area\{overflow:auto/);
 assert.match(shellCss,/\.aug-sidebar-drawer\[open\]/);
 assert.match(shellCss,/@media\(max-width:1023px\)/);
 assert.doesNotMatch(css+shellCss,/\.brian-nav|\.bes-top-chrome|html body footer|\.signature-footer/);
});
test('Score view, optional reports and controls remain distinct',()=>{
 assert.match(engine,/const scoreScreen=studioScreen==='grades'\|\|studioScreen==='mock'/);
 assert.match(engine,/className="ags-grade-content" hidden=\{!scoreScreen/);
 assert.match(engine,/studioScreen==='reports'\?<WorkspaceToolbar/);
 assert.match(engine,/gradeRoundBonus\(activeRound,student.id,studentIds\)/);
 assert.match(engine,/roundScore\(activeRound,student.id,studentIds\)/);
});
