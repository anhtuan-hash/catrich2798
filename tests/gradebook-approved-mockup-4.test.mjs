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

test('Previous mockup is superseded by the shared application shell',()=>{
 assert.match(page,/<GradebookShell/);assert.match(page,/<GradebookHero/);
 assert.match(page,/<ScrollArea screen=\{studioScreen\}>/);
 assert.match(engine,/\{classManagement\}\{teachingOverview\}/);
 assert.match(shell,/SCREENS.map/);
 assert.match(engine,/aug-regular-toolbar/);
 assert.match(workspace,/gbmac-support-tools/);
 assert.doesNotMatch(workspace,/import gradebookMockupFourCss/);
});
test('Header action requests remain class-scoped and invoke existing report dialogs',()=>{
 assert.match(page,/gradebookAction=\{gradebookAction\}/);
 assert.match(page,/\{ action, workspaceId, seq:/);
 assert.match(engine,/gradebookAction\.workspaceId !== workspace\.id/);
 assert.match(engine,/gradebookAction.action === 'summary'/);
 assert.match(engine,/gradebookAction.action === 'pdf'\) openStudentReport\(\)/);
 assert.match(engine,/gradebookAction.action === 'class-report'\) openClassGradebook\(\)/);
});
