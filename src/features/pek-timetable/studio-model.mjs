export const norm = value => String(value??'').normalize('NFC').trim().toLocaleLowerCase('vi').replace(/\s+/g,' ');
export const classKey = value => norm(value).replace(/^lớp\s+/,'');
export const sameClass = (a,b)=>Boolean(classKey(a)&&classKey(a)===classKey(b));
export const sameSubject = (a,b)=>Boolean(norm(a)&&norm(a)===norm(b));
export const asArray = v => Array.isArray(v)?v:[];
// Account display names may be stored surname-first or given-name-first.
// Only exact or uniquely equivalent cyclic rotations; retain every syllable
// and diacritic. This is a display match, never an authorization grant.
export function matchTimetableTeacher(name,teachers){
 const key=norm(name);if(!key)return null;
 const candidates=asArray(teachers).filter(t=>norm(t.name)===key);
 if(candidates.length)return candidates.length===1?candidates[0]:null;
 const words=key.split(' ');if(words.length<2)return null;
 const rotations=new Set(words.map((_,i)=>[...words.slice(i),...words.slice(0,i)].join(' ')));
 const rotated=asArray(teachers).filter(t=>rotations.has(norm(t.name)));
 return rotated.length===1?rotated[0]:null;
}
export function localDate(value=new Date()){
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
}
export function shiftDate(iso,days){
 const d=new Date(iso+'T00:00:00Z');if(!Number.isFinite(d.getTime()))return '';
 d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}
export function schoolYear(iso){
 const [y,m]=String(iso).split('-').map(Number);if(!y||!m)return '';
 const start=m>=8?y:y-1;return start+'-'+(start+1);
}
export function normalizedYear(v){return String(v||'').match(/\d{4}/g)?.slice(0,2).join('-')||'';}
export function weekDates(effective){
 const d=new Date(effective+'T00:00:00Z');if(!Number.isFinite(d.getTime()))return [];
 const monday=shiftDate(effective,-((d.getUTCDay()+6)%7));
 return Array.from({length:6},(_,i)=>({day:i+2,date:shiftDate(monday,i)}));
}
// Start on an actual class even when an optional calendar filter is blank.
export function initialStudioClass(mode,selected,teacherId,slots){
 const rows=asArray(slots),first=rows[0]?.className||'';
 if(mode==='class'&&rows.some(s=>sameClass(s.className,selected)))return rows.find(s=>sameClass(s.className,selected)).className;
 if(mode==='subject'&&selected)return rows.find(s=>s.teacherId===teacherId&&sameSubject(s.subject,selected))?.className||rows.find(s=>sameSubject(s.subject,selected))?.className||first;
 if(mode==='teacher'&&selected)return rows.find(s=>s.teacherId===selected)?.className||rows.find(s=>s.teacherId===teacherId)?.className||first;
 return rows.find(s=>s.teacherId===teacherId)?.className||first;
}
export function gradebookMatches(workspaces,className,subject,year,term){
 return asArray(workspaces).flatMap(w=>{
  if(!sameClass(w.classProfile?.className,className)||normalizedYear(w.classProfile?.schoolYear)!==year||w.status==='archived')return [];
  const subjects=w.learningGradebook?.subjects||{};
  return Object.entries(subjects).filter(([key,s])=>sameSubject(s?.name||key,subject)&&s?.semesters?.[term]).map(([key,s])=>({workspace:w,subject:s.name||key,semester:s.semesters[term]}));
 });
}
export function attendanceSummary(workspace,from,to){
 if(!workspace)return null;
 const all=Object.entries(workspace.attendance||{}).filter(([key])=>/^\d{4}-\d{2}-\d{2}/.test(key)&&key.slice(0,10)>=from&&key.slice(0,10)<=to);
 let records=0,absences=0,present=0;
 for(const [,raw] of all){for(const row of Object.values(raw||{})){if(!row||typeof row!=='object'||!row.status)continue;records++;if(row.status==='present')present++;if(['absent','excused','unexcused','absent_one_period','absent_two_periods'].includes(row.status))absences++;}}
 return records?{records,absences,present,sessions:all.length}:null;
}
export function curriculumProgress(records){
 const rows=asArray(records),plans=rows.filter(r=>r.kind==='plan'&&r.status==='planned');
 return plans.map(plan=>{
  const lessons=rows.filter(r=>r.kind==='lesson'&&r.status==='confirmed'&&r.plan_id===plan.id);
  return {...plan,completed:lessons.length,remaining:Math.max(0,plan.target_periods-lessons.length),percent:Math.min(100,Math.round(lessons.length/plan.target_periods*100))};
 });
}
export function coverageForWeek(slots,records,effective){
 const dates=weekDates(effective);const byDay=new Map(dates.map(w=>[w.day,w.date]));const periodRows=asArray(records).filter(r=>r.kind==='lesson');
 const matched=asArray(slots).map(slot=>({slot,date:byDay.get(slot.day),records:periodRows.filter(r=>r.period_date===byDay.get(slot.day)&&r.shift===slot.shift&&r.period===slot.period&&sameClass(r.class_name,slot.className)&&sameSubject(r.subject,slot.subject))}));
 return {slots:matched,confirmed:matched.filter(x=>x.records.some(r=>r.status==='confirmed')).length,cancelled:matched.filter(x=>!x.records.some(r=>r.status==='confirmed')&&x.records.some(r=>r.status==='cancelled')).length};
}
export function auditAssignments(assignments,slots,teachers){
 const rows=asArray(assignments).map(a=>{
  const identity=matchTimetableTeacher(a.display_name,teachers);
  const matches=identity?asArray(slots).filter(s=>s.teacherId===identity.id&&sameClass(s.className,a.class_name)&&sameSubject(s.subject,a.subject)):[];
  return {...a,periods:identity?matches.length:null,teacherId:identity?.id||null,state:!identity?'unmapped':matches.length?'matched':'missing'};
 });
 const extras=[];
 for(const a of rows.filter(x=>x.teacherId)){
  for(const s of asArray(slots).filter(s=>s.teacherId===a.teacherId)){
   if(!rows.some(r=>r.teacherId===a.teacherId&&sameClass(r.class_name,s.className)&&sameSubject(r.subject,s.subject))&&!extras.some(r=>r.teacherId===s.teacherId&&sameClass(r.className,s.className)&&sameSubject(r.subject,s.subject))) extras.push({...s,display_name:a.display_name});
  }
 }
 return {rows,extras};
}
export function csvText(rows){return rows.map(row=>row.map(value=>{
 const s=String(value??'');const safe=/^[\s]*[=+@-]/.test(s)?"'"+s:s;
 return '"'+safe.replace(/"/g,'""')+'"';
 }).join(',')).join('\r\n');}
