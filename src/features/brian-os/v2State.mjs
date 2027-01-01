// Personal workspace data, local to an authenticated account; no remote writes.
import {DEFAULT_DOCK,DOCK_IDS} from './intelligence.mjs';
export const WIDGETS=['calendar','hub','today','alerts','focus'];
export const PRESETS={
 teaching:{vi:'Giảng dạy',en:'Teaching',dock:['dashboard','timetable','assessment','knowledge','board','focus']},
 homeroom:{vi:'Chủ nhiệm',en:'Homeroom',dock:['homeroom','gradebook','timetable','reports','command','focus']},
 department:{vi:'Tổ chuyên môn',en:'Department',dock:['team','reports','dashboard','timetable','command','admin']},
 research:{vi:'Nghiên cứu',en:'Research',dock:['knowledge','apps','command','board','focus','koi']},
};
const text=(value,max=120)=>typeof value==='string'?value.replace(/\s+/g,' ').trim().slice(0,max):'';
const IDs=(values,allowed,limit)=>Array.isArray(values)?[...new Set(values.filter(x=>allowed.includes(x)))].slice(0,limit):[];
const idString=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'+07:00'))&&new Date(Date.parse(s+'+07:00')+7*3600000).toISOString().slice(0,16)===s;
export function normalizeV2(value){
 const v=value&&typeof value==='object'?value:{};
 const widgetOrder=IDs(v.widgetOrder,WIDGETS,WIDGETS.length);
 const profiles=Array.isArray(v.profiles)?v.profiles.filter(p=>idString(p?.id)&&text(p.name,40)).slice(0,12).map(p=>({id:p.id,name:text(p.name,40),dock:IDs(p.dock,DOCK_IDS,6)})).filter(p=>p.dock.length):[];
 const reminders=Array.isArray(v.reminders)?v.reminders.filter(r=>idString(r?.id)&&text(r.title)&&validDate(r.due)).slice(0,120).map(r=>({id:r.id,title:text(r.title),due:r.due,priority:['high','normal'].includes(r.priority)?r.priority:'normal',done:r.done===true})):[];
 return {widgetOrder:[...widgetOrder,...WIDGETS.filter(w=>!widgetOrder.includes(w))],hidden:Array.isArray(v.hidden)?IDs(v.hidden,WIDGETS,WIDGETS.length):['today','alerts','focus'],density:Object.fromEntries(WIDGETS.map(w=>[w,v.density?.[w]==='compact'?'compact':'full'])),
  accent:['pearl','aurora','rose'].includes(v.accent)?v.accent:'pearl',wallpaper:['glass','mist','clear'].includes(v.wallpaper)?v.wallpaper:'glass',profiles,activeProfile:text(v.activeProfile,80),recent:IDs(v.recent,DOCK_IDS,12),
  reminders,read:Array.isArray(v.read)?[...new Set(v.read.filter(r=>typeof r==='string'&&r.length<=128))].slice(-250):[],quiet:v.quiet===true};
}
const key=id=>'bes:bos-v2:'+encodeURIComponent(String(id));
export function loadV2(id,storage){try{return normalizeV2(id?JSON.parse(storage.getItem(key(id))||'null'):null)}catch{return normalizeV2(null)}}
export function writeV2(id,state,storage){if(!id)return false;try{storage.setItem(key(id),JSON.stringify(normalizeV2(state)));return true}catch{return false}}
export function moveWidget(state,id,target){const order=[...state.widgetOrder],i=order.indexOf(id),j=order.indexOf(target);if(i<0||j<0||i===j)return state;order.splice(i,1);order.splice(j,0,id);return {...state,widgetOrder:order}}
export function trackRecent(state,id){return DOCK_IDS.includes(id)?{...state,recent:[id,...state.recent.filter(x=>x!==id)].slice(0,12)}:state}
export function permittedDock(ids,allowed){return IDs(ids,DOCK_IDS,6).filter(allowed)}
export function reminderDue(reminder,now){return !reminder.done&&Date.parse(reminder.due+'+07:00')<=now}
const dayFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});
export function reminderDate(now){return dayFormatter.format(now)}
export function focusOverview(storage,owner,now){
 if(!owner)return {remaining:1500000,running:false,minutes:0,sessions:0,days:[]};
 let raw={},record={};try{raw=JSON.parse(storage.getItem('bfc-timer-v4:'+owner)||'{}')||{};record=JSON.parse(storage.getItem('bfc-living-atelier-v7:'+owner)||'{}')||{};}catch{}
 const clamp=x=>Math.max(0,Math.min(180*60000,x));
 const remaining=raw.running&&Number.isFinite(raw.deadline)?clamp(raw.deadline-now):Number.isFinite(raw.remainingMs)?clamp(raw.remainingMs):1500000;
 const list=(Array.isArray(record.sessions)?record.sessions:[]).filter(s=>Number.isFinite(s?.at)&&s.at>0&&s.at<=now&&Number.isFinite(s.minutes)&&s.minutes>0&&s.minutes<=180);
 const buckets=new Map();for(const s of list){const day=reminderDate(s.at),item=buckets.get(day)||{minutes:0,sessions:0};item.minutes+=s.minutes;item.sessions++;buckets.set(day,item)}
 const days=Array.from({length:7},(_,i)=>{const day=reminderDate(now-(6-i)*86400000),events=buckets.get(day)||{minutes:0,sessions:0};return {day,minutes:Math.round(events.minutes),sessions:events.sessions}});
 const day=days[6];return {remaining,running:raw.running===true&&remaining>0,minutes:day.minutes,sessions:day.sessions,days};
}
export function formatTimer(ms){const sec=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
export function searchText(value){return String(value||'').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().trim()}
export function makeId(){return globalThis.crypto?.randomUUID?.()||'bos-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9)}
export function buildPrompt(kind,context,language='vi'){
 const en=language==='en';
 const templates={lesson:en?'Draft a clear lesson plan with objectives, activities, timing and formative assessment.':'Soạn kế hoạch bài dạy gồm mục tiêu, hoạt động, thời lượng và đánh giá thường xuyên.',report:en?'Draft a concise professional report. Separate evidence, observations, and proposed follow-up. Do not invent statistics.':'Soạn dự thảo báo cáo chuyên môn ngắn gọn. Tách minh chứng, nhận xét và đề xuất; không tự tạo số liệu.',analysis:en?'Analyze the anonymous aggregate data provided. State missing information, avoid identifying students, and propose practical interventions.':'Phân tích dữ liệu tổng hợp đã ẩn danh; nêu dữ liệu còn thiếu, không suy đoán danh tính học sinh và đề xuất can thiệp thực tế.',priorities:en?'Organize the work into three priority groups, identify dependencies and suggest a realistic daily plan.':'Sắp xếp công việc theo ba mức ưu tiên, xác định phụ thuộc và đề xuất kế hoạch trong ngày.'};
 return (templates[kind]||templates.lesson)+'\n'+(en?'Context (provided by teacher; no personally identifiable data):':'Bối cảnh (giáo viên cung cấp; không dùng dữ liệu định danh):')+'\n'+String(context||'').slice(0,4000);
}

// Inline variables are constrained to named presets, never arbitrary CSS input.
export function appearanceStyle(state,theme){
 if(theme==='hue')return {};
 const dark=theme==='liquid-night',colors=state.accent==='aurora'?(dark?['#a8e3e6','#334b5ac9','#c8e9ed']:['#488c97','#f1fcffb0','#466674']):state.accent==='rose'?(dark?['#f5bcd9','#5a3859be','#f3cde2']:['#b56c95','#fff1f8b0','#79536d']):null;
 const style=colors?{'--liquid-accent':colors[0],'--liquid-panel':colors[1],'--liquid-soft':colors[2]}:{};
 if(state.wallpaper==='clear')style.background=dark?'#2b213b':'#e8e2f6';
 if(state.wallpaper==='mist')style.background=dark?'radial-gradient(ellipse at 75% 20%,#655280 0,transparent 55%),linear-gradient(145deg,#2b213d,#493859)':'radial-gradient(ellipse at 75% 20%,#fff8 0,transparent 45%),linear-gradient(145deg,#d8c9ec,#f7f1ff 50%,#cddfea)';
 return style;
}
