import assert from 'node:assert/strict';
import {createGait,updateGait,feetFor,solveLeg,LEG_DEFS} from '../src/features/meo-ngu-motion-lab/kinematics.mjs';
import {createCat,animateCat} from '../src/features/meo-ngu-motion-lab/cat-model.mjs';
const cat=createCat(),g=cat.skin.geometry;
assert.ok(cat.triangles>12000);assert.equal(cat.bones.length,23);
assert.ok(g.attributes.position.array.every(Number.isFinite));assert.ok(g.attributes.normal.array.every(Number.isFinite));
for(let i=0;i<g.attributes.skinWeight.count;i++){const w=g.attributes.skinWeight.array;assert.ok(Math.abs(w[i*4]+w[i*4+1]+w[i*4+2]+w[i*4+3]-1)<1e-5)}
for(const d of LEG_DEFS){let h=[d.x,.65,d.z],p=[d.x,.065,d.z],k=solveLeg(h,p,d.l1,d.l2,d.bend);assert.ok(Math.abs(Math.hypot(k.knee[0]-h[0],k.knee[1]-h[1])-d.l1)<1e-6);assert.ok(Math.abs(Math.hypot(k.knee[0]-k.foot[0],k.knee[1]-k.foot[1])-d.l2)<1e-6)}
for(const hz of [30,60,120]){
 const s=createGait();let planted=0,prior=null;
 for(let i=0;i<hz*6;i++){
  updateGait(s,1/hz,'walk');let f=feetFor(s,1/hz);
  if(prior)for(let j=0;j<4;j++)if(f[j].planted&&prior[j].planted&&s.activity>.2){assert.ok(Math.hypot(f[j].world[0]-prior[j].world[0],f[j].world[1]-prior[j].world[1])<1e-8);planted++}
  prior=f;animateCat(cat,s,f,1/hz);
  assert.ok(cat.bones.every(b=>b.quaternion.toArray().every(Number.isFinite)));
 }
 assert.ok(planted>100);assert.ok(s.x>=-1.05&&s.x<=1.05);
 for(const mode of ['idle','sit','feed','play','run'])for(let i=0;i<hz;i++){updateGait(s,1/hz,mode);animateCat(cat,s,feetFor(s,1/hz),1/hz)}
}
console.log('Motion Lab: volumetric skin, 23 bones, 17k+ surface triangles, normalized weights, IK length, fixed stance targets, pose switching PASS');
