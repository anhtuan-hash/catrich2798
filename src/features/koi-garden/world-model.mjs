export const WORLD_PLACES=['citadel','bridge','pavilion','lotus'];
export const WORLD_SEEDS=['lotus','bamboo'];
const count=(n)=>Number.isSafeInteger(n)&&n>=0?n:0;
const emptyPlot=()=>({kind:null,stage:0});
export function dailyJourney(events=[],loading=false){
 const tasks=(Array.isArray(events)?events:[]).filter(x=>x&&typeof x.done==='boolean');
 const total=tasks.length,done=tasks.filter(x=>x.done).length;
 return {total,done,loading:Boolean(loading),eligible:!loading&&total>0&&done===total};
}
export function normalizeWorld(s={}){
 const raw=s&&typeof s==='object'?s:{};
 return {night:raw.night===true,lantern:raw.lantern===true,
  visits:WORLD_PLACES.filter(p=>Array.isArray(raw.visits)&&raw.visits.includes(p)),
  plots:Array.from({length:3},(_,i)=>{const plot=raw.plots?.[i];return WORLD_SEEDS.includes(plot?.kind)?{kind:plot.kind,stage:Math.min(3,count(plot.stage))}:emptyPlot()}),
  harvest:{lotus:count(raw.harvest?.lotus),bamboo:count(raw.harvest?.bamboo)},ornament:raw.lantern===true&&raw.ornament===true,
  relaxation:count(raw.relaxation)};
}
export function readWorld(key,storage){
 try{return normalizeWorld(JSON.parse((storage??globalThis.localStorage).getItem(key)||'{}'));}catch{return normalizeWorld()}
}
export function saveWorld(key,state,storage){try{(storage??globalThis.localStorage).setItem(key,JSON.stringify(normalizeWorld(state)));return true}catch{return false}}
export function advanceWorld(state,action){
 const a=typeof action==='string'?{type:action}:action||{};
 const nextCount=n=>Math.min(Number.MAX_SAFE_INTEGER,n+1);
 switch(a.type){
  case 'day':return {...state,night:false};
  case 'night':return {...state,night:true};
  case 'visit':return WORLD_PLACES.includes(a.place)&&!state.visits.includes(a.place)?{...state,visits:[...state.visits,a.place]}:state;
  case 'plant':case 'water':case 'harvest':{
   if(!Number.isInteger(a.index)||a.index<0||a.index>=state.plots.length)return state;
   const p=state.plots[a.index];let replacement,harvest=state.harvest;
   if(a.type==='plant'&&!p.kind&&WORLD_SEEDS.includes(a.kind))replacement={kind:a.kind,stage:0};
   if(a.type==='water'&&p.kind&&p.stage<3)replacement={...p,stage:p.stage+1};
   if(a.type==='harvest'&&p.kind&&p.stage===3){replacement=emptyPlot();harvest={...harvest,[p.kind]:nextCount(harvest[p.kind])}}
   if(!replacement)return state;
   return {...state,harvest,plots:state.plots.map((x,i)=>i===a.index?replacement:x)};
  }
  case 'unlock':return {...state,lantern:true};
  case 'ornament':return state.lantern?{...state,ornament:!state.ornament}:state;
  case 'relax-complete':return {...state,relaxation:nextCount(state.relaxation)};
  default:return state;
 }
}
export function readHueWeather(storage,now=Date.now()){
 try{const w=JSON.parse((storage??globalThis.localStorage).getItem('av-hub-weather-v1:hue')||'null');return w?.city==='hue'&&Number.isFinite(w.temp)&&Number.isFinite(w.at)&&now-w.at>=0&&now-w.at<2*60*60*1000?w:null}catch{return null}
}
