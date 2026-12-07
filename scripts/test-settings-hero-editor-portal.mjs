import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const names=['HomeHeroCmsEditor','DashboardHeroEditor','HomeroomHeroEditor','GradebookHeroEditor','LessonCheckHeroEditor'];
for(const name of names){const s=read('src/components/'+name+'.jsx');assert.match(s,/fromSettings = false/);assert.match(s,/data-settings-hero-editor=\{fromSettings/);assert.match(s,/createPortal/);}
const home=read('src/components/HomeHeroCmsEditor.jsx');
for(const name of ['HomeHeroCmsEditor.css','HomeHeroCmsPreviewDock.css','HomeHeroCmsEditorInteractionFix.css','HomeHeroCmsEditorDrawer.css'])assert.ok(home.includes(name));
const css=read('src/components/settings/SettingsHeroManager.css');
assert.match(css,/visibility:hidden!important;pointer-events:none!important/);
assert.match(css,/position:fixed!important;inset:0!important;z-index:200100!important/);
const mgr=read('src/components/settings/SettingsHeroManager.jsx');
assert.match(mgr,/fromSettings onPreview=/);assert.match(mgr,/HomePreviewDock open/);assert.match(mgr,/returnFocus.current\?\.focus/);
assert.match(read('src/pages/Settings.jsx'),/event.defaultPrevented \|\| \(activeModule === 'hero'/);
console.log('Hero editor portal integration source checks passed');
