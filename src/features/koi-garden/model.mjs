import {safeDecor} from './ecosystem.mjs';
export const FISH = [
 ['august','August','Kohaku','Calm · Curious',0,.93],['sakura','Sakura','Taisho Sanke','Friendly · Playful',1,.85],
 ['aurelia','Aurelia','Yamabuki Ogon','Curious · Bold',2,.88],['luna','Luna','Shiro Utsuri','Quiet · Gentle',3,.92],
 ['sumi','Sumi','Hi Utsuri','Independent · Swift',4,.83],['ren','Ren','Kohaku','Gentle · Social',0,.73],
 ['mika','Mika','Taisho Sanke','Bright · Social',1,.72],['amber','Amber','Yamabuki Ogon','Patient · Calm',2,.76],
 ['yuki','Yuki','Shiro Utsuri','Shy · Observant',3,.68],['kaede','Kaede','Hi Utsuri','Adventurous · Curious',4,.78],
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
export function makeSchool(){return FISH.map(([id,name,variety,trait,sprite,size],i)=>({id,name,variety,trait,sprite,size,baseSize:size,targetSize:size,satiety:0,affinity:0,personality:i%5,energy:1,x:.15+(i%5)*.175,y:.25+Math.floor(i/5)*.48,angle:(i*2.399)%6.283,phase:i*.97,speed:.045+(i%4)*.009,depth:.2+(i%5)*.13,targetDepth:.2+(i%5)*.13,sideAngle:Math.PI/2,sideFacing:1,feedingSpot:null,wander:i*.77}));}
export function stepSchool(school,dt,time,food,call,aspect=1,pointer=null){
 dt=clamp(dt,0,.066);const metric=Math.max(.5,aspect);
 for(const f of school){
  f.size+=(f.targetSize-f.size)*(1-Math.exp(-dt*1.4));f.phase+=dt*(2.5+f.speed*35)*f.energy;f.wander+=dt*(.25+f.personality*.055);
  let vx=Math.sin(f.angle)+Math.sin(f.wander)*.35,vy=-Math.cos(f.angle)+Math.cos(f.wander*1.27)*.30;
  const target=(f.satiety<94?food:[]).reduce((near,p)=>!near||Math.hypot((p.x-f.x)*metric,p.y-f.y)<Math.hypot((near.x-f.x)*metric,near.y-f.y)?p:near,null)||(call&&(f.companion||f.affinity>.2||f.personality!==3)?call:null)||(pointer&&(f.companion||f.affinity>.42||f.personality<2)?pointer:null);
  // Social koi are attracted to a loose neighbour, while shy fish keep distance.
  if(!target&&f.personality!==3){const g=school[(school.indexOf(f)+1)%school.length];const dx=(g.x-f.x)*metric,dy=g.y-f.y,d=Math.hypot(dx,dy);if(d>.18&&d<.38){vx+=dx*.65;vy+=dy*.65;}}
  if(!target&&f.feedingSpot&&f.affinity>.25){vx+=(f.feedingSpot.x-f.x)*.2;vy+=(f.feedingSpot.y-f.y)*.2;}
  f.targetDepth=target?clamp(target.depth??.23,.08,.92):clamp(.42+.27*Math.sin(f.wander*.7+f.personality),.12,.88);
  f.depth+=(f.targetDepth-f.depth)*(1-Math.exp(-dt*.55));
  if(target){vx=(target.x-f.x)*metric*4;vy=(target.y-f.y)*4;}
  for(const g of school){if(g===f)continue;let dx=(f.x-g.x)*metric,dy=f.y-g.y,d=Math.hypot(dx,dy);if(d<.12&&d>.0001){vx+=dx/d*(.12-d)*12;vy+=dy/d*(.12-d)*12;}}
  if(f.x<.11)vx+=(.11-f.x)*18;if(f.x>.89)vx-=(f.x-.89)*18;if(f.y<.13)vy+=(.13-f.y)*18;if(f.y>.87)vy-=(f.y-.87)*18;
  const desired=Math.atan2(vx,-vy);f.angle+=clamp(deltaAngle(f.angle,desired),-dt*2.35,dt*2.35);
  const want=target?1.7:0.83+f.personality*.09;f.energy+=(want-f.energy)*(1-Math.exp(-dt*2));const dir=Math.sin(f.angle);if(Math.abs(dir)>.21)f.sideFacing=dir>0?1:-1;const sideTarget=f.sideFacing*Math.PI/2+(f.targetDepth-f.depth)*.24;f.sideAngle+=deltaAngle(f.sideAngle,sideTarget)*(1-Math.exp(-dt*3));
  const velocity=f.speed*f.energy*(.92+.08*Math.cos(f.phase));
  f.x=clamp(f.x+Math.sin(f.angle)*velocity*dt/metric,.06,.94);
  f.y=clamp(f.y-Math.cos(f.angle)*velocity*dt,.07,.93);
 }
}
