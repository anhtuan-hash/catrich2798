
export const DAYS=[2,3,4,5,6,7];
const SUBJECTS={'tiếng anh':['Anh','teal'],'toán':['Toán','green'],'ngữ văn':['Văn','violet'],'vật lí':['Lý','pink'],'vật lý':['Lý','pink'],'gdtc':['GDTC','blue'],'sơ kết hk1':['Sơ kết','sand']};
const CLASS_COLORS={'12.3':'pink','12.6':'green','11.4':'blue','11.3':'violet'};
const PALETTE=['pink','blue','green','violet','sand','teal'];
export function tone(value){return CLASS_COLORS[value]||SUBJECTS[value.toLocaleLowerCase('vi')]?.[1]||PALETTE[Array.from(value).reduce((h,c)=>(h*31+c.codePointAt(0))>>>0,0)%PALETTE.length];}
export function shortSubject(value){return SUBJECTS[value.toLocaleLowerCase('vi')]?.[0]||value;}
export function teacherLabel(raw,classes){
 const tokens=raw.split(' - '), match=[];
 while(tokens.length>1&&classes.has(tokens[0]))match.push(tokens.shift());
 return match.length?{primary:match.join(' · '),secondary:tokens.join(' - ')}:{primary:raw,secondary:''};
}
export function mergePeriods(records){
 const groups=[];
 for(const r of [...records].sort((a,b)=>a.period-b.period)){
  const last=groups.at(-1);
  if(last&&last.end+1===r.period&&last.raw===r.raw&&last.secondary===r.secondary){last.end=r.period;}
  else groups.push({...r,start:r.period,end:r.period});
 }
 return groups;
}
export function periodLabel(g){return g.start===g.end?String(g.start):g.start+'–'+g.end;}
export function countPeriods(groups){return groups.reduce((n,g)=>n+g.end-g.start+1,0);}
export function teamGroups(team,day,session){
 return (team?.columns||[]).map((name,index)=>({name,index,groups:mergePeriods((team.rows||[]).filter(r=>r.day===day&&r.session===session&&r.cells[index]&&r.cells[index]!=='-').map(r=>({period:r.period,raw:r.cells[index],primary:r.cells[index],secondary:'',color:tone(r.cells[index].split(' - ')[0])})))}));
}
export function freePeriods(groups,session){
 const max=Math.max(session==='S'?4:3,...groups.map(g=>g.end));
 const occupied=new Set(groups.flatMap(g=>Array.from({length:g.end-g.start+1},(_,i)=>g.start+i)));
 return Array.from({length:max},(_,i)=>i+1).filter(p=>!occupied.has(p));
}
