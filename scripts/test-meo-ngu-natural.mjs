import assert from 'node:assert/strict';import {createMotion,advance,command,limits,spriteSample,attend} from '../src/features/meo-ngu/living-motion.mjs';
for(const [w,h] of [[1440,320],[408,360],[1024,300]]){
 const b=limits(w,h),s=createMotion(),start=s.x;let frames=new Set(),tails=new Set();
 for(let i=0;i<110;i++){advance(s,1/60,w,h,{reduced:false,rng:()=>.5});tails.add(spriteSample(s).frame)}
 assert.ok(tails.size>2);assert.ok(attend(s,.9));
 command(s,'call',b,{x:b.minX,y:b.maxY});
 for(let i=0;i<800;i++){advance(s,1/60,w,h,{reduced:true});frames.add(spriteSample(s).frame);if(s.completed)break}
 assert.equal(s.completed,'call');assert.ok(Math.abs(s.x-start)>.05);assert.ok(frames.size>1);
 command(s,'feed',b);let fed=false;
 for(let i=0;i<1400;i++){advance(s,1/60,w,h,{reduced:true});if(s.pose==='feed')fed=true;if(s.completed)break}
 assert.ok(fed);assert.equal(s.completed,'feed');assert.equal(s.prop,null);
 command(s,'play',b);let played=false,rolled=false,ballXs=new Set();
 for(let i=0;i<2600;i++){advance(s,1/60,w,h,{reduced:true});if(s.pose==='play')played=true;if(s.order?.stage==='roll')rolled=true;if(s.prop)ballXs.add(s.prop.x.toFixed(3));if(s.completed)break}
 assert.ok(played);assert.ok(rolled);assert.ok(ballXs.size>5);assert.equal(s.completed,'play');
 command(s,'pet',b);assert.equal(s.pose,'pet');for(let i=0;i<200;i++)advance(s,1/60,w,h,{reduced:true});assert.equal(s.completed,'pet');
 s.scene='pond';const pb=limits(w,h,'pond');for(let i=0;i<1000;i++){advance(s,1/60,w,h,{rng:()=>.9});assert.ok(s.x>=pb.minX&&s.x<=pb.maxX&&s.y>=pb.minY&&s.y<=pb.maxY)}
}
console.log('Natural motion: tail phase, attention, walking, food, rolling ball/chase, pet and pond boundary PASS')
