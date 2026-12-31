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
export const defaultState=()=>({version:1, names:{}, bond:{}, diary:[], mood:'morning', fed:0});
export function loadState(storage,key){
 try {const x=JSON.parse(storage?.getItem(key)||'null');if(x?.version!==1)return defaultState();const out=defaultState();
 for(const [id] of FISH){if(typeof x.names?.[id]==='string'&&x.names[id].trim())out.names[id]=x.names[id].trim().slice(0,28);if(Number.isFinite(x.bond?.[id]))out.bond[id]=clamp(x.bond[id],0,100);}
 out.diary=Array.isArray(x.diary)?x.diary.filter(e=>e&&typeof e.text==='string'&&Number.isFinite(e.at)).slice(0,60):[];
 out.mood=MOODS.some(m=>m.id===x.mood)?x.mood:'morning';out.fed=Number.isFinite(x.fed)?clamp(x.fed,0,1e9):0;return out;
 }catch{return defaultState();}
}
export function log(state,text,at=Date.now()){state.diary.unshift({text:String(text).slice(0,180),at});state.diary=state.diary.slice(0,60);}
export function nameOf(state,fish){return state.names[fish.id]||fish.name;}
export function rename(state,id,value){const clean=String(value).trim().slice(0,28);if(!clean||!FISH.some(f=>f[0]===id))return false;state.names[id]=clean;log(state,'Renamed koi · '+clean);return true;}
export function makeSchool(){return FISH.map(([id,name,variety,trait,sprite,size],i)=>({id,name,variety,trait,sprite,size,x:.15+(i%5)*.175,y:.25+Math.floor(i/5)*.48,angle:(i*2.399)%6.283,phase:i*.97,speed:.045+(i%4)*.009,depth:.2+(i%5)*.13,wander:i*.77}));}
export function stepSchool(school,dt,time,food,call,aspect=1){
 dt=clamp(dt,0,.066);const metric=Math.max(.5,aspect);
 for(const f of school){
  f.phase+=dt*(3+f.speed*35);f.wander+=dt*.35;
  let vx=Math.sin(f.angle)+Math.sin(f.wander)*.35,vy=-Math.cos(f.angle)+Math.cos(f.wander*1.27)*.30;
  const target=food.reduce((near,p)=>!near||Math.hypot((p.x-f.x)*metric,p.y-f.y)<Math.hypot((near.x-f.x)*metric,near.y-f.y)?p:near,null)||call;
  if(target){vx=(target.x-f.x)*metric*4;vy=(target.y-f.y)*4;}
  for(const g of school){if(g===f)continue;let dx=(f.x-g.x)*metric,dy=f.y-g.y,d=Math.hypot(dx,dy);if(d<.12&&d>.0001){vx+=dx/d*(.12-d)*12;vy+=dy/d*(.12-d)*12;}}
  if(f.x<.11)vx+=(.11-f.x)*18;if(f.x>.89)vx-=(f.x-.89)*18;if(f.y<.13)vy+=(.13-f.y)*18;if(f.y>.87)vy-=(f.y-.87)*18;
  const desired=Math.atan2(vx,-vy);f.angle+=clamp(deltaAngle(f.angle,desired),-dt*2.35,dt*2.35);
  const velocity=f.speed*(target?2.1:1)*(.86+.14*Math.cos(f.phase));
  f.x=clamp(f.x+Math.sin(f.angle)*velocity*dt/metric,.06,.94);
  f.y=clamp(f.y-Math.cos(f.angle)*velocity*dt,.07,.93);
 }
}
