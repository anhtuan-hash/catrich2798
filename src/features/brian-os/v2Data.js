// Reuse the existing authorised dashboard read model. Do not pull data until
// explicitly opened; do not cache source records in localStorage.
import {buildDashboardBrief} from '../../utils/dashboardV3Selectors.js';
import {reminderDate,reminderDue} from './v2State.mjs';
export const filterSnapshot=(snapshot,canOpen,owner)=>{
 if(!snapshot)return null;
 const permitted=(x)=>canOpen(x);
 const h=snapshot.homeroom;
 const aggregate=h&&permitted({route:'homeroom'})?Object.fromEntries(['studentCount','absentToday','reminders','alerts'].filter(k=>Number.isFinite(h[k])&&h[k]>=0).map(k=>[k,h[k]])):null;
 return {generatedAt:snapshot.generatedAt,coverageLimited:!!snapshot.coverageLimited,sourceErrors:snapshot.sourceErrors||[],sources:snapshot.sources||{},homeroom:aggregate,
  timeline:(snapshot.timeline||[]).filter(x=>(x.mine||x.source==='homeroom')&&permitted(x)),
  attention:(snapshot.attention||[]).filter(x=>x.mine&&permitted(x)),approvals:(snapshot.approvals||[]).filter(permitted),
  continueItems:(snapshot.continueItems||[]).filter(permitted),notifications:(snapshot.notifications||[]).filter(x=>String(x.user_id)===String(owner)&&permitted({route:'work-hub'}))};
};
export function todayDetails(snapshot,reminders,now){
 const day=reminderDate(now),brief=snapshot?buildDashboardBrief(snapshot,new Date(now)):null;
 const events=(snapshot?.timeline||[]).filter(x=>{const stamp=Date.parse(x.date);return Number.isFinite(stamp)&&reminderDate(stamp)===day});
 return {brief,events,reminders:reminders.filter(r=>!r.done&&(r.due.slice(0,10)===day||reminderDue(r,now))).sort((a,b)=>a.due.localeCompare(b.due))};
}
export function notificationRows(snapshot,reminders,state,now){
 const remote=(snapshot?.notifications||[]).map(x=>({id:'work:'+x.id,type:'work',title:x.title||'',body:x.body||'',date:x.created_at,entityId:x.item_id,important:/urgent|overdue|reject|approval/i.test(x.notification_type||'')}));
 const local=reminders.filter(r=>reminderDue(r,now)).map(r=>({id:'reminder:'+r.id,type:'reminder',title:r.title,date:r.due+'+07:00',important:r.priority==='high'}));
 const today=reminderDate(now);
 const tasks=(snapshot?.attention||[]).filter(x=>!x.done&&Number.isFinite(Date.parse(x.date))&&reminderDate(Date.parse(x.date))<=today).map(x=>({id:'task:'+x.id+':'+reminderDate(Date.parse(x.date)),type:'task',title:x.title,date:x.date,important:reminderDate(Date.parse(x.date))<today||['high','urgent'].includes(x.priority),target:x}));
 return [...local,...remote,...tasks].map(x=>({...x,read:state.read.includes(x.id)})).sort((a,b)=>Number(b.important)-Number(a.important)||Date.parse(b.date)-Date.parse(a.date));
}
