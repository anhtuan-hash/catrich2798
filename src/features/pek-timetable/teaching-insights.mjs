// All counts represent planned periods, not attendance or completed teaching.
export const slotKey = s => JSON.stringify([s.day,s.shift,s.period,s.teacherId,s.className,s.subject]);
export const periodIndex = s => (s.shift==='C'?5:0)+s.period;
export const orderSlots = slots => [...slots].sort((a,b)=>a.day-b.day||periodIndex(a)-periodIndex(b)||a.className.localeCompare(b.className,'vi')||a.teacherId.localeCompare(b.teacherId));
export function groupedPeriods(slots,key){
  const map=new Map();
  for(const slot of slots){const id=key(slot);if(!map.has(id))map.set(id,[]);map.get(id).push(slot);}
  return [...map].map(([id,rows])=>({id,periods:rows.length,classes:new Set(rows.map(s=>s.className)).size,days:new Set(rows.map(s=>s.day)).size,teachers:new Set(rows.map(s=>s.teacherId)).size,slots:rows})).sort((a,b)=>b.periods-a.periods||String(a.id).localeCompare(String(b.id),'vi'));
}
export function classContext(slots,lesson){
  if(!lesson)return null;
  const all=slots.filter(s=>s.className===lesson.className);
  const day=orderSlots(all.filter(s=>s.day===lesson.day));
  const before=day.filter(s=>periodIndex(s)<periodIndex(lesson));
  const after=day.filter(s=>periodIndex(s)>periodIndex(lesson));
  return {day,previous:before.at(-1)||null,next:after[0]||null,week:all,subjects:groupedPeriods(all,s=>s.subject),colleagues:groupedPeriods(all.filter(s=>s.teacherId!==lesson.teacherId),s=>s.teacherId)};
}
export function matchesHomeroom(summary,className){
  const normalize=s=>String(s||'').normalize('NFC').trim().toLocaleLowerCase('vi').replace(/^lớp\s+/,'');
  return Boolean(summary?.className&&className&&normalize(summary.className)===normalize(className));
}
export function subjectMatrix(slots){
  const classes=[...new Set(slots.map(s=>s.className))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
  const rows=groupedPeriods(slots,s=>s.teacherId).map(row=>({...row,counts:Object.fromEntries(groupedPeriods(row.slots,s=>s.className).map(x=>[x.id,x.periods]))}));
  return {classes,rows};
}
