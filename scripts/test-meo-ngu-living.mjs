import assert from 'node:assert/strict';import {createMotion,advance,command,limits,spriteFrame} from '../src/features/meo-ngu/living-motion.mjs';
for(const [w,h] of [[1440,320],[408,360],[1024,300]]){
 const b=limits(w,h),s=createMotion(),start=s.x;
 command(s,'call',b,{x:b.minX,y:b.maxY});let frames=new Set();
 for(let i=0;i<500;i++){advance(s,1/60,w,h,{reduced:true});frames.add(spriteFrame(s));if(s.completed)break}
 assert.equal(s.completed,'call');assert.ok(Math.abs(s.x-start)>.05);assert.ok(frames.size>1);
 command(s,'feed',b);let fed=false;
 for(let i=0;i<1000;i++){advance(s,1/60,w,h,{reduced:true});if(s.pose==='feed')fed=true;if(s.completed)break}
 assert.ok(fed);assert.equal(s.completed,'feed');assert.equal(s.prop,null);
 command(s,'play',b);let played=false;
 for(let i=0;i<1000;i++){advance(s,1/60,w,h,{reduced:true});if(s.pose==='play')played=true;if(s.completed)break}
 assert.ok(played);assert.equal(s.completed,'play');
 command(s,'pet',b);assert.equal(s.pose,'pet');for(let i=0;i<200;i++)advance(s,1/60,w,h,{reduced:true});assert.equal(s.completed,'pet');
 for(let i=0;i<1000;i++){advance(s,1/60,w,h,{rng:()=>.9});assert.ok(s.x>=b.minX&&s.x<=b.maxX&&s.y>=b.minY&&s.y<=b.maxY)}
}
console.log('Living motion: walk, feed, play, pet, autonomous limits PASS')
