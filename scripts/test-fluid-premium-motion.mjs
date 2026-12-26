import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=readFileSync(new URL('../src/utils/globalMotionSystem.js',import.meta.url),'utf8');
// Scope to pure preset/math functions: runtime imports are replaced only in this test.
const source=file.replace(/^import .*;\r?\n/gm,'');
const mod=await import('data:text/javascript;base64,'+Buffer.from('const normalizeEventPopupMotion = value => value || {};\n'+source).toString('base64'));
const {configFromMotionPreset,normalizeGlobalMotionConfig,getMotionTimings,readMotionDuration,MOTION_LIBRARY,GLOBAL_MOTION_PRESETS}=mod;
assert.equal(configFromMotionPreset().preset,'fluid-premium');
for(const id of ['fluid-premium','cinematic-editorial','minimal-motion','editorial-calm','material-clean','fluent','metro','no-motion']){
 const c=configFromMotionPreset(id); assert.equal(c.preset,id);
 for(const [slot,choice] of Object.entries(c.slots)) assert.ok(MOTION_LIBRARY[slot].options.some(o=>o.id===choice),slot+': '+choice);
 assert.equal(normalizeGlobalMotionConfig({...c,intensity:100}).preset,id);
}
const fluid=configFromMotionPreset(), cinematic=configFromMotionPreset('cinematic-editorial'), minimal=configFromMotionPreset('minimal-motion');
assert.ok(getMotionTimings(cinematic).enter>getMotionTimings(fluid).enter);
assert.ok(getMotionTimings(fluid).enter>getMotionTimings(minimal).enter);
assert.ok(getMotionTimings(fluid).exit<getMotionTimings(fluid).enter);
assert.equal(getMotionTimings({...fluid,intensity:0}).pressScale,1);
assert.equal(normalizeGlobalMotionConfig({...fluid,intensity:-20}).intensity,0);
assert.equal(normalizeGlobalMotionConfig({...fluid,intensity:120}).intensity,100);
assert.equal(getMotionTimings(minimal).lift,0);
assert.equal(normalizeGlobalMotionConfig({...fluid,slots:{...fluid.slots,modal:'fade'}}).preset,'custom');
assert.equal(normalizeGlobalMotionConfig({...fluid,eventPopup:{enter:'rise'}}).eventPopup.enter,'rise');
assert.ok(GLOBAL_MOTION_PRESETS.length>=8);
console.log('PASS: 3 premium motion presets, compatibility, timing and intensity.');
