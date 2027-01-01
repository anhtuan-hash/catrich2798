import assert from 'node:assert/strict';
import {createMotion,advance,limits,command,spriteSample} from '../src/features/meo-ngu/living-motion.mjs';
import {makeBlend,stepBlend,turnWeights} from '../src/features/meo-ngu/fluid-pose.mjs';
const b=makeBlend();
assert.equal(stepBlend(b,'sit:idle',0).mix,1);
const start=stepBlend(b,'walk:walk',0);
assert.equal(start.mix,0);assert.ok(start.capture);
let mid=stepBlend(b,'walk:walk',.16);assert.ok(mid.mix>.45&&mid.mix<.55);
const interrupted=stepBlend(b,'pet:idle',0);
assert.equal(interrupted.mix,0);assert.deepEqual(interrupted.shape,mid.shape);assert.equal(interrupted.capture,true);
assert.equal(stepBlend(b,'pet:idle',.48).mix,1);
assert.equal(stepBlend(b,'feed:walk',0,true).mix,1);
const s=createMotion();s.pose='walk';s.gait=(1-.00001)/8;
const a=spriteSample(s);s.gait=1/8;const next=spriteSample(s);
assert.equal(a.next,next.frame);assert.ok(a.mix>.999);assert.equal(next.mix,0);
s.turn=.5;s.turnFrom=-1;s.heading=1;assert.deepEqual(turnWeights(s),{side:0,front:1,face:1});
for(const hz of [30,60,120])for(const [w,h] of [[1440,320],[408,360],[1024,300]]){
 const sim=createMotion(), l=limits(w,h);command(sim,'call',l,{x:l.minX,y:l.maxY});
 let previous=sim.x;for(let i=0;i<hz*.6;i++)advance(sim,1/hz,w,h);
 const v=Math.hypot(sim.vx,sim.vy),x=sim.x;assert.ok(v>0);
 command(sim,'pet',l);assert.equal(Math.hypot(sim.vx,sim.vy),v);
 for(let i=0;i<hz*.2;i++)advance(sim,1/hz,w,h);
 assert.ok(Math.abs(sim.x-x)<.1);assert.ok(Math.hypot(sim.vx,sim.vy)<v*.15);
 command(sim,'call',l,{x:l.maxX,y:l.minY});for(let i=0;i<hz*9;i++){advance(sim,1/hz,w,h,{reduced:true});if(sim.completed)break}
 assert.equal(sim.completed,'call');
 assert.ok(Math.abs(sim.x-l.maxX)<.005);
 // Rapidly retarget while walking/turning. Only final action can complete.
 for(let i=0;i<18;i++){command(sim,['call','feed','play','pet'][i%4],l,{x:i%2?l.maxX:l.minX,y:l.minY});for(let j=0;j<4;j++)advance(sim,1/hz,w,h)}
 command(sim,'pet',l);for(let i=0;i<hz*3;i++)advance(sim,1/hz,w,h,{reduced:true});
 assert.equal(sim.completed,'pet');assert.ok(sim.x>=l.minX&&sim.x<=l.maxX);
}
console.log('Fluid pose: frame continuity, interrupted morph, turn midpoint, braking and repeated commands at 30/60/120 Hz PASS');
