import { normalizeMockExams, mockExamScoreNumber } from './gradebookMockExams.js';
// Read-only dashboard statistics. Missing marks are excluded; zero is valid.
export function buildOverview(students,semester,roundScore,scoreNumber,semesterAverage){
 const roster=students.filter(s=>s.active!==false),ids=roster.map(s=>s.id);
 const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=10?n:null;
 const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
 const band=n=>n>=8.5?0:n>=7?1:n>=5.5?2:3;
 const buckets=values=>[0,1,2,3].map(i=>values.filter(n=>band(n)===i).length);
 const rows=roster.map(s=>({id:s.id,name:s.fullName||s.name||'',values:[...Array.from({length:4},(_,i)=>valid(roundScore(semester?.regular?.[i],s.id,ids))),valid(scoreNumber(semester?.midterm?.scores?.[s.id])),valid(scoreNumber(semester?.final?.scores?.[s.id]))],average:valid(semesterAverage(semester,s.id,ids))}));
 const values=rows.map(r=>r.average).filter(n=>n!==null);
 const sections=Array.from({length:6},(_,i)=>{const scores=rows.map(r=>r.values[i]).filter(n=>n!==null);return {count:scores.length,mean:mean(scores),bands:buckets(scores)}});
 return {rows,sections,average:mean(values),count:values.length,bands:buckets(values),complete:rows.filter(r=>r.values.every(n=>n!==null)).length};
}

/** Aggregate student-subject enrollments; evaluate each class separately so bonus
 * normalization never crosses class boundaries. Missing scores are not zero. */
export function buildAssignedOverview(items,roundScore,scoreNumber,semesterAverage,progressSections){
 const sum=(list,fn)=>list.reduce((n,x)=>n+fn(x),0);
 const mean=values=>values.length?sum(values,v=>v)/values.length:null;
 const band=n=>n>=8.5?0:n>=7?1:n>=5.5?2:3;
 const buckets=values=>[0,1,2,3].map(i=>values.filter(n=>band(n)===i).length);
 const classes=items.map(item=>{
   const students=item.students||[], semester=item.semester||{regular:[],midterm:{},final:{}};
   const data=buildOverview(students,semester,roundScore,scoreNumber,semesterAverage);
   const raw=progressSections(students,semester);
   const total=sum(raw,x=>x.total),entered=sum(raw,x=>x.entered);
   return {...item,data,raw,total,entered,percent:total?Math.round(entered/total*100):0};
 });
 const rows=classes.flatMap(c=>c.data.rows.map(r=>({...r,id:c.key+'::'+r.id})));
 const values=rows.map(r=>r.average).filter(v=>v!==null);
 const ids=['regular-0','regular-1','regular-2','regular-3','midterm','final'];
 const labels=['TX1','TX2','TX3','TX4','GK','CK'];
 const sections=ids.map((id,i)=>{
   const scores=rows.map(r=>r.values[i]).filter(v=>v!==null);
   const raw=classes.flatMap(c=>c.raw.filter(s=>s.id===id));
   const total=sum(raw,s=>s.total),entered=sum(raw,s=>s.entered);
   return {id,label:labels[i],count:scores.length,mean:mean(scores),bands:buckets(scores),total,entered,percent:total?Math.round(entered/total*100):0};
 });
 const total=sum(sections,s=>s.total),entered=sum(sections,s=>s.entered);
 return {rows,sections,average:mean(values),count:values.length,bands:buckets(values),complete:rows.filter(r=>r.values.every(v=>v!==null)).length,classes,progress:{total,entered,percent:total?Math.round(entered/total*100):0}};
}

/** Baseline-relative points: attempt one is always zero, gaps are never invented. */
export function buildMockTrend(scores=[]){
 const baseline=scores[0]??null;
 const points=baseline===null?[]:scores.flatMap((score,index)=>score===null||score===undefined?[]:[{index,score,offset:Math.round((score-baseline)*100)/100}]);
 const segments=points.slice(1).map((to,i)=>({from:points[i],to,change:Math.round((to.score-points[i].score)*100)/100,gap:to.index-points[i].index>1}));
 return {baseline,points,segments,delta:points.length>=2?points[points.length-1].offset:null};
}

/** Read-only mock exam progression, independent of semester marks.
 * Stored ledger order is authoritative. Missing marks never become zero. */
export function buildMockProgressMap(students=[], exams=[]){
 const attempts=normalizeMockExams(exams);
 const diff=(a,b)=>a===null||b===null?null:Math.round((b-a)*100)/100;
 const rows=students.filter(s=>s.active!==false).map(s=>{
  const scores=attempts.map(a=>mockExamScoreNumber(a.scores?.[s.id]));
  const trend=buildMockTrend(scores);
  return {id:s.id,name:s.fullName||s.name||s.code||'—',scores,
   changes:scores.map((n,i)=>i?diff(scores[i-1],n):null),
   trend,delta:trend.delta};
 });
 const comparable=rows.filter(r=>r.delta!==null);
 return {attempts:attempts.map(({id,label,date})=>({id,label,date})),rows,
  improved:comparable.filter(r=>r.delta>0).length,unchanged:comparable.filter(r=>r.delta===0).length,
  declined:comparable.filter(r=>r.delta<0).length,incomparable:rows.length-comparable.length,
  meanDelta:comparable.length?comparable.reduce((n,r)=>n+r.delta,0)/comparable.length:null};
}

/** Respect manual selection; otherwise prefer actual recorded mock scores over empty ledgers. */
export function selectMockProgressGroup(groups=[], selectedKey=''){
 const selected=groups.find(g=>g.key===selectedKey);
 if(selected)return selected;
 const ranked=groups.map(group=>{
  const map=buildMockProgressMap(group.students,group.mockExams);
  const scored=map.rows.some(row=>row.scores.some(score=>score!==null));
  const comparable=map.rows.length-map.incomparable;
  return {group,priority:comparable>0?3:scored?2:map.attempts.length?1:0};
 });
 return ranked.reduce((best,item)=>!best||item.priority>best.priority?item:best,null)?.group;
}
