export const PLACES=['veranda','tea','pond','rain'];
export const GIFTS=['lotus','leaf','porcelain','lantern'];
export const initial=()=>({bond:12,meals:0,pets:0,plays:0,place:'veranda',gifts:[],lastVisit:'',lastAction:0});
const number=(v,max=100000)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
export function readCat(storage,key){
 try{const x=JSON.parse(storage.getItem(key));if(!x||typeof x!=='object')return initial();
 return {bond:number(x.bond,100),meals:number(x.meals),pets:number(x.pets),plays:number(x.plays),place:PLACES.includes(x.place)?x.place:'veranda',gifts:GIFTS.filter(g=>Array.isArray(x.gifts)&&x.gifts.includes(g)),lastVisit:typeof x.lastVisit==='string'?x.lastVisit:'',lastAction:number(x.lastAction,Number.MAX_SAFE_INTEGER)};
 }catch{return initial()}
}
export function writeCat(storage,key,state){try{storage.setItem(key,JSON.stringify(state))}catch{}}
export function hueHour(now=new Date()){return Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',hourCycle:'h23'}).format(now))}
export function hueDay(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
export function routine(hour){return hour<6||hour>=22?'sleep':hour<10?'sun':hour<15?'nap':hour<19?'curious':'evening'}
export function updateCat(s,action,now=Date.now()){
 if(action.type==='place')return PLACES.includes(action.place)?{...s,place:action.place}:s;
 if(action.type==='visit'){const d=hueDay(new Date(now));return s.lastVisit===d?s:{...s,lastVisit:d,bond:Math.min(100,s.bond+1)}}
 if(!['pet','feed','play'].includes(action.type)||now-s.lastAction<1000)return s;
 const k={pet:'pets',feed:'meals',play:'plays'}[action.type],v={...s,[k]:Math.min(100000,s[k]+1),bond:Math.min(100,s.bond+(action.type==='play'?3:2)),lastAction:now};
 const total=v.meals+v.pets+v.plays;
 if(total%5===0&&v.gifts.length<GIFTS.length)v.gifts=[...v.gifts,GIFTS.find(g=>!v.gifts.includes(g))];
 return v;
}
