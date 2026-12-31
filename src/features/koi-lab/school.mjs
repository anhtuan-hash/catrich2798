// A deterministic, bounded school. No per-frame allocations or physics dependency.
export const COUNT=16;
const TAU=Math.PI*2, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const varieties=['Sanke','Kohaku','Ogon','Shiro Utsuri','Hi Utsuri','Platinum'];
export function createSchool(){
  let seed=7162;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const fish=[];
  for(let i=0;i<COUNT;i++){
    const ring=i<8?0:1, a=(i%8)/8*TAU+ring*.39, r=ring? .86:.46;
    const x=Math.cos(a)*2.70*r,z=Math.sin(a)*1.92*r;
    const direction=i%5===0?-1:1, speed=.22+rng()*.22;
    fish.push({x,y:-.30-ring*.26-rng()*.15,z,vx:-Math.sin(a)*speed*direction,vz:Math.cos(a)*speed*direction,
      yaw:Math.atan2(-Math.sin(a)*direction,Math.cos(a)*direction),angle:a,radius:r,direction,speed,depth:-.31-ring*.25-rng()*.12,
      size:i===0?.95:.49+rng()*.34,kind:i%6,seed:rng()*TAU,phase:rng()*TAU});
  }
  return fish;
}
export function stepSchool(fish,dt,time,attractor){
  dt=clamp(dt,0,.05);
  for(let i=0;i<fish.length;i++){
    const f=fish[i],r=f.radius,angle=f.angle+=dt*f.direction*f.speed/(r*2.25);
    let tx=Math.cos(angle)*2.72*r+.20*Math.sin(time*.31+f.phase),
        tz=Math.sin(angle)*1.94*r+.14*Math.cos(time*.28+f.phase);
    const age=attractor?time-attractor.time:99;
    if(age>=0&&age<5.5&&i%4!==3){
      const w=.72*Math.sin(Math.PI*clamp(age/5.5,0,1));
      tx+=(attractor.x*.79+Math.cos(f.phase)*.69-tx)*w;
      tz+=(attractor.z*.79+Math.sin(f.phase)*.47-tz)*w;
    }
    let ax=(tx-f.x)*.72,az=(tz-f.z)*.72;
    for(let j=0;j<fish.length;j++){if(i===j)continue;const g=fish[j],dx=f.x-g.x,dz=f.z-g.z,d2=dx*dx+dz*dz;
      if(d2<.64&&d2>.00001){const d=Math.sqrt(d2),strength=(.80-d)*3.4;ax+=dx/d*strength;az+=dz/d*strength;}}
    const wall=f.x*f.x/8.41+f.z*f.z/4.41;
    if(wall>.78){ax-=f.x*(wall-.78)*1.7;az-=f.z*(wall-.78)*1.7;}
    f.vx+=(ax-f.vx*.72)*dt;f.vz+=(az-f.vz*.72)*dt;
    const speed=Math.hypot(f.vx,f.vz);if(speed>.80){f.vx*=.8/speed;f.vz*=.8/speed;}
    f.x+=f.vx*dt;f.z+=f.vz*dt;
    const w=f.x*f.x/8.41+f.z*f.z/4.41;if(w>1){const s=1/Math.sqrt(w);f.x*=s;f.z*=s;f.vx*=.55;f.vz*=.55;}
    if(speed>.015){const yaw=Math.atan2(f.vx,f.vz),delta=Math.atan2(Math.sin(yaw-f.yaw),Math.cos(yaw-f.yaw));f.yaw+=delta*(1-Math.exp(-dt*5));}
    const y=f.depth+.065*Math.sin(time*.66+f.phase)+(age>=0&&age<5.5&&i%4!==3?.07*Math.sin(Math.PI*age/5.5):0);
    f.y+=(y-f.y)*(1-Math.exp(-dt*2.3));
  }
  // Soft positional separation handles crossing paths without snapping orientation.
  for(let pass=0;pass<2;pass++)for(let i=0;i<fish.length;i++)for(let j=0;j<i;j++){
    const a=fish[i],b=fish[j],dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz);
    const gap=.22+.13*(a.size+b.size);
    if(d<gap&&d>.00001){const push=Math.min(.035,(gap-d)*.32),x=dx/d*push,z=dz/d*push;a.x+=x;a.z+=z;b.x-=x;b.z-=z;}
  }
  for(const f of fish){const w=f.x*f.x/8.41+f.z*f.z/4.41;if(w>1){const s=1/Math.sqrt(w);f.x*=s;f.z*=s;}}
}
