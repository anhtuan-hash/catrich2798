// Calendar layout is derived exclusively from the selected, validated snapshot.
export const PEK_DAYS = [2,3,4,5,6,7];
export const PEK_PERIODS = [1,2,3,4,5];
const classColors={'11.3':2,'11.4':0,'12.3':3,'12.6':1};
export function classColor(name){
  if(Object.hasOwn(classColors,name))return classColors[name];
  let hash=0;for(const char of String(name||''))hash=(Math.imul(hash,31)+char.codePointAt(0))>>>0;
  return hash%8;
}
export function schoolWeek(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get=type=>Number(parts.find(p=>p.type===type)?.value);
  const date=new Date(Date.UTC(get('year'),get('month')-1,get('day')));
  const weekday=date.getUTCDay()+1;
  const monday=new Date(date);monday.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));
  const dates=PEK_DAYS.map((day,index)=>{
    const d=new Date(monday);d.setUTCDate(monday.getUTCDate()+index);
    return {day,iso:d.toISOString().slice(0,10),date:d.getUTCDate(),month:d.getUTCMonth()+1};
  });
  return {weekday,dates};
}
export function calendarStats(slots){
  return {periods:slots.length,days:new Set(slots.map(s=>s.day)).size,classes:new Set(slots.map(s=>s.className)).size,teachers:new Set(slots.map(s=>s.teacherId)).size};
}
export function groupSlots(slots){
  const grouped=new Map();
  for(const slot of slots){
    const key=slot.shift+'-'+slot.period+'-'+slot.day;
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(slot);
  }
  return grouped;
}
