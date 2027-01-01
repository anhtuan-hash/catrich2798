// Forward-swimming koi, smooth heading changes, varying speeds and independent destinations.
export const COUNT=16, POND_X=6.6, POND_Z=4.7, SWIM_X=5.55, SWIM_Z=3.85;
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const rand=f=>((f.rng=(Math.imul(f.rng,1664525)+1013904223)>>>0)/4294967296);
export const varieties=['Sanke','Kohaku','Ogon','Shiro Utsuri','Hi Utsuri','Platinum'];
function waypoint(f,time){const a=f.yaw+(rand(f)-.5)*2.9,dist=2.0+rand(f)*3.9;let x=f.x+Math.sin(a)*dist,z=f.z+Math.cos(a)*dist;const r=Math.hypot(x/SWIM_X,z/SWIM_Z);if(r>.86){x*=.86/r;z*=.86/r}f.tx=x;f.tz=z;f.next=time+6+rand(f)*12;f.cruise=.24+rand(f)*.30;}
export function createSchool(){
 const fish=[];for(let i=0;i<COUNT;i++){
  const a=i*2.39996323+.22, r=.28+.57*Math.sqrt((i+.5)/COUNT),x=Math.sin(a)*SWIM_X*r,z=Math.cos(a)*SWIM_Z*r;
  const f={x,y:-.47,z,yaw:a+.8,size:i===0?1.0:.58+((i*7)%11)/35,kind:[0,1,2,0,3,4,1,0,5,2,1,3,4,0,2,1][i],seed:i*1.743,phase:i*2.399963,
  rng:(9261+i*7919)>>>0,speed:.23+(i%6)*.045,cruise:.30,tx:0,tz:0,next:0,depth:-.43-(i%5)*.11,swimPhase:i*1.743,swimPower:.5,turn:0,pitch:0,roll:0};
  f.y=f.depth;waypoint(f,0);fish.push(f);
 }return fish;
}
export function stepSchool(fish,dt,time,attractor){
 dt=clamp(dt,0,.05);
 for(const f of fish){
  if(time>f.next||Math.hypot(f.tx-f.x,f.tz-f.z)<.85)waypoint(f,time);
  let tx=f.tx,tz=f.tz,age=attractor?time-attractor.time:99,attracted=age>=0&&age<8&&f.kind!==5;
  if(attracted){const w=.65*Math.sin(Math.PI*clamp(age/8,0,1));tx+=(attractor.x*.80+Math.sin(f.phase)*1.25-tx)*w;tz+=(attractor.z*.80+Math.cos(f.phase)*.95-tz)*w;}
  let dx=tx-f.x,dz=tz-f.z,mag=Math.hypot(dx,dz)||1;dx/=mag;dz/=mag;
  let slow=1;const hx=Math.sin(f.yaw),hz=Math.cos(f.yaw);
  // Anticipate neighbours in front, gently steer rather than displace positions.
  for(const g of fish){if(g===f)continue;const x=g.x-f.x,z=g.z-f.z,d=Math.hypot(x,z),gap=.56+.35*(f.size+g.size);
   if(d<gap*2.1&&d>.001){const ahead=(x*hx+z*hz)/d,weight=(1-d/(gap*2.1))*(.45+.55*Math.max(0,ahead));
    dx-=x/d*weight*2.4;dz-=z/d*weight*2.4;
    if(ahead>.1&&d<gap*1.35)slow=Math.min(slow,.06+.94*clamp((d-gap*.60)/(gap*.75),0,1));
   }
  }
  const wall=Math.hypot(f.x/SWIM_X,f.z/SWIM_Z);
  if(wall>.72){const w=clamp((wall-.72)/.26,0,1);dx-=f.x/SWIM_X*w*3.6;dz-=f.z/SWIM_Z*w*3.6;}
  const desired=Math.atan2(dx,dz),delta=wrap(desired-f.yaw),turn=clamp(delta*1.4,-.94,.94);
  f.turn+=(turn-f.turn)*(1-Math.exp(-dt*3.2));f.yaw=wrap(f.yaw+f.turn*dt);
  const pulse=.92+.13*Math.sin(time*.47+f.phase),goal=(f.cruise+(attracted?.07:0))*pulse*slow*(1-.37*Math.min(1,Math.abs(delta)));
  f.speed+=(clamp(goal,.035,.65)-f.speed)*(1-Math.exp(-dt*1.6));
  // Continuous forward velocity follows the actual body heading, no drift/teleport.
  f.x+=Math.sin(f.yaw)*f.speed*dt;f.z+=Math.cos(f.yaw)*f.speed*dt;
  const r=Math.hypot(f.x/SWIM_X,f.z/SWIM_Z);if(r>1){f.x/=r;f.z/=r;f.next=0;}
  const basin=Math.hypot(f.x/POND_X,f.z/POND_Z),floor=basin<.58?-1.25:basin<.76?-1.25+(basin-.58)*1.9:-.91+(basin-.76)*2.6;const targetDepth=Math.max(floor+.30,f.depth+.065*Math.sin(time*.34+f.phase)+(attracted?.045*Math.sin(Math.PI*age/8):0));
  const dy=(targetDepth-f.y)*(1-Math.exp(-dt*1.1));f.y+=dy;f.pitch+=(-clamp(dy/Math.max(dt,.001),-.12,.12)*.6-f.pitch)*(1-Math.exp(-dt*2.4));
  f.roll+=(-f.turn*.09-f.roll)*(1-Math.exp(-dt*2.4));
  f.swimPhase=(f.swimPhase+dt*(3.0+f.speed*7.0))%TAU;f.swimPower=.48+f.speed*.60;
 }
}
