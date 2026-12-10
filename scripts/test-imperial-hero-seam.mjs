import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/pages/HomeCinematic.jsx',import.meta.url),'utf8');
const sky=source.slice(source.indexOf('// Feather the entire elliptical'),source.indexOf('if(night>.02)'));
assert.ok(sky.includes("sky.addColorStop(1,'rgba('+tone+',0)')"));
assert.ok(sky.includes('ctx.fillRect(-1,-1,2,2)'));
assert.ok(!source.includes('fillRect(ax+aw*.39,ay,aw*.61,ah*.51)'));
assert.ok(source.includes('ctx.fillStyle=sun;ctx.fillRect(ax,ay,aw,ah)'));
console.log('Hero seamless light field source contracts PASS');
