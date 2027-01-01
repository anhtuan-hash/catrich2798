export const WORLD_PLACES=['citadel','bridge','pavilion','lotus'];
export const WORLD_SEEDS=['lotus','bamboo'];
const count=(n)=>Number.isSafeInteger(n)&&n>=0?n:0;
const bounded=(n)=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):0;
const emptyPlot=()=>({kind:null,stage:0});
export function dailyJourney(events=[],loading=false){
 const tasks=(Array.isArray(events)?events:[]).filter(x=>x&&typeof x.done==='boolean');
 const total=tasks.length,done=tasks.filter(x=>x.done).length;
 return {total,done,loading:Boolean(loading),eligible:!loading&&total>0&&done===total};
}
export function normalizeWorld(s={}){
 const raw=s&&typeof s==='object'?s:{};
 return {night:raw.night===true,lantern:raw.lantern===true,pets:count(raw.pets),
  cat:{meals:count(raw.cat?.meals),plays:count(raw.cat?.plays),naps:count(raw.cat?.naps),energy:raw.cat?.energy==null?80:bounded(raw.cat.energy),fullness:raw.cat?.fullness==null?65:bounded(raw.cat.fullness)},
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
  case 'pet':return {...state,pets:nextCount(state.pets)};
  case 'feed-cat':return state.cat.fullness>=100?state:{...state,cat:{...state.cat,meals:nextCount(state.cat.meals),fullness:bounded(state.cat.fullness+25),energy:bounded(state.cat.energy+5)}};
  case 'play-cat':return state.cat.energy<15||state.cat.fullness<10?state:{...state,cat:{...state.cat,plays:nextCount(state.cat.plays),energy:bounded(state.cat.energy-15),fullness:bounded(state.cat.fullness-10)}};
  case 'rest-cat':return state.cat.energy>=100?state:{...state,cat:{...state.cat,naps:nextCount(state.cat.naps),energy:bounded(state.cat.energy+30)}};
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
