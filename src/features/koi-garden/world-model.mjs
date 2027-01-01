export function dailyJourney(events=[],loading=false){
 const tasks=(Array.isArray(events)?events:[]).filter(x=>x&&typeof x.done==='boolean');
 const total=tasks.length,done=tasks.filter(x=>x.done).length;
 return {total,done,loading:Boolean(loading),eligible:!loading&&total>0&&done===total};
}
export function readWorld(key,storage){
 try{const s=JSON.parse((storage??globalThis.localStorage).getItem(key)||'{}');return {night:s.night===true,lantern:s.lantern===true,pets:Number.isSafeInteger(s.pets)&&s.pets>=0?s.pets:0};}catch{return {night:false,lantern:false,pets:0};}
}
export function saveWorld(key,state,storage){try{(storage??globalThis.localStorage).setItem(key,JSON.stringify(state));return true}catch{return false}}
export function advanceWorld(state,action){switch(action){case 'day':return {...state,night:false};case 'night':return {...state,night:true};case 'pet':return {...state,pets:Math.min(Number.MAX_SAFE_INTEGER,state.pets+1)};case 'unlock':return {...state,lantern:true};default:return state;}}

// Reuse the existing header weather cache; no extra upstream requests.
export function readHueWeather(storage,now=Date.now()){
 try{const w=JSON.parse((storage??globalThis.localStorage).getItem('av-hub-weather-v1:hue')||'null');return w?.city==='hue'&&Number.isFinite(w.temp)&&Number.isFinite(w.at)&&now-w.at>=0&&now-w.at<2*60*60*1000?w:null}catch{return null}
}
