import * as T from 'three';
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js';
import {LEG_DEFS,solveLeg,clamp} from './kinematics.mjs';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const X=V(1,0,0),Y=V(0,1,0);
const sqrt=Math.sqrt;
const mat=(c,r=.75)=>new T.MeshStandardMaterial({color:c,roughness:r});
const sphere=(p,s,m)=>{const o=new T.Mesh(new T.SphereGeometry(1,24,16),m);o.position.copy(p);o.scale.set(...s);return o};
const limbs=[];
for(const d of LEG_DEFS){const h=[d.x,.65,d.z],f=[d.x+.03,.065,d.z],k=solveLeg(h,f,d.l1,d.l2,d.bend).knee;limbs.push({d,h:V(...h),k:V(...k),f:V(...f)})}
const tail=[V(-.66,.72,0),V(-.84,.77,0),V(-1.00,.90,0),V(-1.09,1.07,0),V(-1.08,1.25,0),V(-.99,1.37,0)];
const head=V(.68,.89,0),neck=V(.40,.74,0);
function ell(a,r){return {a,r,q:new T.Quaternion(),k:Math.min(...r)}}
function tube(a,b,r,rz=r){const d=b.clone().sub(a),m=a.clone().add(b).multiplyScalar(.5),q=new T.Quaternion().setFromUnitVectors(Y,d.clone().normalize());return {a:m,r:[r,d.length()/2+r*.55,rz],q:q.invert(),k:Math.min(r,rz)}}
const prims=[ell(V(-.12,.65,0),[.59,.23,.205]),ell(V(-.42,.65,0),[.30,.24,.22]),ell(V(.30,.65,0),[.28,.265,.188]),tube(neck,head,.145,.149),ell(head,[.197,.184,.156]),ell(V(.82,.845,0),[.118,.092,.12]),ell(V(.865,.828,0),[.065,.055,.085])];
for(const l of limbs){const front=l.d.name.startsWith('front');prims.push(tube(l.h,l.k,front?.082:.115,front?.073:.093),tube(l.k,l.f,front?.053:.060,.049),ell(l.f.clone().add(V(.023,-.012,0)),[.078,.056,.061]))}
for(let i=0;i<tail.length-1;i++)prims.push(tube(tail[i],tail[i+1],.073-i*.007,.069-i*.007));
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
function surface(){
 const res=66,mc=new MarchingCubes(res,new T.MeshBasicMaterial(),false,false,55000);mc.isolation=0;
 const min=V(-1.32,-.11,-.38),size=V(2.42,1.73,.76),d=mc.field;
 // Evaluate smooth implicit union only inside each primitive bounding range.
 d.fill(-1);const point=V(),local=V();
 for(const p of prims){
  const radius=Math.max(...p.r)+.085;
  const lo=[Math.max(1,Math.floor((p.a.x-radius-min.x)/size.x*res)),Math.max(1,Math.floor((p.a.y-radius-min.y)/size.y*res)),Math.max(1,Math.floor((p.a.z-radius-min.z)/size.z*res))];
  const hi=[Math.min(res-2,Math.ceil((p.a.x+radius-min.x)/size.x*res)),Math.min(res-2,Math.ceil((p.a.y+radius-min.y)/size.y*res)),Math.min(res-2,Math.ceil((p.a.z+radius-min.z)/size.z*res))];
  for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
   point.set(min.x+x/res*size.x,min.y+y/res*size.y,min.z+z/res*size.z);
   local.copy(point).sub(p.a).applyQuaternion(p.q);
   const v=(sqrt((local.x/p.r[0])**2+(local.y/p.r[1])**2+(local.z/p.r[2])**2)-1)*p.k;
   const i=x+y*res+z*res*res;d[i]=-smin(-d[i],v,.034)
  }
 }
 mc.update();const count=mc.count,xyz=new Float32Array(count*3),norm=new Float32Array(count*3),n=V();
 for(let i=0;i<count;i++){const k=i*3;xyz[k]=min.x+(mc.positionArray[k]+1)*.5*size.x;xyz[k+1]=min.y+(mc.positionArray[k+1]+1)*.5*size.y;xyz[k+2]=min.z+(mc.positionArray[k+2]+1)*.5*size.z;n.set(mc.normalArray[k]/size.x,mc.normalArray[k+1]/size.y,mc.normalArray[k+2]/size.z).normalize();norm.set(n.toArray(),k)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));mc.geometry.dispose();mc.material.dispose();return g;
}
function colorAt(x,y,z){
 // Original procedural mackerel-tabby coat, with soft pale chest and socks.
 const wave=Math.sin((x+.02)*31+Math.sin(y*17+z*11)*.6+Math.sin(z*24)*.46);
 const ring=Math.sin(x*39+y*13),stripe=x<-.70?ring:wave;
 const mask=T.MathUtils.smoothstep(stripe,.05,.62);
 const noise=Math.sin(x*214+y*137+z*173)*Math.sin(x*151-y*230+z*113)*.055;
 const cream=clamp((.42-y)*1.8,0,.8)*(x>.12?1:.55);
 const muzzle=clamp((x-.76)*9,0,1)*clamp((.91-y)*12,0,1);
 const c=new T.Color().setRGB(.72-mask*.27+noise,.32-mask*.15+noise*.55,.115-mask*.064+noise*.3);
 c.lerp(new T.Color(.80,.59,.35),Math.max(cream,muzzle*.82));return c;
}
function seg(p,a,b){const d=b.clone().sub(a),t=clamp(p.clone().sub(a).dot(d)/Math.max(.0001,d.lengthSq()),0,1);return p.distanceToSquared(a.clone().addScaledVector(d,t))}
export function createCat(){
 const root=new T.Group(),bones=[],defs=[];
 function bone(name,p,world){const b=new T.Bone();b.name=name;b.position.copy(world);if(p){b.position.sub(p.world);p.b.add(b)}else root.add(b);const d={b,world:world.clone(),parent:p,index:bones.length};bones.push(b);defs.push(d);return d}
 const pelvis=bone('pelvis',null,V(-.42,.65,0)),spine=bone('lumbar',pelvis,V(-.08,.65,0)),chest=bone('chest',spine,V(.30,.65,0)),neckB=bone('neck',chest,neck),headB=bone('head',neckB,head);
 const legs=limbs.map(l=>{const p=l.d.name.startsWith('front')?chest:pelvis;const upper=bone(l.d.name+' shoulder',p,l.h),lower=bone(l.d.name+' elbow',upper,l.k),paw=bone(l.d.name+' paw',lower,l.f);return {...l,upper,lower,paw}});
 let parent=pelvis;const tailB=tail.map((p,i)=>parent=bone('tail '+i,parent,p));
 root.updateMatrixWorld(true);
 const g=surface(),pos=g.attributes.position,colors=new Float32Array(pos.count*3),ids=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4),p=V();
 for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i);const c=colorAt(p.x,p.y,p.z);colors.set(c.toArray(),i*3);
  // Weights correspond to actual volumes, not projected sprite coordinates.
  let allowed;
  if(p.x<-.71&&p.y>.68)allowed=tailB;
  else if(p.x>.49&&p.y>.69)allowed=[neckB,headB];
  else if(p.y<.48){const nearest=legs.reduce((a,b)=>Math.abs(p.x-a.d.x)+Math.abs(p.z-a.d.z)<Math.abs(p.x-b.d.x)+Math.abs(p.z-b.d.z)?a:b);allowed=[nearest.upper,nearest.lower,nearest.paw,nearest.upper.parent]}
  else allowed=[pelvis,spine,chest,neckB,...legs.map(l=>l.upper),...tailB.slice(0,2)];
  const scores=allowed.map(d=>({d,q:d.b===headB.b?p.distanceToSquared(headB.world):seg(p,d.world,d.parent?.world||d.world)})).sort((a,b)=>a.q-b.q).slice(0,4);
  let total=0;for(let j=0;j<scores.length;j++){ids[i*4+j]=scores[j].d.index;let a=1/(scores[j].q+.003)**2;weights[i*4+j]=a;total+=a}
  for(let j=0;j<4;j++)weights[i*4+j]/=total;
 }
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
 const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0});
 // High-frequency directional sheen, retained in local rest coordinates by skinning.
 fur.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 vCoat;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCoat=position;');shader.fragmentShader='varying vec3 vCoat;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat furGrain=sin(vCoat.x*830.0+vCoat.y*270.0+vCoat.z*480.0)*sin(vCoat.x*420.0-vCoat.y*140.0+vCoat.z*730.0);diffuseColor.rgb*=1.0+furGrain*0.105;')};
 const skin=new T.SkinnedMesh(g,fur);skin.frustumCulled=false;root.add(skin);skin.bind(new T.Skeleton(bones));skin.castShadow=true;
 // Face details live under the skull bone.
 const ochre=mat(0xb56c35),inner=mat(0xc98778),iris=mat(0x94a049,.16),black=mat(0x141717,.11),nose=mat(0xa66b61,.54),white=mat(0xe6d9b6,.7);
 for(const side of [-1,1]){
  const ear=new T.Group();ear.position.set(-.035,.105,side*.103);ear.rotation.z=-.12;headB.b.add(ear);
  const sh=new T.Shape();sh.moveTo(-.105,0);sh.quadraticCurveTo(-.10,.10,-.035,.188);sh.quadraticCurveTo(-.018,.207,.005,.182);sh.quadraticCurveTo(.073,.095,.076,0);sh.closePath();
  const eg=new T.ExtrudeGeometry(sh,{depth:.035,bevelEnabled:true,bevelThickness:.014,bevelSize:.017,bevelSegments:3,curveSegments:12});const em=new T.Mesh(eg,ochre);em.rotation.y=side*.65;ear.add(em);
  const inset=new T.Mesh(new T.ShapeGeometry(sh,12),inner);inset.scale.set(.69,.74,1);inset.position.set(-.006,.025,.049);em.add(inset);
  const eye=new T.Group();eye.position.set(.124,.014,side*.109);eye.rotation.y=side===1?.55:Math.PI-.55;headB.b.add(eye);
  eye.add(sphere(V(0,0,0),[.048,.035,.028],black));eye.add(sphere(V(0,0,.022),[.036,.028,.013],iris));eye.add(sphere(V(.003,0,.034),[.009,.023,.006],black));eye.add(sphere(V(-.011,.012,.043),[.006,.006,.003],white));
  for(let j=0;j<4;j++){const a=V(.139,-.045-j*.013,side*.082),b=V(.235,-.034-j*.020,side*(.145+j*.024)),c=V(.265,-.033-j*.028,side*(.195+j*.021));const whisk=new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a,b,c),12,.0016,4,false),white);headB.b.add(whisk)}
 }
 headB.b.add(sphere(V(.208,-.052,0),[.026,.020,.038],nose));
 return {root,skin,bones,legs,pelvis,chest,spine,neckB,headB,tailB,triangles:pos.count/3};
}
const setWorldAngle=(d,desired)=>{const parent=d.b.parent;parent.updateMatrixWorld(true);const inv=parent.getWorldQuaternion(new T.Quaternion()).invert();d.b.quaternion.copy(inv.multiply(desired))};
export function animateCat(cat,s,feet,dt){
 const {root,pelvis,spine,chest,neckB,headB,legs,tailB}=cat;
 // Body motion is volumetric. Leg IK is solved in the body frame; support paws
 // remain at the supplied world targets as the body advances.
 root.position.set(s.x,0,s.z);root.rotation.y=s.heading;
 const sit=Math.exp(-(((s.stance-1)/.34)**2)),feed=Math.exp(-(((s.stance-2)/.36)**2)),play=Math.exp(-(((s.stance-3)/.36)**2)),sleep=Math.exp(-(((s.stance-4)/.38)**2));
 const down=.19*sit+.27*sleep+.045*feed+.045*play;
 pelvis.b.position.set(-.42,.65-down+Math.sin(s.phase*4*Math.PI)*.011*s.activity,0);
 pelvis.b.rotation.set(0,0,-sit*.12);
 spine.b.rotation.set(0,Math.sin(s.phase*2*Math.PI)*.034*s.activity,Math.sin(s.phase*4*Math.PI)*.018*s.activity+sit*.17);
 chest.b.rotation.set(0,0,sit*.28-feed*.28-play*.14-sleep*.13);
 neckB.b.rotation.set(0,Math.sin(s.clock*.65)*.07,feed*-.55+play*-.22+sit*.08-sleep*.20);
 headB.b.rotation.set(Math.sin(s.clock*.85)*.023,Math.sin(s.clock*.92)*.10,feed*-.22+Math.sin(s.clock*1.6)*.025);
 root.updateMatrixWorld(true);
 // Bone rotations are local relative to parent, each leg has analytic two-link IK.
 for(let i=0;i<legs.length;i++){
  const l=legs[i],f=feet[i];const target=V(f.x,f.y,f.z);if(sit&&i%2===1)target.x+=sit*.14;
  const h=root.worldToLocal(l.upper.b.getWorldPosition(V(0,0,0)));
  const k=solveLeg([h.x,h.y,h.z],[target.x,target.y,h.z],l.d.l1,l.d.l2,l.d.bend);
  const a=V(...k.knee).sub(h).normalize(),b=V(...k.foot).sub(V(...k.knee)).normalize();
  const ar=l.k.clone().sub(l.h).normalize(),br=l.f.clone().sub(l.k).normalize();
  const yaw=root.quaternion.clone();
  setWorldAngle(l.upper,yaw.clone().multiply(new T.Quaternion().setFromUnitVectors(ar,a)));l.upper.b.updateMatrixWorld(true);
  setWorldAngle(l.lower,yaw.clone().multiply(new T.Quaternion().setFromUnitVectors(br,b)));l.lower.b.updateMatrixWorld(true);
  setWorldAngle(l.paw,yaw);l.paw.b.updateMatrixWorld(true);
 }
 for(let i=0;i<tailB.length;i++)tailB[i].b.rotation.set(Math.sin(s.tail-i*.48)*(.035+i*.008),Math.sin(s.tail-i*.55)*(.085+i*.013),Math.cos(s.tail*.8-i*.35)*.035-sleep*.06);
 root.updateMatrixWorld(true);
}
