// Account-scoped appearance preferences only. No timetable data is persisted.
export const DEFAULT_DOCK = Object.freeze(['apps','command','timetable','board','focus','admin']);
export const DOCK_IDS = Object.freeze([...DEFAULT_DOCK,'dashboard','homeroom','gradebook','assessment','reports','team','knowledge','koi','profile']);
export const TYPE_GROUPS = Object.freeze(['greeting','nav','cards','calendar','hub','dock']);
export const FONTS = Object.freeze({default:'',system:'system-ui, sans-serif',arial:'Arial, sans-serif',georgia:'Georgia, serif',times:'"Times New Roman", serif',inter:'"Brian OS Inter", system-ui, sans-serif'});
export const TIME_KEYS = Object.freeze(['S1','S2','S3','S4','S5','C1','C2','C3','C4','C5']);
const validTime = v => typeof v==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function normalizeIntelligence(value){
 const dock=Array.isArray(value?.dock)?[...new Set(value.dock.filter(x=>DOCK_IDS.includes(x)))].slice(0,6):[...DEFAULT_DOCK];
 const typography={};for(const group of TYPE_GROUPS){const p=value?.typography?.[group];if(!p)continue;const family=Object.hasOwn(FONTS,p.family)?p.family:'default';const weight=[300,350,400,450,500,550,600,650,700].includes(p.weight)?p.weight:0;const spacing=[-0.02,0,0.02,0.04].includes(p.spacing)?p.spacing:null; if(family!=='default'||weight||spacing!==null)typography[group]={family,weight,spacing};}
 const times={};for(const k of TIME_KEYS)if(validTime(value?.times?.[k]))times[k]=value.times[k];
 return {dock:dock.length?dock:[...DEFAULT_DOCK],typography,times,scale:[.85,.9,.95,1,1.05].includes(value?.scale)?value.scale:1,privacy:value?.privacy===true,live:value?.live!==false};
}
const storageKey=id=>'bes:bos-intelligence-v1:'+encodeURIComponent(String(id));
export function loadIntelligence(id,storage){if(!id)return normalizeIntelligence(null);try{return normalizeIntelligence(JSON.parse(storage.getItem(storageKey(id))||'null'));}catch{return normalizeIntelligence(null);}}
export function saveIntelligence(id,value,storage){if(!id)return false;try{storage.setItem(storageKey(id),JSON.stringify(normalizeIntelligence(value)));return true;}catch{return false;}}
export function typeStyle(p){const result={};for(const group of TYPE_GROUPS){const v=p.typography[group];if(!v)continue;if(v.family!=='default')result['--bos-v11-'+group+'-font']=FONTS[v.family];if(v.weight)result['--bos-v11-'+group+'-weight']=v.weight;if(v.spacing!==null)result['--bos-v11-'+group+'-spacing']=v.spacing+'em';}if(p.scale!==1)result['--bos-v11-greeting-scale']=p.scale;return result;}
export const dateString=(year,month,day)=>year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');
export function agendaSummary(agenda,date,times,now){
 if(!agenda||!agenda.covered.includes(date))return {known:false,slots:[],next:null};
 const slots=agenda.slots.filter(s=>s.date===date).map(s=>({...s,time:times[s.session+s.period]||null}));
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const next=date===today&&slots.length&&slots.every(s=>s.time)?slots.map(s=>({...s,at:Date.parse(date+'T'+s.time+':00+07:00')})).filter(s=>s.at>=now).sort((a,b)=>a.at-b.at)[0]||null:null;
 return {known:true,slots,next:next?{...next,minutes:Math.ceil((next.at-now)/60000)}:null};
}
