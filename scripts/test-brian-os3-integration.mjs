import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crystalFit} from '../src/features/brian-os/crystalEngine.mjs';
import {openWindow,clampRect,updateWindow,permittedWindows} from '../src/features/brian-os/windowModel.mjs';
let list=openWindow([],'world','teaching',1);
assert.equal(list.length,1);
list=updateWindow(list,'world',{min:true});
list=openWindow(list,'world','personal',2);
assert.equal(list.length,1,'a single Koi instance across spaces');
assert.equal(list[0].min,false);assert.equal(list[0].space,'personal');
assert.equal(permittedWindows(list,()=>false).length,0);
assert.deepEqual(clampRect({x:200,y:200,width:960,height:690},{width:400,height:350}),{x:0,y:0,width:400,height:350});
const src=readFileSync(new URL('../src/features/brian-os/BrianOS3Workspace.jsx',import.meta.url),'utf8');
assert.match(src,/import\('\.\.\/koi-garden\/Garden\.jsx'\)/);
assert.match(src,/<Garden currentUser=\{currentUser\}/);
assert.match(src,/canUseKoiGarden\(currentUser\)/);
assert.doesNotMatch(src,/<iframe|https:\/\/esl-brian/);
assert.match(src,/FocusNotes\.jsx/);assert.match(src,/KnowledgeHub\.jsx/);assert.match(src,/TimetablePage\.jsx/);
assert.match(src,/case 'spotlight':return <div className="bos3-tools" data-bes-keep-search="true">/);
console.log('Window model, original component wiring, permission guard and no iframe passed.');

for (const [w,h] of [[640,350],[320,230],[180,320],[700,160],[320,320]]) {
 const axes=[1.67,.99,.72], [x,y]=crystalFit(w,h,axes);
 assert.ok(Math.abs(x*w-y*h)<1e-9,'projection maintains physical aspect ratio');
 assert.ok(x*axes[0]*1.19<=.91+1e-10 && y*axes[1]*1.19<=.91+1e-10,'mesh fits within viewport');
}
const css=readFileSync(new URL('../src/features/brian-os/brian-os3.css',import.meta.url),'utf8');
assert.match(css,/liquid-assets\/background\.webp/);
assert.match(css,/bos3-sculpture::before/);
assert.match(src,/className="crystal-caption" data-i18n-ignore/);
console.log('Crystal projection, production artwork and independent label layer passed.');

const parent=readFileSync(new URL('../src/features/brian-os/BrianOS.jsx',import.meta.url),'utf8');
assert.match(src,/renderer:v.renderer==='webgl'\?'webgl':'original'/);
assert.match(src,/renderer:'original'/);
assert.match(src,/renderOriginal\(\{activate:originalActivate,onOpenWorkspace:/);
assert.match(parent,/renderOriginal=\{\(\{activate:desktopActivate,onOpenWorkspace\}\)=><BrianOSSurface/);
assert.match(parent,/onOpenWorkspace\|\|\(\(\)=>openControl\(\)\)/);
assert.match(src,/koi:'world'/);
assert.match(src,/config\.renderer!=='webgl'/);
assert.match(src,/disabled=\{windows.some\(w=>w.id!=='studio'\)\}/);
console.log('Production surface mounted by default, native windows preserved, experimental mode explicit.');
