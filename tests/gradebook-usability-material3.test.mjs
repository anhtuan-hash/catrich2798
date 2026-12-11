import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const css=load('src/features/gradebook/design-system/workspace.css');
const shellCss=load('src/features/gradebook/design-system/shell.css');
const page=load('src/pages/GradebookStudio.jsx');
const productivityCss=load('src/components/gradebook/GradebookProductivityPanel.css');
const editor=load('src/components/gradebook/GradebookMacEngine.jsx');
const productivity=load('src/components/gradebook/GradebookProductivityPanel.jsx');

test('scores display in an independent scrolling area, with the whole filtered roster',()=>{
  assert.match(editor,/<DataTable className="gbmac-table-viewport" ref=\{scoreTableRef\}/);
  assert.match(editor,/visibleStudents\.map\(\(student\)/);
  assert.match(editor,/filterGradebookStudentView/);
  assert.match(css,/\.aug-data-scroll\{[^}]*overflow:auto/);
  assert.match(css,/gbmac-pin-index[^}]*position:sticky;left:0/);
  assert.match(css,/gbmac-pin-name[^}]*position:sticky;left:44px/);
  assert.match(shellCss,/\.aug-scroll-area\{overflow:auto/);
});
test('semester selection and all seven score views remain available',()=>{
  assert.match(page,/<option value="semester1">/);
  assert.match(page,/<option value="semester2">/);
  assert.match(editor,/VIEWS\.filter\(item=>item.id!=='mock'\)\.map/);
  for(const id of ['regular-0','regular-1','regular-2','regular-3','midterm','final','summary'])assert.ok(editor.includes(id),id);
  assert.match(css,/@media\(max-width:767px\)/);
  assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
});
test('Excel import is opt-in, with preview, error checking and finalization guards',()=>{
  assert.match(productivity,/const \[importMode,setImportMode\]=useState\('paste'\)/);
  assert.match(productivity,/<section className="gb-prod-excel" hidden=\{importMode!=='excel'\}>/);
  assert.match(productivity,/loadExcel\(file\)/);
  assert.match(productivity,/applyExcel/);
  assert.match(productivity,/readGradebookXlsx/);
  assert.match(productivity,/if\(!excelReview\|\|finalized\|\|!excelSummary\?\.entries\.length\|\|excelSummary\.errors\.length\)return/);
  assert.match(editor,/function QuickGradeImport/);
  assert.match(editor,/preview\.errors\.length/);
  assert.match(editor,/onApplyAll\(importEntries,preview\.newColumns\|\|\[\]\)/);
  assert.match(editor,/if\(finalized\|\|savePending\|\|!quickColumns\.length\)return/);
});
test('preserve calculations, permissions, undo and exports',()=>{
  assert.match(editor,/gradeRoundBonus\(activeRound/);
  assert.match(editor,/roundScore\(activeRound,student\.id,studentIds\)/);
  assert.match(editor,/await onCommit\(/);
  assert.match(editor,/disabled=\{finalized\}/);
  assert.match(editor,/onClick=\{save\}/);
  assert.match(editor,/onClick=\{discard\}/);
  assert.match(editor,/onClick=\{openClassGradebook\}/);
  assert.match(editor,/onClick=\{openStudentReport\}/);
  assert.match(editor,/GradebookProductivityPanel/);
});
test('strict route scoping: no global nav/footer selectors or extra CSS authorities',()=>{
  assert.doesNotMatch(css+shellCss+productivityCss,/(?:\.brian-nav|\.bes-top-chrome|\.signature-footer|html body footer)/);
  for(const source of [css,shellCss,productivityCss]) assert.equal((source.match(/\{/g)||[]).length,(source.match(/\}/g)||[]).length);
});
