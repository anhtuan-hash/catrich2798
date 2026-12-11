import {localDay} from './insights.js';
export function taskState(task){return task.completed?'done':task.status==='doing'?'doing':'todo';}
export function taskPriority(task){return ['high','normal','low'].includes(task.priority)?task.priority:'normal';}
export function orderTasks(tasks,{project='',priority='all',query='',todayOnly=false,now=Date.now()}={}){
 const today=localDay(now),q=norm(query).trim();
 const rank={high:0,normal:1,low:2};
 return tasks.filter(t=>(!project||t.projectId===project)&&(priority==='all'||taskPriority(t)===priority)&&(!q||norm([t.title,t.body].join(' ')).includes(q))&&(!todayOnly||(!t.completed&&t.due&&t.due<=today))).slice().sort((a,b)=>rank[taskPriority(a)]-rank[taskPriority(b)]||String(a.due||'9999').localeCompare(String(b.due||'9999'))||String(a.title||'').localeCompare(String(b.title||'')));
}

const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
export function groupTasks(tasks,today=localDay(Date.now())){return {due:tasks.filter(t=>!t.completed&&t.due&&t.due<=today),upcoming:tasks.filter(t=>!t.completed&&t.due&&t.due>today),undated:tasks.filter(t=>!t.completed&&!t.due),done:tasks.filter(t=>t.completed)};}
export function monthDays(month){const [y,m]=String(month).split('-').map(Number);if(!Number.isInteger(y)||y<1900||y>9999||!Number.isInteger(m)||m<1||m>12)return [];return Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));}
