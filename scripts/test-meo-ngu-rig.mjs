import assert from 'node:assert/strict';
import {createMotion,command,advance,limits} from '../src/features/meo-ngu/living-motion.mjs';
import {JOINTS,makeRig,solveRig,bindSkin,deformSkin} from '../src/features/meo-ngu/cat-rig.mjs';
assert.equal(JOINTS.length,29);assert.equal(new Set(JOINTS.map(x=>x.name)).size,29);
for(let i=1;i<JOINTS.length;i++)assert.ok(JOINTS[i].parent<i);
const s=createMotion(),w=1440,h=320,box=limits(w,h);
for(const key of ['sit','stand','walk','feed','play']){
 const rig=makeRig(key),skin=bindSkin(rig);
 for(let i=0;i<skin.weights.length;i+=3)assert.ok(Math.abs(skin.weights[i]+skin.weights[i+1]+skin.weights[i+2]-1)<1e-6);
 solveRig(rig,s,0,0,true);
 const rest=deformSkin(rig,skin);for(let i=0;i<rest.length;i+=2){assert.ok(Math.abs(rest[i]-(skin.uv[i]*2-1))<1e-5);assert.ok(Math.abs(rest[i+1]-(1-skin.uv[i+1]*2))<1e-5)}
 s.pose=key==='sit'||key==='stand'?'idle':key;s.idleKind=key;s.attention=1;s.attendX=.1;s.tailPower=.7;
 let moved=false,depth=false;
 for(let i=0;i<80;i++){s.gait+=.011;s.phase+=1/60;s.tailPhase+=.03;solveRig(rig,s,1/60,1);
  for(let j=1;j<JOINTS.length;j++){
   const p=JOINTS[j].parent,a=rig.rest[j],b=rig.rest[p],c=rig.world[j],d=rig.world[p];
   const dist=(v,u)=>Math.hypot(v[0]-u[0],v[1]-u[1],v[2]-u[2]);
   assert.ok(Math.abs(dist(a,b)-dist(c,d))<1e-7,'bone length must remain fixed');
  }
  moved ||= Math.abs(rig.world[28][0]-rig.rest[28][0])>.002;
  depth ||= Math.abs(rig.world[28][2]-rig.rest[28][2])>.001;
  const arr=deformSkin(rig,skin);assert.ok(arr.every(Number.isFinite));
 }
 assert.ok(moved);assert.ok(depth);
 const left=Array.from(deformSkin(rig,skin,false)),right=deformSkin(rig,skin,true);
 for(let i=0;i<left.length;i+=2){assert.ok(Math.abs(left[i]+right[i])<1e-6);assert.equal(left[i+1],right[i+1])}
 for(let i=0;i<120;i++)solveRig(rig,s,1/60,0,true);
 assert.ok(rig.angles.every(x=>Math.abs(x)<.0001));
}
command(s,'call',box,{x:box.minX,y:box.maxY});for(let i=0;i<900;i++){advance(s,1/60,w,h,{reduced:true});if(s.completed)break}assert.equal(s.completed,'call');
console.log('29-joint 3D skeleton: hierarchy, fixed bone length, depth motion, normalized skin weights, mirrored pose, reduced motion and interaction PASS');
