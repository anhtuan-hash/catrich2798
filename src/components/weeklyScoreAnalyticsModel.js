export const W=Array.from({length:21},(_,i)=>i+1);
export const validScore=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=10?Number(v):null;
const n=v=>Number(v)||0;
export const studentKey=r=>JSON.stringify([r.class_name,r.sid]);
export function requestedTerms(term,week){
 if(term!=='all')return [{term,week}];
 return week?[{term:week>21?'2':'1',week:week>21?week-21:week}]:[{term:'1',week:0},{term:'2',week:0}];
}
function aggregate(rows){
 const aggregateKey=k=>rows.reduce((sum,r)=>sum+n(r?.[k]),0);
 const score_n=aggregateKey('score_n'),score_sum=aggregateKey('score_sum'),duration_n=aggregateKey('duration_n'),duration_sum=aggregateKey('duration_sum');
 return {assigned:aggregateKey('assigned'),completed:aggregateKey('completed'),score_n,score_sum,score:score_n?score_sum/score_n:null,duration_n,duration_sum,duration:duration_n?duration_sum/duration_n:null};
}
export function combineTerms(results){
 const parts=results.map(r=>({term:r.term,official:r.official||{}}));
 const studentMap=new Map();
 for(const {term,official} of parts)for(const r of official.students||[]){
  const k=studentKey(r);if(!studentMap.has(k))studentMap.set(k,{base:r,parts:{}});
  studentMap.get(k).parts[term]=r;
 }
 const students=[...studentMap.values()].map(({base,parts:p})=>({...base,...aggregate(Object.values(p)),score1:validScore(p['1']?.score),score2:validScore(p['2']?.score),weekScores:{'1':p['1']?.week_scores||{},'2':p['2']?.week_scores||{}}})).sort((a,b)=>String(a.class_name).localeCompare(String(b.class_name),'vi',{numeric:true})||String(a.name).localeCompare(String(b.name),'vi')||String(a.sid).localeCompare(String(b.sid)));
 const summaryRows=parts.map(p=>p.official.summary||{});
 const summary={...aggregate(summaryRows),students:students.length,participants:students.filter(r=>r.completed>0).length,scored:students.filter(r=>r.score!==null).length,missing:students.filter(r=>r.assigned>r.completed).length,lessons:summaryRows.reduce((s,r)=>s+n(r.lessons),0)};
 const daily=Array.from({length:5},(_,i)=>({day_index:i+1,...aggregate(parts.flatMap(p=>(p.official.daily||[]).filter(d=>Number(d.day_index)===i+1)))}));
 const weekly=parts.flatMap(p=>(p.official.weekly||[]).map(w=>({...w,term:p.term,week:Number(w.week)})));
 const choices=[...new Set(parts.flatMap(p=>p.official.class_options||[]))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
 return {summary,students,daily,weekly,choices,parts};
}
export function comparison(analytics,group,grade,cls){
 const list=analytics.parts.flatMap(p=>(p.official[group]||[]).map(r=>({...r,term:p.term})));
 const labels=[...new Set(list.map(r=>r.label))].filter(l=>group==='classes'?(!cls||l===cls)&&(!grade||l.split('.')[0]===grade):(!grade||l===grade));
 return labels.sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})).map(label=>({label,score1:validScore(list.find(r=>r.label===label&&r.term==='1')?.score),score2:validScore(list.find(r=>r.label===label&&r.term==='2')?.score)}));
}
export function distribution(students){
 const bands=[{label:'< 5',lo:0,hi:5},{label:'5 – < 6,5',lo:5,hi:6.5},{label:'6,5 – < 8',lo:6.5,hi:8},{label:'8 – 10',lo:8,hi:10}];
 return bands.map((b,i)=>({...b,value:students.filter(r=>{const x=validScore(r.score);return x!==null&&x>=b.lo&&(i===3?x<=b.hi:x<b.hi)}).length}));
}
export function termMetrics(analytics,term){
 const part=analytics.parts.find(p=>p.term===term)?.official;
 if(!part)return [null,null,null];
 const scores=(part.students||[]).map(r=>validScore(r.score)).filter(x=>x!==null).sort((a,b)=>a-b);
 const mid=Math.floor(scores.length/2);
 const median=!scores.length?null:scores.length%2?scores[mid]:(scores[mid-1]+scores[mid])/2;
 return [validScore(part.summary?.score),median,scores.length?scores.at(-1):null];
}

// Phân tích điểm số theo tuần

export function recentWeeks(analytics, term = 'all', limit = 8) {
  return (analytics?.weekly || [])
    .filter(r =>
      (term === 'all' || r.term === term) &&
      validScore(r.score) !== null
    )
    .map(r => ({
      ...r,
      score: validScore(r.score),
      absoluteWeek: Number(r.week) +
        (r.term === '2' ? 21 : 0),
      label: 'T' + (
        Number(r.week) + (r.term === '2' ? 21 : 0)
      )
    }))
    .sort((a, b) => a.absoluteWeek - b.absoluteWeek)
    .slice(-limit);
}

export function weeklyChanges(weeks) {
  return weeks.map((w, i) => ({
    ...w,
    previous: i > 0 ? weeks[i - 1].score : null,
    delta: i > 0
      ? w.score - weeks[i - 1].score
      : null
  }));
}

export function studentWeeklyScore(student, week) {
  return validScore(
    student?.weekScores?.[week.term]?.[week.week]
  );
}

export function studentProgress(student, weeks) {
  if (weeks.length < 2) return null;

  const first = studentWeeklyScore(student, weeks[0]);
  const last = studentWeeklyScore(
    student, weeks[weeks.length - 1]
  );

  if (first === null || last === null) return null;

  return {
    first,
    last,
    delta: last - first
  };
}

export function weeklyBoxStats(students, week) {
  const scores = students
    .map(s => studentWeeklyScore(s, week))
    .filter(v => v !== null)
    .sort((a, b) => a - b);

  if (!scores.length) return null;

  const quantile = p => {
    const index = (scores.length - 1) * p;
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    return scores[lower] +
      (scores[upper] - scores[lower]) *
      (index - lower);
  };

  return {
    ...week,
    count: scores.length,
    min: scores[0],
    q1: quantile(0.25),
    median: quantile(0.5),
    q3: quantile(0.75),
    max: scores[scores.length - 1]
  };
}
