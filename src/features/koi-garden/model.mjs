import {safeDecor} from './ecosystem.mjs';
export const FISH = [
 ['august','August','Kohaku','Calm · Curious',0,.93],['sakura','Sakura','Taisho Sanke','Friendly · Playful',1,.85],
 ['aurelia','Aurelia','Yamabuki Ogon','Curious · Bold',2,.88],['luna','Luna','Shiro Utsuri','Quiet · Gentle',3,.92],
 ['sumi','Sumi','Hi Utsuri','Independent · Swift',4,.83],['ren','Ren','Kohaku','Gentle · Social',0,.73],
 ['mika','Mika','Taisho Sanke','Bright · Social',1,.72],['amber','Amber','Yamabuki Ogon','Patient · Calm',2,.76],
 ['yuki','Yuki','Shiro Utsuri','Shy · Observant',3,.68],['kaede','Kaede','Hi Utsuri','Adventurous · Curious',4,.78],
 ['hikari','Hikari','Kohaku','Graceful · Gentle',0,.80],['nami','Nami','Taisho Sanke','Curious · Social',1,.77],
 ['kin','Kin','Yamabuki Ogon','Calm · Patient',2,.82],['sora','Sora','Shiro Utsuri','Quiet · Independent',3,.74],
 ['akari','Akari','Hi Utsuri','Bright · Playful',4,.76],['haru','Haru','Kohaku','Gentle · Curious',0,.70],
];
export const MOODS = [
 {id:'morning',name:'Pearl Morning',vi:'Sớm ngọc trai',tint:[1.08,1.04,.95],light:1.05},
 {id:'sunset',name:'Imperial Sunset',vi:'Hoàng hôn cung đình',tint:[1.28,.88,.61],light:1.02},
 {id:'moon',name:'Moonlit Garden',vi:'Vườn trăng',tint:[.52,.80,1.28],light:.69},
 {id:'rain',name:'Rainy Huế',vi:'Mưa Huế',tint:[.74,.92,1.08],light:.83},
 {id:'lotus',name:'Lotus Season',vi:'Mùa sen',tint:[1.1,1.13,.90],light:1.12},
 {id:'zen',name:'Zen Evening',vi:'Tĩnh lặng',tint:[.82,.90,.84],light:.72},
];
export const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const defaultState=()=>({version:1, names:{}, bond:{}, care:{}, companion:null, decor:[], autoMood:false, diary:[], mood:'morning', fed:0});
export function loadState(storage,key){
 try {const x=JSON.parse(storage?.getItem(key)||'null');if(x?.version!==1)return defaultState();const out=defaultState();
 for(const [id] of FISH){if(typeof x.names?.[id]==='string'&&x.names[id].trim())out.names[id]=x.names[id].trim().slice(0,28);if(Number.isFinite(x.bond?.[id]))out.bond[id]=clamp(x.bond[id],0,100);}
 for(const [id] of FISH){const c=x.care?.[id];if(c&&Number.isFinite(c.bornAt)&&c.bornAt>0){out.care[id]={bornAt:Math.min(c.bornAt,Date.now()),meals:clamp(Math.floor(Number(c.meals)||0),0,1e6),lastFedAt:clamp(Number(c.lastFedAt)||0,0,Date.now()),spot:c.spot&&Number.isFinite(c.spot.x)&&Number.isFinite(c.spot.y)?{x:clamp(c.spot.x,.06,.94),y:clamp(c.spot.y,.08,.92)}:null};}}
 out.decor=safeDecor(x.decor);out.autoMood=x.autoMood===true;
 out.companion=FISH.some(f=>f[0]===x.companion)?x.companion:null;
 out.diary=Array.isArray(x.diary)?x.diary.filter(e=>e&&typeof e.text==='string'&&Number.isFinite(e.at)).slice(0,60):[];
 out.mood=MOODS.some(m=>m.id===x.mood)?x.mood:'morning';out.fed=Number.isFinite(x.fed)?clamp(x.fed,0,1e9):0;return out;
 }catch{return defaultState();}
}
export function log(state,text,at=Date.now()){state.diary.unshift({text:String(text).slice(0,180),at});state.diary=state.diary.slice(0,60);}
export function nameOf(state,fish){return state.names[fish.id]||fish.name;}
export function rename(state,id,value){const clean=String(value).trim().slice(0,28);if(!clean||!FISH.some(f=>f[0]===id))return false;state.names[id]=clean;log(state,'Renamed koi · '+clean);return true;}
// Non-punitive, browser-local sanctuary lifecycle. Existing names and bonds are preserved.
export function ensureCare(state,now=Date.now()){
 for(const [id] of FISH)if(!state.care[id])state.care[id]={bornAt:now,meals:0,lastFedAt:0};
}
export function fishVitals(state,id,now=Date.now()){
 const c=state.care[id]||{bornAt:now,meals:0,lastFedAt:0};
 const ageDays=Math.max(0,(now-c.bornAt)/86400000);
 return {ageDays:Math.floor(ageDays),meals:c.meals,growth:Math.round(clamp(12+ageDays*1.8+c.meals*2.8,12,100)),satiety:c.lastFedAt?Math.round(clamp(100-(now-c.lastFedAt)/36000,0,100)):0,lastFedAt:c.lastFedAt,bond:Math.round(state.bond[id]||0)};
}
export function recordMeal(state,id,now=Date.now(),spot=null){
 if(!FISH.some(f=>f[0]===id))return false;
 ensureCare(state,now);const c=state.care[id];if(c.lastFedAt&&now-c.lastFedAt<1600)return false;
 c.meals=Math.min(1e6,c.meals+1);c.lastFedAt=now;if(spot&&Number.isFinite(spot.x)&&Number.isFinite(spot.y))c.spot={x:clamp(spot.x,.06,.94),y:clamp(spot.y,.08,.92)};state.bond[id]=clamp((state.bond[id]||0)+1.5,0,100);return true;
}
export function applyLife(state,school,now=Date.now()){
 for(const f of school){const v=fishVitals(state,f.id,now);f.targetSize=f.baseSize*(.83+v.growth*.0032);f.satiety=v.satiety;f.affinity=v.bond/100;f.companion=state.companion===f.id;if(state.care[f.id]?.spot)f.feedingSpot=state.care[f.id].spot;}
}
// Elliptical safe swimming area inside the original cinematic photograph.
// Coordinates are shared with the existing interaction and persistence system.
const CX=.5,CY=.55,RX=.405,RY=.325;
const TAU=2*Math.PI;
export function pondPoint(x,y,limit=.90){const r=Math.hypot((x-CX)/RX,(y-CY)/RY);return r>limit?{x:CX+(x-CX)*limit/r,y:CY+(y-CY)*limit/r}:{x,y};}
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function chooseWaypoint(f){
 const n=++f.leg,seed=f.seed*37+n*13,theta=TAU*hash(seed),r=.32+.59*Math.sqrt(hash(seed+1));
 f.wx=CX+Math.cos(theta)*RX*r;f.wy=CY+Math.sin(theta)*RY*r;f.remaining=5+hash(seed+2)*8;
}
export function makeSchool(){return FISH.map(([id,name,variety,trait,sprite,size],i)=>{
 const theta=i*2.399963,r=.16+.80*Math.sqrt((i+.5)/FISH.length);
 const f={id,name,variety,trait,sprite,identity:i,size,baseSize:size,targetSize:size,satiety:0,affinity:0,personality:i%5,energy:1,x:CX+Math.cos(theta)*RX*r,y:CY+Math.sin(theta)*RY*r,angle:(theta+Math.PI/2)%TAU,phase:i*1.47,speed:.035+hash(i+1)*.022,depth:.18+hash(i+80)*.58,targetDepth:.34,sideAngle:Math.PI/2,sideFacing:1,sideDirection:Math.sin((theta+Math.PI/2)%TAU),feedingSpot:null,wander:i*.77,seed:i+1,leg:0,remaining:0,v:.04,turn:0,stroke:.82};chooseWaypoint(f);return f;
});}
// Greedy feeding assignments with at most two responders per pellet. Stable
// preference prevents fish switching between nearly identical pellets each frame.
export function feedingAssignments(school,food,aspect=1){
 const out=new Map();if(!food?.length)return out;const metric=Math.max(.5,aspect);
 const available=school.filter(f=>f.satiety<94);
 for(const pellet of food){if(!available.length)break;for(let slot=0;slot<2&&available.length;slot++){
  let best=0,score=Infinity;for(let k=0;k<available.length;k++){const f=available[k],d=Math.hypot((f.x-pellet.x)*metric,f.y-pellet.y,(f.depth-(pellet.depth??.22))*.24)-(f.foodTarget===pellet?.04:0)+f.satiety*.0007;if(d<score){score=d;best=k;}}
  const f=available.splice(best,1)[0];out.set(f.id,pellet);
 }}
 return out;
}
// Pellets float briefly, then slowly sink without moving outside the pond.
export function advancePellet(p,dt){p.age=(p.age??0)+dt;if(p.age>.8)p.depth=clamp((p.depth??.22)+dt*.024,.08,.76);return p;}
export function pelletEater(school,p,aspect=1,now=Date.now()){
 let nearest=null,best=Infinity;const metric=Math.max(.5,aspect);
 for(const f of school){if(f.satiety>=94||(f.mealCooldownUntil??0)>now)continue;const d=Math.hypot((p.x-f.x)*metric,p.y-f.y),depth=Math.abs((p.depth??.22)-f.depth);if(d<.037&&depth<.185&&d+depth*.025<best){best=d+depth*.025;nearest=f;}}
 return nearest;
}
export function stepSchool(school,dt,time,food,call,aspect=1,pointer=null){
 dt=clamp(dt,0,.066);if(!dt)return;const metric=Math.max(.5,aspect);
 // Snapshot positions: no ordering advantage for earlier fish in the array.
 const snapshot=school.map(f=>({x:f.x,y:f.y,angle:f.angle,v:f.v,depth:f.depth}));const assigned=feedingAssignments(school,food,metric);
 for(let i=0;i<school.length;i++){
  const f=school[i];f.size+=(f.targetSize-f.size)*(1-Math.exp(-dt*1.4));f.wander+=dt*(.19+f.personality*.035);f.remaining-=dt;
  if(f.remaining<0||Math.hypot((f.wx-f.x)*metric,f.wy-f.y)<.055)chooseWaypoint(f);
  const pellet=assigned.get(f.id);f.foodTarget=pellet??null;
  // Callers converge towards different points on a small ring, not one point.
  const callTarget=call&&(f.companion||f.affinity>.2||f.personality!==3)?{...call,x:call.x+Math.cos(f.seed*2.399)*.055/metric,y:call.y+Math.sin(f.seed*2.399)*.055}:null;
  const target=pellet||callTarget||(pointer&&(f.companion||f.affinity>.42||f.personality<2)?pointer:null);
  f.activity=pellet?'feeding':callTarget?'approaching':target?'curious':'cruising';
  let tx=f.wx,ty=f.wy;
  if(target){tx=target.x;ty=target.y;}
  else if(f.feedingSpot&&f.affinity>.25){tx=tx*.88+f.feedingSpot.x*.12;ty=ty*.88+f.feedingSpot.y*.12;}
  // Project any interaction destination safely inside the visible pond.
  let rr=Math.hypot((tx-CX)/RX,(ty-CY)/RY);if(rr>.94){tx=CX+(tx-CX)*.94/rr;ty=CY+(ty-CY)*.94/rr;}
  let dx=(tx-f.x)*metric,dy=ty-f.y,d=Math.hypot(dx,dy),vx=dx/Math.max(d,.001),vy=dy/Math.max(d,.001);
  // Slow glide near a destination rather than abruptly reversing.
  if(target&&d<.045){const orbit=f.seed%2?1:-1;vx=Math.sin(f.angle)*.5-Math.cos(f.angle)*orbit*.40;vy=-Math.cos(f.angle)*.5-Math.sin(f.angle)*orbit*.40;}
  let crowd=0,alignX=0,alignY=0,neighbors=0;
  for(let j=0;j<snapshot.length;j++){
   if(j===i)continue;const g=snapshot[j],depthDelta=Math.abs(g.depth-f.depth);
   const ax=(f.x-g.x)*metric,ay=f.y-g.y,dist=Math.hypot(ax,ay),reach=.135+(f.size+school[j].size)*.035;
   const ahead=Math.sin(f.angle)*(-ax)-Math.cos(f.angle)*(-ay);
   if(dist<reach&&dist>.00001){const force=(1-dist/reach)*(1-depthDelta*.65)*2.35;vx+=ax/dist*force;vy+=ay/dist*force;if(ahead>0)crowd=Math.max(crowd,force);}
   if(!target&&f.personality!==3&&dist>.10&&dist<.28&&depthDelta<.35){alignX+=Math.sin(g.angle);alignY-=Math.cos(g.angle);neighbors++;}
  }
  if(neighbors){vx+=alignX/neighbors*.11;vy+=alignY/neighbors*.11;}
  // Anticipate the shoreline and turn before reaching it, not at a hard edge.
  const px=f.x+Math.sin(f.angle)*.12/metric,py=f.y-Math.cos(f.angle)*.12;
  const near=Math.max(Math.hypot((f.x-CX)/RX,(f.y-CY)/RY),Math.hypot((px-CX)/RX,(py-CY)/RY));
  if(near>.77){const inwardX=(CX-f.x)*metric,inwardY=CY-f.y,l=Math.max(.001,Math.hypot(inwardX,inwardY)),force=clamp((near-.77)*6.5,0,3.5);vx+=inwardX/l*force;vy+=inwardY/l*force;}
  const desired=Math.atan2(vx,-vy),error=deltaAngle(f.angle,desired);
  const wantedTurn=clamp(error*2.1,-1.65,1.65);f.turn+=(wantedTurn-f.turn)*(1-Math.exp(-dt*4.5));f.angle+=f.turn*dt;
  const cruise=target?1.24+.21*clamp(d/.16,0,1):.76+.18*Math.sin(f.wander)+f.personality*.065;
  const slow=Math.max(.36,1-Math.abs(error)*.20-crowd*.24)*(near>1?.66:1);
  const desiredSpeed=f.speed*cruise*slow*(target&&d<.045?.62:1);
  f.v+=(desiredSpeed-f.v)*(1-Math.exp(-dt*1.9));f.energy=f.v/f.speed;
  f.stroke+=(clamp(.43+f.energy*.45+Math.abs(f.turn)*.08,.40,1.16)-f.stroke)*(1-Math.exp(-dt*2.4));
  f.phase+=dt*(2.3+f.energy*3.5);
  const lane=.17+hash(f.seed*23+81)*.60;f.targetDepth=target?clamp((target.depth??.23)+(hash(f.seed+193)-.5)*.19,.10,.88):clamp(lane+.14*Math.sin(f.wander*.55+f.seed),.10,.90);
  f.depth+=(f.targetDepth-f.depth)*(1-Math.exp(-dt*.43));
  const dir=Math.sin(f.angle);f.sideDirection+=(dir-f.sideDirection)*(1-Math.exp(-dt*3.5));f.sideFacing=f.sideDirection>=0?1:-1;f.sideAngle=f.sideFacing*Math.PI/2+f.sideFacing*clamp((f.targetDepth-f.depth)*.26,-.12,.12);
  const velocity=f.v*(.97+.03*Math.cos(f.phase));
  f.x+=Math.sin(f.angle)*velocity*dt/metric;f.y-=Math.cos(f.angle)*velocity*dt;
  // Safety only, never teleport to a rectangular edge.
  rr=Math.hypot((f.x-CX)/RX,(f.y-CY)/RY);if(rr>1){f.x=CX+(f.x-CX)/rr;f.y=CY+(f.y-CY)/rr;}
 }
}
