import {localDay} from './insights.js';
export function taskState(task){return task.completed?'done':task.status==='doing'?'doing':'todo';}
export function taskPriority(task){return ['high','normal','low'].includes(task.priority)?task.priority:'normal';}
export function orderTasks(tasks,{project='',priority='all',query='',todayOnly=false,now=Date.now()}={}){
 const today=localDay(now),q=String(query).trim().toLowerCase();
 const rank={high:0,normal:1,low:2};
 return tasks.filter(t=>(!project||t.projectId===project)&&(priority==='all'||taskPriority(t)===priority)&&(!q||String(t.title||'').toLowerCase().includes(q))&&(!todayOnly||(!t.completed&&t.due&&t.due<=today))).slice().sort((a,b)=>rank[taskPriority(a)]-rank[taskPriority(b)]||String(a.due||'9999').localeCompare(String(b.due||'9999'))||String(a.title||'').localeCompare(String(b.title||'')));
}
