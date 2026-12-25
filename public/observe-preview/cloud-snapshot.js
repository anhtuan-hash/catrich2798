import {cleanQuality,cleanGoal,cleanTemplate} from './quality-workspace.js';
import {normalizeStudies} from './lesson-study.js';
// Only text/structured observation data syncs; local attachments and roles stay on the device.
import {indicators,skillSets} from './rubrics.js';
const criterionCodes=new Set(indicators.map(x=>x.code));
const statuses=new Set(['Draft','Scheduled','Preparing','Observing','Reflecting','Conference','Finalized','Follow-up','Cancelled']);
const arr=x=>Array.isArray(x),obj=x=>x&&typeof x==='object'&&!arr(x);
const text=x=>typeof x==='string'&&x.length<=20000;
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const stringKeys=['id','title','grade','className','date','teacher','observer','skill','mode','status','feedback','reflection','stage'];
export function sanitizeSnapshot(raw){
 if(!obj(raw)||!arr(raw.sessions)||!raw.sessions.length||raw.sessions.length>300||!['studies','growth','custom','audit'].every(k=>arr(raw[k])&&raw[k].length<=500))throw Error('Hồ sơ cloud không hợp lệ.');
 const ids=new Set();
 const sessions=raw.sessions.map(s=>{
  if(!obj(s)||!stringKeys.every(k=>text(s[k]))||!statuses.has(s.status)||!Object.hasOwn(skillSets,s.skill)||ids.has(s.id)||!obj(s.ratings)||!obj(s.skills)||!obj(s.counts)||!obj(s.talk)||!arr(s.events)||s.events.length>3000||!num(s.elapsed)||!['teacher','student','other'].every(k=>num(s.talk[k])))throw Error('Phiên dự giờ không hợp lệ.');
  ids.add(s.id);
  const events=s.events.map(v=>{if(!obj(v)||!['id','stage','code','note'].every(k=>text(v[k]))||!num(v.at)||!(v.interpretation==null||text(v.interpretation)))throw Error('Minh chứng không hợp lệ.');return {id:v.id,at:v.at,stage:v.stage,code:v.code,note:v.note,interpretation:v.interpretation||''};});
  const ratings=Object.fromEntries(Object.entries(s.ratings).filter(([k,v])=>criterionCodes.has(k)&&(s.mode==='Lesson Study'?['KQ','KAD']:[1,2,3,4,'KQ','KAD']).includes(v)));
  return {...Object.fromEntries(stringKeys.map(k=>[k,s[k]])),quality:cleanQuality(s.quality),ratings,skills:Object.fromEntries(Object.entries(s.skills).filter(([k,v])=>/^\d+$/.test(k)&&text(v))),counts:Object.fromEntries(Object.entries(s.counts).filter(([k,v])=>text(k)&&num(v))),talk:{...s.talk},events,elapsed:s.elapsed,startedAt:null,activeTalk:null,talkStarted:null,attachments:[]};
 });
 function list(name,keys){return raw[name].map(x=>{if(!obj(x)||!keys.every(k=>text(x[k])))throw Error('Dữ liệu chuyên môn không hợp lệ.');return Object.fromEntries(keys.map(k=>[k,x[k]]));});}
 list('studies',['id','title','question','owner','note']);
 const studies=normalizeStudies(raw.studies);
 const growth=list('growth',['id','title','date','evidence']).map((x,i)=>({...x,done:raw.growth[i].done===true,...cleanGoal(raw.growth[i])}));
 const custom=list('custom',['id','title','note']).map((x,i)=>({...x,...cleanTemplate(raw.custom[i])}));
 const audit=raw.audit.filter(x=>obj(x)&&['at','role','action','detail'].every(k=>text(x[k]))).map(x=>({at:x.at,role:x.role,action:x.action,detail:x.detail}));
 const result={schemaVersion:1,sessions,active:ids.has(raw.active)?raw.active:sessions[0].id,studies,growth,custom,audit};
 if(new TextEncoder().encode(JSON.stringify(result)).length>1800000)throw Error('Hồ sơ vượt giới hạn đồng bộ 1,8 MB.');
 return result;
}
