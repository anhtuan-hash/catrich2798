// A small real-time garden simulation. World points are normalized to the art plate.
// The same projection is used by rendering and pointer hit-testing.
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const WALK_MIN=.10,WALK_MAX=.91;
export const PATH=[[.10,.79],[.25,.84],[.42,.88],[.59,.88],[.76,.82],[.91,.74]];
export const pathY=x=>{x=clamp(x,WALK_MIN,WALK_MAX);for(let i=1;i<PATH.length;i++){const [b,by]=PATH[i],[a,ay]=PATH[i-1];if(x<=b)return ay+(by-ay)*(x-a)/(b-a)}return PATH.at(-1)[1]};
export const waterRegion={left:.20,right:.68,top:.59,bottom:.73};
export const onWater=(x,y)=>x>=waterRegion.left&&x<=waterRegion.right&&y>=waterRegion.top&&y<=waterRegion.bottom;
export const onPath=(x,y)=>x>=WALK_MIN&&x<=WALK_MAX&&Math.abs(y-pathY(x))<.075;
export const GROW_MS=13000,MAX_PLANTS=12;
const limit=(n,min,max,fallback)=>Number.isFinite(n)?clamp(n,min,max):fallback;
export function readLiving(storage,key,legacy){
 let raw;try{raw=JSON.parse(storage?.getItem(key)||'null')}catch{}
 const plants=Array.isArray(raw?.plants)?raw.plants:legacy?.plots?.flatMap((p,i)=>p.kind?[{id:'old-'+i,kind:p.kind,x:p.kind==='lotus'?.30+i*.10:.18+i*.06,y:p.kind==='lotus'?.66:.78,stage:p.stage,wateredAt:null}]:[])||[];
 const ids=new Set();
 return {plants:plants.filter(p=>p&&typeof p.id==='string'&&p.id.length<80&&['lotus','bamboo'].includes(p.kind)&&!ids.has(p.id)&&ids.add(p.id)).slice(0,MAX_PLANTS).map(p=>({id:p.id,kind:p.kind,x:limit(p.x,.05,.95,.5),y:limit(p.y,.40,.93,.7),stage:Math.round(limit(p.stage,0,3,0)),wateredAt:Number.isFinite(p.wateredAt)&&p.wateredAt>0?p.wateredAt:null})),catX:limit(raw?.catX,WALK_MIN,WALK_MAX,.72)};
}
export function saveLiving(storage,key,sim){try{storage?.setItem(key,JSON.stringify({plants:sim.plants,catX:sim.cat.x}));return true}catch{return false}}
export function createLiving(saved={plants:[],catX:.72}){
 return {cat:{x:saved.catX,y:pathY(saved.catX),target:saved.catX,face:-1,pose:'idle',age:0,walkTime:0,restTime:0,order:null},plants:saved.plants.map(p=>({...p})),food:null,ball:null,ripples:[],particles:[],fish:Array.from({length:6},(_,i)=>({x:.25+i*.07,y:.62+(i%3)*.035,angle:i*1.8,phase:i*.9})),fishTarget:null,clock:0,serial:0,events:[],dirty:false};
}
export function commandCat(sim,type,x=sim.cat.x){
 if(!['walk','feed','play','pet','rest'].includes(type))return false;
 const cat=sim.cat;if(cat.order&&cat.order.type!=='walk')return false;
 // A command is a spatial destination and state transition, not an instant counter.
 cat.order={type,x:clamp(x,WALK_MIN,WALK_MAX),phase:'approach'};cat.target=cat.order.x;cat.restTime=0;
 sim.food=type==='feed'?{x:cat.target,y:pathY(cat.target),age:0}:null;
 sim.ball=type==='play'?{x:cat.target,y:pathY(cat.target),age:0}:null;
 return true;
}
export function addRipple(sim,x,y){sim.ripples.push({x,y,age:0});if(sim.ripples.length>14)sim.ripples.shift();sim.fishTarget={x:clamp(x,waterRegion.left+.035,waterRegion.right-.035),y:clamp(y,waterRegion.top+.025,waterRegion.bottom-.025),ttl:4}}
export function plantAt(sim,kind,x,y,now=Date.now()){
 if(!['lotus','bamboo'].includes(kind)||sim.plants.length>=MAX_PLANTS)return null;
 if(kind==='lotus'&&!onWater(x,y)||kind==='bamboo'&&!onPath(x,y))return null;
 if(sim.plants.some(p=>Math.hypot(p.x-x,(p.y-y)*.65)<.045))return null;
 const p={id:'plant-'+now.toString(36)+'-'+(++sim.serial),kind,x,y,stage:0,wateredAt:null};sim.plants.push(p);sim.dirty=true;return p;
}
export function plantHit(sim,x,y){return [...sim.plants].reverse().find(p=>Math.hypot(p.x-x,(p.y-y)*.65)<.047)||null}
export function waterPlant(sim,p,now=Date.now()){if(!p||p.stage>=3||p.wateredAt!==null)return false;p.wateredAt=now;sim.particles.push({x:p.x,y:p.y,kind:'water',age:0});sim.dirty=true;return true}
export function harvestPlant(sim,p){if(!p||p.stage<3)return false;sim.plants=sim.plants.filter(q=>q.id!==p.id);sim.events.push({type:'harvest',kind:p.kind});sim.particles.push({x:p.x,y:p.y,kind:'harvest',age:0});sim.dirty=true;return true}
export const catFrame=c=>c.pose==='walk'?Math.floor(c.walkTime*9)%4:c.pose==='eat'?8+Math.floor(c.age*3)%2:c.pose==='play'?10+Math.floor(c.age*3)%2:c.pose==='sleep'?7:c.pose==='pet'?5:4+Math.floor(c.restTime/3)%2;
function finish(sim,type){sim.events.push({type});sim.cat.order=null;sim.cat.pose='idle';sim.cat.age=0;sim.cat.restTime=0;sim.food=null;sim.ball=null;sim.dirty=true}
export function stepLiving(sim,dt,now=Date.now(),{autonomous=true,reduced=false}={}){
 dt=clamp(dt,0,.12);sim.clock+=dt;const c=sim.cat;c.age+=dt;
 if(c.order?.phase==='act'){
  const type=c.order.type;c.pose={feed:'eat',play:'play',pet:'pet',rest:'sleep'}[type]||'idle';
  if(type==='play'&&sim.ball){sim.ball.age+=dt;sim.ball.x=clamp(c.x+.017+Math.sin(sim.ball.age*6)*.012,WALK_MIN,WALK_MAX)}
  if(c.age>=({feed:2.4,play:2,pet:1.1,rest:3}[type]||.1))finish(sim,type);
 }else{
  const delta=c.target-c.x;
  if(Math.abs(delta)>.002){c.face=Math.sign(delta);c.x+=Math.sign(delta)*Math.min(Math.abs(delta),dt*(reduced?.11:.082));c.y=pathY(c.x);c.walkTime+=dt;c.pose='walk';c.restTime=0;}
  else {c.x=c.target;c.y=pathY(c.x);c.pose='idle';c.restTime+=dt;
   if(c.order){if(c.order.type==='walk')finish(sim,'walk');else{c.order.phase='act';c.age=0;if(c.order.type==='pet')sim.particles.push({x:c.x,y:c.y-.055,kind:'heart',age:0});}}
   else if(autonomous&&!reduced&&c.restTime>4.5+Math.sin(sim.clock)*1.2){c.restTime=0;c.target=clamp(c.x+(Math.sin(sim.clock*.7)>0?.19:-.19),WALK_MIN,WALK_MAX);if(Math.abs(c.target-c.x)<.02)c.target=c.x>.5?.36:.68;}
  }
 }
 for(const p of sim.plants){if(p.wateredAt!==null&&now-p.wateredAt>=GROW_MS){p.stage=Math.min(3,p.stage+1);p.wateredAt=null;sim.dirty=true;sim.particles.push({x:p.x,y:p.y,kind:'harvest',age:0});}}
 sim.ripples=sim.ripples.filter(r=>(r.age+=dt)<2.5);sim.particles=sim.particles.filter(p=>(p.age+=dt)<1.7);
 if(sim.fishTarget){sim.fishTarget.ttl-=dt;if(sim.fishTarget.ttl<=0)sim.fishTarget=null}
 for(let i=0;i<sim.fish.length;i++){
  const f=sim.fish[i];f.phase+=dt*5;
  const a=sim.clock*.18+i*1.1;const tx=sim.fishTarget?sim.fishTarget.x+Math.sin(i*2)*.034:.44+Math.sin(a)*.19,ty=sim.fishTarget?sim.fishTarget.y+Math.cos(i*2)*.024:.66+Math.cos(a*1.12)*.045;
  const dx=tx-f.x,dy=ty-f.y;const heading=Math.atan2(dy,dx);let diff=Math.atan2(Math.sin(heading-f.angle),Math.cos(heading-f.angle));f.angle+=clamp(diff,-dt*2,dt*2);const v=.024;f.x=clamp(f.x+Math.cos(f.angle)*v*dt,waterRegion.left+.02,waterRegion.right-.02);f.y=clamp(f.y+Math.sin(f.angle)*v*dt,waterRegion.top+.02,waterRegion.bottom-.02);
 }
 return sim;
}
export function makeProjection(w,h,iw,ih,camera=.5,zoom=1){const scale=Math.max(w/iw,h/ih)*zoom,cw=iw*scale,ch=ih*scale;const left=clamp(w*.5-camera*cw,w-cw,0),top=(h-ch)*.5;return {w,h,cw,ch,left,top,point:(x,y)=>({x:left+x*cw,y:top+y*ch}),unpoint:(x,y)=>({x:(x-left)/cw,y:(y-top)/ch})}}
