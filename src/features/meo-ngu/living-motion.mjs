export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const random=(min,max,rng)=>min+(max-min)*rng();
export function catSize(w,h,y=.82){
 const mobile=w/h<1.6;
 const depth=clamp(.93+(y-.72)*.78,.92,1.10);
 return Math.min(h*(mobile?.60:.76),w*(mobile?.75:.32))*depth;
}
export function createMotion({x=.72,y=.82}={}){
 return {x,y,tx:x,ty:y,vx:0,vy:0,facing:-1,turn:1,heading:-1,phase:0,gait:0,tailPhase:0,tailPower:.28,tailRate:.83,clock:0,pose:'idle',idleKind:'sit',order:null,prop:null,idleFor:2.4,completed:null,attention:0,attendX:null,scene:'veranda',poseTime:0,turnFrom:-1,turnPending:null}
}
export function limits(w,h,scene='veranda'){
 const mobile=w/h<1.6,edge=catSize(w,h)*.49/w+.025;
 return {minX:mobile?Math.max(.24,edge):Math.max(.39,edge),maxX:mobile?Math.min(.76,1-edge):Math.min(.87,1-edge),minY:scene==='pond'?.80:mobile?.72:.74,maxY:mobile?.82:.88,reach:catSize(w,h)*.32/w}
}
export function target(s,x,y,b){s.tx=clamp(x,b.minX,b.maxX);s.ty=clamp(y,b.minY,b.maxY)}
function pose(s,p){if(s.pose!==p){s.pose=p;s.poseTime=0}}
export function attend(s,x){
 if(s.order||s.pose==='walk')return false;
 s.attention=1.85;s.attendX=x;s.idleFor=Math.max(s.idleFor,2.3);
 return true;
}
function approachProp(s,b){
 const q=s.prop;const dir=q.x<s.x?-1:1;switchHeading(s,dir);
 target(s,q.x-dir*(b.reach||.075),q.y,b);
}
export function command(s,type,b,{x,y}={}){
 s.completed=null;s.clock=0;s.idleFor=0;s.attention=0;
 if(type==='pet'){
  s.order={type,stage:'act',remaining:2.8};s.tx=s.x;s.ty=s.y;pose(s,'pet');s.phase=0;s.prop=null;return
 }
 const px=clamp(Number.isFinite(x)?x:s.x+(s.x>(b.minX+b.maxX)/2?-.23:.23),b.minX,b.maxX),py=clamp(Number.isFinite(y)?y:s.y,b.minY,b.maxY);
 s.order={type,stage:'approach',remaining:type==='feed'?4.2:2.1,bats:0};
 s.prop=type==='feed'||type==='play'?{type,x:px,y:py,bob:0,spin:0,roll:null}:null;
 if(s.prop)approachProp(s,b);else target(s,px,py,b);
 pose(s,'walk');
}
function finish(s,type){s.completed=type;s.order=null;s.prop=null;pose(s,'idle');s.idleKind=type==='call'?'stand':'sit';s.idleFor=3.4;s.phase=0;}
function switchHeading(s,dir){
 if(s.heading===dir){s.turnPending=null;return}
 if(s.turn<1){s.turnPending=dir;return}
 s.turnFrom=s.facing;s.heading=dir;s.turn=0;s.turnPending=null;
}
export function advance(s,delta,w,h,{reduced=false,rng=Math.random}={}){
 const dt=clamp(delta,0,.08),b=limits(w,h,s.scene);s.clock+=dt;s.poseTime+=dt;
 s.x=clamp(s.x,b.minX,b.maxX);s.y=clamp(s.y,b.minY,b.maxY);target(s,s.tx,s.ty,b);
 s.attention=Math.max(0,s.attention-dt);
 s.turn=Math.min(1,s.turn+dt/0.52);if(s.turn>=.5)s.facing=s.heading;
 if(s.turn===1&&s.turnPending!==null)switchHeading(s,s.turnPending);

 const targetTail=s.pose==='play'?.78:s.pose==='walk'?.42:s.pose==='pet'?.55:s.attention>0?.65:.27;
 s.tailPower+=(targetTail-s.tailPower)*(1-Math.exp(-dt*3));
 const rate=s.pose==='play'?2.4:s.pose==='walk'?1.55:s.attention>0?1.6:.75;
 s.tailRate+=(rate-s.tailRate)*(1-Math.exp(-dt*4));s.tailPhase+=dt*s.tailRate;
 if(s.order?.stage==='roll'){
  const q=s.prop,r=q.roll;r.elapsed+=dt;const u=clamp(r.elapsed/.8,0,1),ease=1-(1-u)**3;
  q.x=r.from+(r.to-r.from)*ease;q.bob=Math.sin(u*Math.PI)*.055;q.spin+=dt*10;
  if(u===1){q.roll=null;q.bob=0;s.order.stage='approach';approachProp(s,b);pose(s,'walk')}
  return s;
 }
 if(s.order?.stage==='act'){
  // A pet interaction can interrupt a run; brake along the existing velocity, never teleport.
  if(s.order.type==='pet'&&Math.hypot(s.vx,s.vy)>h*.012){
   const k=Math.exp(-dt*14);s.vx*=k;s.vy*=k;
   s.x=clamp(s.x+s.vx*dt/w,b.minX,b.maxX);s.y=clamp(s.y+s.vy*dt/h,b.minY,b.maxY);s.tx=s.x;s.ty=s.y;
  }else s.vx=s.vy=0;
  s.phase+=dt;s.order.remaining-=dt;
  if(s.order.type==='play'&&s.prop){s.prop.bob=Math.max(0,Math.sin(s.phase*7))*.009;s.prop.spin+=dt*.8}
  if(s.order.remaining<=0){
   if(s.order.type==='play'&&s.order.bats<2){
    const q=s.prop;let direction=s.facing;
    let end=clamp(q.x+direction*.15,b.minX,b.maxX);
    if(Math.abs(end-q.x)<.065)end=clamp(q.x-direction*.17,b.minX,b.maxX);
    q.roll={from:q.x,to:end,elapsed:0};s.order.bats++;s.order.stage='roll';s.order.remaining=1.8;pose(s,'play');
   }else finish(s,s.order.type);
  }
  return s;
 }
 const dx=(s.tx-s.x)*w,dy=(s.ty-s.y)*h,dist=Math.hypot(dx,dy);
 const currentSpeed=Math.hypot(s.vx,s.vy);
 if(dist<.85&&currentSpeed<h*.045){
  s.vx=s.vy=0;s.x=s.tx;s.y=s.ty;
  if(s.order?.stage==='approach'){
   if(s.order.type==='call'){finish(s,'call');return s}
   if(s.prop)switchHeading(s,s.prop.x<s.x?-1:1);
   s.order.stage='act';pose(s,s.order.type);s.phase=0;return s
  }
  if(s.pose!=='idle'){pose(s,'idle');s.idleKind='stand';s.phase=0}
  s.phase+=dt;s.idleFor-=dt;
  if(s.attention>0&&s.attendX!==null&&Math.abs(s.attendX-s.x)>.10)switchHeading(s,s.attendX<s.x?-1:1);
  if(s.poseTime>2.1)s.idleKind='sit';
  if(!reduced&&s.idleFor<=0&&s.attention===0){
   target(s,random(b.minX,b.maxX,rng),random(b.minY,b.maxY,rng),b);s.idleFor=random(3.8,7,rng);s.idleKind='stand';
  }
  return s;
 }
 if(Math.abs(dx)>h*.06&&currentSpeed<h*.20)switchHeading(s,dx<0?-1:1);
 const turnBrake=s.turn<1?.20+.80*Math.abs(s.turn*2-1):1;
 const maxSpeed=turnBrake*h*(s.order?.type==='play'?.57:s.order?.type==='call'?.49:.34),accel=h*1.7;
 const speed=Math.min(maxSpeed,Math.sqrt(Math.max(0,2*accel*dist)))*Math.min(1,dist/12+.32);
 const ix=dist?dx/dist*speed:0,iy=dist?dy/dist*speed:0;
 const avx=ix-s.vx,avy=iy-s.vy,mag=Math.hypot(avx,avy),gain=Math.min(1,accel*dt/Math.max(.001,mag));
 s.vx+=avx*gain;s.vy+=avy*gain;
 let mx=s.vx*dt,my=s.vy*dt;
 if(Math.abs(mx)>Math.abs(dx)&&Math.sign(mx)===Math.sign(dx)){mx=dx;s.vx=0}
 if(Math.abs(my)>Math.abs(dy)&&Math.sign(my)===Math.sign(dy)){my=dy;s.vy=0}
 s.x=clamp(s.x+mx/w,b.minX,b.maxX);s.y=clamp(s.y+my/h,b.minY,b.maxY);
 if(Math.abs(s.vx)>h*.09&&Math.sign(s.vx)===Math.sign(dx))switchHeading(s,s.vx<0?-1:1);
 s.gait+=Math.hypot(mx,my)/Math.max(24,catSize(w,h,s.y)*.42);
 s.phase+=dt;pose(s,'walk');return s
}
// Full-range interpolation between adjacent authored frames. No end-of-frame alpha reset.
export const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
function sequence(atlas,arr,t,reduced){
 const index=Math.floor(t)%arr.length,next=(index+1)%arr.length;
 return {atlas,frame:arr[reduced?0:index],next:arr[reduced?0:next],mix:reduced?0:ease(t%1)}
}
export function spriteSample(s,reduced=false){
 if(s.pose==='walk')return sequence('walk',[0,1,2,3,4,5,6,7],s.gait*8,reduced);
 if(s.pose==='feed')return sequence('walk',[12,13],s.phase*1.65,reduced);
 if(s.pose==='play')return sequence('walk',[14,15],s.phase*3.2,reduced);
 if(s.pose==='pet')return sequence('idle',[6,5,6,4],s.phase*1.45,reduced);
 if(s.idleKind==='stand')return sequence('idle',[8,9,10,11,12,13,14,15],s.tailPhase*3,reduced);
 // Gentle tail cycle, with occasional gaze rather than rapid whole-head changes.
 return sequence('idle',[0,1,2,3,4,5,6,7],s.tailPhase*2.2,reduced);
}
export const spriteFrame=(s,reduced=false)=>spriteSample(s,reduced).frame;
