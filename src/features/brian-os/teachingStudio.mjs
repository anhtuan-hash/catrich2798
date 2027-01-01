const MAX_PHASES=10;
export const SIGNALS=['ready','quiet','pairs','groups','independent','attention','finish'];
export const defaultPlan=(en=false)=>[
 {title:en?'Warm-up':'Khởi động',minutes:5},
 {title:en?'Presentation':'Giới thiệu kiến thức',minutes:10},
 {title:en?'Practice':'Luyện tập',minutes:15},
 {title:en?'Production':'Vận dụng',minutes:10},
 {title:en?'Review & exit ticket':'Củng cố & exit ticket',minutes:5},
];
const text=(v,max)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';
const int=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.round(Number(v)))):fallback;
export function normalizePlan(value,en=false){
 const valid=Array.isArray(value)?value.slice(0,MAX_PHASES).filter(p=>p&&text(p.title,80)).map(p=>({title:text(p.title,80),minutes:int(p.minutes,1,120,5)})):[];
 return valid.length?valid:defaultPlan(en);
}
export function newSession(plan,now=Date.now()){
 return {plan:normalizePlan(plan),index:0,elapsedMs:0,startedAt:null,records:[],createdAt:now,notes:''};
}
export function normalizeStudio(value,en=false){
 const plan=normalizePlan(value?.plan,en);
 let session=null;
 if(value?.session&&Array.isArray(value.session.plan)&&value.session.plan.length){
  const s=value.session,p=normalizePlan(s.plan,en),index=int(s.index,0,p.length,0),duration=(p[index]?.minutes||0)*60000;
  const recorded=Array.isArray(s.records)?s.records.slice(0,index):[];
  const records=recorded.map((r,i)=>({index:i,elapsedMs:int(r?.elapsedMs,0,p[i].minutes*60000,0),status:r?.status==='skipped'?'skipped':'complete'}));
  if(records.length===index)session={plan:p,index,elapsedMs:int(s.elapsedMs,0,duration,0),startedAt:index<p.length&&Number.isFinite(s.startedAt)&&s.startedAt>0?s.startedAt:null,records,createdAt:int(s.createdAt,0,Number.MAX_SAFE_INTEGER,0),notes:typeof s.notes==='string'?s.notes.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').slice(0,600):''};
 }
 return {plan,session,signal:SIGNALS.includes(value?.signal)?value.signal:'ready'};
}
export function remainingMs(s,now=Date.now()){
 if(!s||s.index>=s.plan.length)return 0;
 return Math.max(0,s.plan[s.index].minutes*60000-s.elapsedMs-(s.startedAt===null?0:Math.max(0,now-s.startedAt)));
}
export function elapsedMs(s,now=Date.now()){
 return s&&s.index<s.plan.length?s.plan[s.index].minutes*60000-remainingMs(s,now):0;
}
export function sessionAction(s,action,now=Date.now()){
 if(!s||s.index>=s.plan.length)return s;
 if(action==='play'&&s.startedAt===null&&remainingMs(s,now)>0)return {...s,startedAt:now};
 if(action==='pause')return {...s,elapsedMs:elapsedMs(s,now),startedAt:null};
 if(action==='complete'||action==='skip'){
  return {...s,index:s.index+1,elapsedMs:0,startedAt:null,records:[...s.records,{index:s.index,elapsedMs:elapsedMs(s,now),status:action==='skip'?'skipped':'complete'}]};
 }
 return s;
}
export function formatRemaining(ms){const s=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
const key=owner=>'bos-teaching-studio-v1:'+encodeURIComponent(owner);
export function readStudio(owner,storage,en=false){
 if(!owner)return normalizeStudio(null,en);
 try{return normalizeStudio(JSON.parse(storage.getItem(key(owner))||'null'),en);}catch{return normalizeStudio(null,en);}
}
export function writeStudio(owner,storage,value,en=false){
 if(!owner)return false;
 try{storage.setItem(key(owner),JSON.stringify(normalizeStudio(value,en)));return true;}catch{return false;}
}
