export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export const LEG_DEFS=[
 {name:'frontL',x:.40,z:.135,l1:.31,l2:.30,bend:-1,phase:0},
 {name:'rearL',x:-.47,z:.15,l1:.34,l2:.34,bend:1,phase:.25},
 {name:'frontR',x:.40,z:-.135,l1:.31,l2:.30,bend:-1,phase:.5},
 {name:'rearR',x:-.47,z:-.15,l1:.34,l2:.34,bend:1,phase:.75}
];
export function solveLeg(hip,foot,l1,l2,bend){
 const dx=foot[0]-hip[0],dy=foot[1]-hip[1],raw=Math.hypot(dx,dy),d=clamp(raw,.025,l1+l2-.0001);
 const ux=raw?dx/raw:0,uy=raw?dy/raw:-1;
 const a=(l1*l1-l2*l2+d*d)/(2*d),b=Math.sqrt(Math.max(0,l1*l1-a*a));
 return {knee:[hip[0]+ux*a-bend*uy*b,hip[1]+uy*a+bend*ux*b,hip[2]],foot:[hip[0]+ux*d,hip[1]+uy*d,hip[2]],reach:raw<=l1+l2};
}
export function createGait(){return {x:0,z:0,heading:0,speed:0,phase:0,clock:0,mode:'idle',activity:0,stance:0,feet:null,trans:0,tail:0,goal:[0,0]}}
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const rotate=(x,z,a)=>[x*Math.cos(a)+z*Math.sin(a),-x*Math.sin(a)+z*Math.cos(a)];
export const localToWorld=(s,x,z)=>{const v=rotate(x,z,s.heading);return [s.x+v[0],s.z+v[1]]}
export const worldToLocal=(s,x,z)=>rotate(x-s.x,z-s.z,-s.heading);
export function updateGait(s,dt,mode=s.mode){
 dt=clamp(dt,0,.05);s.clock+=dt;s.mode=mode;
 const move=mode==='walk'||mode==='run'||mode==='call';
 const desired=mode==='run'?.92:move?.45:0;
 let yaw=s.heading;if(mode==='call'){const dx=s.goal[0]-s.x,dz=s.goal[1]-s.z;const d=Math.hypot(dx,dz);yaw=d>.06?Math.atan2(-dz,dx):s.heading;if(d<.1){s.mode='idle';mode='idle';}}
 else if(move){if(s.x>.86)yaw=Math.PI;if(s.x<-.86)yaw=0}
 const err=angle(s.heading,yaw);s.heading+=clamp(err,-dt*2.1,dt*2.1);
 const speedTarget=mode==='idle'?0:desired*(1-.72*Math.min(1,Math.abs(err)/Math.PI));
 s.speed+=(speedTarget-s.speed)*(1-Math.exp(-dt*5));
 const step=s.speed*dt;s.x+=Math.cos(s.heading)*step;s.z-=Math.sin(s.heading)*step;
 s.x=clamp(s.x,-1.05,1.05);s.z=clamp(s.z,-.4,.4);
 s.phase=(s.phase+step/(mode==='run'?.68:.46))%1;
 s.activity+=(Math.min(1,s.speed/.27)-s.activity)*(1-Math.exp(-dt*7));
 const pose=mode==='sit'?1:mode==='feed'?2:mode==='play'?3:mode==='sleep'?4:0;
 s.stance+=(pose-s.stance)*(1-Math.exp(-dt*4.7));
 s.tail+=dt*(.9+s.activity*.7);
 return s;
}
// World-locked support feet, swing towards the next predicted support point.
export function feetFor(s,dt){
 if(!s.feet)s.feet=LEG_DEFS.map(d=>({anchor:localToWorld(s,d.x,d.z),swing:false,start:null,end:null,t:0}));
 return LEG_DEFS.map((d,i)=>{
  const f=s.feet[i],phase=(s.phase+d.phase)%1,move=s.activity>.10;
  const swing=move&&phase>.70;
  if(swing&&!f.swing){f.start=f.anchor.slice();f.end=localToWorld(s,d.x+.20*s.activity,d.z);f.t=0}
  if(swing){f.t=Math.max(f.t,clamp((phase-.70)/.30,0,1));const t=smooth(f.t);f.anchor=[mix(f.start[0],f.end[0],t),mix(f.start[1],f.end[1],t)]}
  if(!swing&&f.swing&&f.end)f.anchor=f.end.slice();
  f.swing=swing;
  if(!move){const target=localToWorld(s,d.x,d.z),k=1-Math.exp(-dt*7);f.anchor[0]=mix(f.anchor[0],target[0],k);f.anchor[1]=mix(f.anchor[1],target[1],k)}
  let [x,z]=worldToLocal(s,...f.anchor);x=clamp(x,d.x-.24,d.x+.24);z=clamp(z,d.z-.12,d.z+.12);
  return {x,z,y:.065+(swing?Math.sin(f.t*Math.PI)*.125*s.activity:0),planted:!swing,world:f.anchor.slice()};
 });
}
