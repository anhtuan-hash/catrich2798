import data from './pilotData.js';

export const WEEKS = [0,2,4,6,8];
export const SKILLS = ['Nghe','Nói','Đọc','Viết','Kiến thức ngôn ngữ'];
export const LEVELS = ['Thấp','Theo dõi','Cao','Rất cao'];
export const GROUPS = {'Pho quat':'Phổ quát','Som':'Can thiệp sớm','Tre':'Can thiệp trì hoãn','Som le':'Sớm (không ghép cặp)','Chuyen sau':'Chuyên sâu'};
export const WEIGHTS = [.3,.3,.15,.15,.1];
export const COMPONENT_NAMES = ['Kết quả 3 bài kiểm tra','Năng lực đầu vào','Xu hướng điểm số','Hoàn thành nhiệm vụ','Chuyên cần & tham gia'];
export const STATUS = ['Chưa thực hiện','Đang can thiệp','Đã rà soát','Hoàn thành'];
export const DECISIONS = ['Chưa rà soát','Xác nhận hỗ trợ','Tiếp tục theo dõi','Không xác nhận'];
export const mean = values => values.length ? values.reduce((a,b)=>a+b,0)/values.length : 0;
export const round = (n,d=2) => Number(n.toFixed(d));
export const clamp = n => Math.max(0,Math.min(100,n));
export const mastery = skills => mean(skills)>=60 && Math.min(...skills.slice(0,4))>=50;
export const riskLevel = ari => ari>=50 ? 3 : ari>=35 ? 2 : ari>=25 ? 1 : 0;
export function computeRisk(inputs,skills) {
  const [t1,t2,t3,completion,attendance,participation]=inputs;
  const components=[100-mean([t1,t2,t3]),100-mean(skills),clamp(50-5*(t3-t1)),100-completion,100-round(.6*attendance+.4*participation,1)];
  const ari=round(components.reduce((total,value,i)=>total+value*WEIGHTS[i],0));
  const skillFlag=Math.min(...skills.slice(0,4))<40;
  return {components,ari,level:riskLevel(ari),skillFlag,flag:ari>=35||skillFlag};
}
export const STUDENTS=data.map(([id,cls,inputs,skills,group,planned,attended,ariSource,flagSource])=>{
  const risk=computeRisk(inputs,skills[0]);
  return {id,cls,grade:cls.split('.')[0],inputs,skills,group,planned,attended,...risk,ariSource,flagSource,recomputedAri:risk.ari,ari:ariSource,level:riskLevel(ariSource),flag:ariSource>=35||risk.skillFlag,pre:mean(skills[0]),post:mean(skills[4]),before:mastery(skills[0]),after:mastery(skills[4])};
});
export const CLASSES=[...new Set(STUDENTS.map(s=>s.cls))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
export const percent=(n,total)=>total?100*n/total:0;
export function summarize(rows) {
  const n=rows.length, flagged=rows.filter(s=>s.flag).length, before=rows.filter(s=>s.before).length,after=rows.filter(s=>s.after).length;
  return {n,flagged,before,after,levels:LEVELS.map((_,i)=>rows.filter(s=>s.level===i).length),pre:mean(rows.map(s=>s.pre)),post:mean(rows.map(s=>s.post)),progress:WEEKS.map((_,i)=>({mean:mean(rows.map(s=>mean(s.skills[i]))),mastered:rows.filter(s=>mastery(s.skills[i])).length})),skills:SKILLS.map((_,i)=>({pre:mean(rows.map(s=>s.skills[0][i])),post:mean(rows.map(s=>s.skills[4][i]))}))};
}
export function filterStudents(rows,{grade='',cls='',level='',flag='',search='',sort='risk'}={}) {
  const q=search.trim().toLowerCase();
  const selected=rows.filter(s=>(!grade||s.grade===grade)&&(!cls||s.cls===cls)&&(!level||s.level===Number(level))&&(!flag||(flag==='yes'?s.flag:!s.flag))&&(!q||s.id.toLowerCase().includes(q)||s.cls.includes(q)));
  return [...selected].sort((a,b)=>sort==='id'?a.id.localeCompare(b.id):sort==='gain'?(b.post-b.pre)-(a.post-a.pre):sort==='class'?a.cls.localeCompare(b.cls,'en',{numeric:true})||b.ari-a.ari:b.ari-a.ari||a.id.localeCompare(b.id));
}
export const VALIDATION={n:458,positives:200,ari:{TP:166,FN:34,FP:76,TN:182},score:{TP:150,FN:50,FP:42,TN:216}};
export function recommendedTier(s){return s.level===3?'Chuyên sâu':s.flag?'Có mục tiêu':'Phổ quát';}
export function defaultPlan(s){
  let weakest=s.skills[0].slice(0,4).indexOf(Math.min(...s.skills[0].slice(0,4)));
  return {tier:recommendedTier(s),skill:SKILLS[weakest],objective:'',reviewDate:'',status:STATUS[0],notes:'',sessions:[]};
}
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const str = (v,max) => typeof v === 'string' ? v.slice(0,max) : '';
export const TIERS = ['Phổ quát','Có mục tiêu','Chuyên sâu'];
export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===value;
}
export function canonicalScore(value){return value===''?'':Number(value).toFixed(10).replace(/\.?0+$/,'');}
export function validScore(value){return value==='' || (typeof value==='string' && value.trim()!=='' && Number.isFinite(Number(value)) && Number(value)>=0 && Number(value)<=100);}
export function validateReview(f){return DECISIONS.includes(f.decision)&&typeof f.reason==='string'&&Boolean(f.reason.trim())&&f.reason.length<=1000;}
export function validatePlan(f){return TIERS.includes(f.tier)&&SKILLS.includes(f.skill)&&STATUS.includes(f.status)&&typeof f.objective==='string'&&Boolean(f.objective.trim())&&f.objective.length<=1000&&validDate(f.reviewDate)&&typeof f.notes==='string'&&f.notes.length<=2000;}
export function validateSession(f){return validDate(f.date)&&validScore(f.score)&&typeof f.note==='string'&&Boolean(f.note.trim())&&f.note.length<=1000;}
export function readWorkspace(storage,key) {
  try {
    const value=JSON.parse(storage.getItem(key)||'{}');
    if(!isRecord(value))throw new Error('Invalid storage');
    let invalid=false;const reviews={},plans={};
    for(const field of ['reviews','plans']) if(value[field]!==undefined&&!isRecord(value[field]))invalid=true;
    for(const s of STUDENTS){
      const r=value.reviews?.[s.id], p=value.plans?.[s.id];
      if(r!==undefined){
        if(isRecord(r)&&validateReview(r))reviews[s.id]={decision:r.decision,reason:r.reason,updatedAt:str(r.updatedAt,30)};
        else invalid=true;
      }
      if(p!==undefined){
        if(isRecord(p)&&validatePlan(p)){
          const sessions=Array.isArray(p.sessions)?p.sessions.filter(x=>isRecord(x)&&validateSession(x)).map(x=>({date:x.date,score:canonicalScore(x.score),note:x.note})):[];
          if(!Array.isArray(p.sessions)||p.sessions.length!==sessions.length)invalid=true;
          plans[s.id]={tier:p.tier,skill:p.skill,objective:p.objective,reviewDate:p.reviewDate,status:p.status,notes:p.notes,sessions,updatedAt:str(p.updatedAt,30)};
        }else invalid=true;
      }
    }
    return {reviews,plans,error:invalid?'Một số mục lưu cục bộ không hợp lệ đã được bỏ qua; dữ liệu mô phỏng gốc không thay đổi.':''};
  }catch {return {reviews:{},plans:{},error:'Không đọc được dữ liệu lưu trên trình duyệt.'};}
}
export function csvCell(value){
  let s=String(value??'');
  // Spreadsheet programs may strip spaces before a formula or interpret tab/newline as formula prefixes.
  if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function exportRows(rows,workspace) {
  const columns=['Nguồn','Mã mô phỏng','Lớp','ARI','Mức ARI','Cảnh báo','Tuần 0','Tuần 8','Đạt tuần 0','Đạt tuần 8','Nhóm mô phỏng','Rà soát','Lý do','Tầng can thiệp','Kỹ năng','Mục tiêu','Ngày rà soát','Trạng thái','Hoạt động / điều chỉnh','Số buổi ghi nhận trên Brian'];
  return '\uFEFF'+[columns,...rows.map(s=>{
    const r=workspace.reviews[s.id],p=workspace.plans[s.id];return ['MÔ PHỎNG',s.id,s.cls,s.ari,LEVELS[s.level],s.flag?'Có':'Không',round(s.pre),round(s.post),s.before?'Có':'Không',s.after?'Có':'Không',GROUPS[s.group]||s.group,r?.decision||DECISIONS[0],r?.reason||'',p?.tier||'',p?.skill||'',p?.objective||'',p?.reviewDate||'',p?.status||'',p?.notes||'',p?.sessions?.length||0];
  })].map(row=>row.map(csvCell).join(',')).join('\r\n');
}

export function exportSessions(rows,workspace){
  const columns=['Nguồn','Mã mô phỏng','Lớp','Buổi','Ngày hỗ trợ','Kết quả điểm (0–100)','Hoạt động và phản hồi'];
  return '\uFEFF'+[columns,...rows.flatMap(s=>(workspace.plans[s.id]?.sessions||[]).map((j,index)=>['MÔ PHỎNG',s.id,s.cls,index+1,j.date,j.score,j.note]))].map(row=>row.map(csvCell).join(',')).join('\r\n');
}

// Descriptive simulation outcomes, not a causal effect estimate.
export function analysisSummary(rows){
  const base=summarize(rows);
  const transition=[
    rows.filter(s=>!s.before&&!s.after).length,rows.filter(s=>!s.before&&s.after).length,
    rows.filter(s=>s.before&&!s.after).length,rows.filter(s=>s.before&&s.after).length
  ];
  const groups=Object.entries(GROUPS).map(([key,label])=>{
    const members=rows.filter(s=>s.group===key),m=summarize(members);
    return {label,n:m.n,before:m.before,after:m.after,pre:m.pre,post:m.post,gain:m.post-m.pre,planned:members.reduce((a,s)=>a+s.planned,0),attended:members.reduce((a,s)=>a+s.attended,0)};
  }).filter(g=>g.n);
  return {...base,transition,groups};
}
