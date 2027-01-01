export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const random=(min,max,rng)=>min+(max-min)*rng();
export function createMotion({x=.72,y=.84}={}){
 return {x,y,tx:x,ty:y,vx:0,vy:0,facing:-1,phase:0,clock:0,pose:'idle',order:null,prop:null,idleFor:1.5,completed:null,attention:0}
}
export function limits(w,h){
 const mobile=w/h<1.6;
 return {minX:mobile?.22:.39,maxX:mobile?.78:.87,minY:.72,maxY:.88}
}
export function target(s,x,y,b){s.tx=clamp(x,b.minX,b.maxX);s.ty=clamp(y,b.minY,b.maxY)}
export function command(s,type,b,{x,y}={}){
 s.completed=null;s.clock=0;s.idleFor=0;
 if(type==='pet'){s.order={type,stage:'act',remaining:2.4};s.tx=s.x;s.ty=s.y;s.vx=s.vy=0;s.pose='pet';s.prop=null;return}
 const px=clamp(Number.isFinite(x)?x:s.x+(s.x>(b.minX+b.maxX)/2?-.23:.23),b.minX,b.maxX),py=clamp(Number.isFinite(y)?y:s.y,b.minY,b.maxY);
 s.order={type,stage:'approach',remaining:type==='feed'?3.8:4.3};
 s.prop=type==='feed'||type==='play'?{type,x:px,y:py}:null;
 const offset=s.prop?(px<s.x? .075:-.075):0;
 target(s,px+offset,py,b);s.pose='walk';
}
export function advance(s,delta,w,h,{reduced=false,rng=Math.random}={}){
 const dt=clamp(delta,0,.08),b=limits(w,h);s.clock+=dt;s.x=clamp(s.x,b.minX,b.maxX);s.y=clamp(s.y,b.minY,b.maxY);target(s,s.tx,s.ty,b);
 if(s.order?.stage==='act'){
  s.vx=s.vy=0;s.phase+=dt;s.order.remaining-=dt;
  if(s.order.type==='play'&&s.prop){s.prop.bob=Math.max(0,Math.sin(s.phase*5))*.016;s.prop.spin=(s.prop.spin||0)+dt*2.4}
  if(s.order.remaining<=0){s.completed=s.order.type;s.order=null;s.prop=null;s.pose='idle';s.idleFor=1.8}
  return s
 }
 let dx=(s.tx-s.x)*w,dy=(s.ty-s.y)*h,dist=Math.hypot(dx,dy);
 if(dist<3.5){
  s.vx=s.vy=0;s.x=s.tx;s.y=s.ty;
  if(s.order?.stage==='approach'){
   if(s.order.type==='call'){s.completed='call';s.order=null;s.idleFor=2.2;s.pose='idle';return s}
   if(s.prop)s.facing=s.prop.x<s.x?-1:1;
   s.order.stage='act';s.pose=s.order.type;s.phase=0;return s
  }
  s.pose='idle';s.phase+=dt;s.idleFor-=dt;
  if(!reduced&&s.idleFor<=0){target(s,random(b.minX,b.maxX,rng),random(b.minY,b.maxY,rng),b);s.idleFor=random(2.6,5,rng)}
  return s
 }
 const speed=Math.min(h*.42,dist*2.7+12),ix=dx/dist*speed,iy=dy/dist*speed,k=1-Math.exp(-dt*12);
 s.vx+=(ix-s.vx)*k;s.vy+=(iy-s.vy)*k;
 const stepX=clamp(s.vx*dt,-Math.abs(dx),Math.abs(dx)),stepY=clamp(s.vy*dt,-Math.abs(dy),Math.abs(dy));
 s.x=clamp(s.x+stepX/w,b.minX,b.maxX);s.y=clamp(s.y+stepY/h,b.minY,b.maxY);
 if(Math.abs(s.vx)>7)s.facing=s.vx<0?-1:1;
 s.phase+=dt*Math.max(.55,Math.hypot(s.vx,s.vy)/(h*.42));s.pose='walk';
 return s
}
export function spriteFrame(s,reduced=false){
 if(s.pose==='walk')return reduced?0:Math.floor(s.phase*10)%8;
 if(s.pose==='feed')return 12+(reduced?0:Math.floor(s.phase*3)%2);
 if(s.pose==='play')return 14+(reduced?0:Math.floor(s.phase*3.8)%2);
 if(s.pose==='pet')return 10;
 return reduced?9:s.phase%12>10.7?11:s.phase%8>6.7&&s.phase%8<7.4?10:s.phase%8>3?9:8;
}
