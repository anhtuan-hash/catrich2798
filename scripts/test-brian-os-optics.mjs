import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {containFit,vertexSource,fragmentSource} from '../src/features/brian-os/liquidOptics.mjs';
assert.deepEqual(containFit(600,300,300,300),[.5,1]);
assert.deepEqual(containFit(300,600,300,300),[1,.5]);
assert.deepEqual(containFit(600,300,400,200),[1,1]);
for(const [w,h,iw,ih] of [[350,265,555,605],[700,380,803,415],[175,140,425,381]]){
 const [x,y]=containFit(w,h,iw,ih);
 assert.ok(Math.abs((w*x)/(h*y)-iw/ih)<1e-8);
}
assert.match(fragmentSource,/refract\(incident/);
assert.match(fragmentSource,/gl_FragColor=vec4\(clamp\(color,0\.,1\.\),base\.a\)/);
assert.match(vertexSource,/gl_Position/);
const source=readFileSync(new URL('../src/features/brian-os/liquidOptics.mjs',import.meta.url),'utf8');
assert.match(source,/material\.appendChild\(canvas\);material\.setAttribute\('data-live-glass','active'\)/);
assert.match(source,/removeAttribute\('data-live-glass'\)/);
assert.match(source,/prefers-reduced-motion/);
assert.match(source,/motionEnabled!=='false'/);
assert.match(source,/webglcontextlost/);
assert.match(source,/preserveDrawingBuffer:true/);
const workspace=readFileSync(new URL('../src/features/brian-os/LiquidWorkspace.jsx',import.meta.url),'utf8');
assert.match(workspace,/if\(liveGlass&&motion&&section\.current\)/);
const surface=readFileSync(new URL('../src/features/brian-os/BrianOS.jsx',import.meta.url),'utf8');
assert.match(surface,/liveGlass=\{Boolean\(onOpenWorkspace\)\}/);
console.log('PASS: contain fit, preserved alpha, opt-in scope, motion gates, fallback contract.');
