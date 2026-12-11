import {localDay} from './insights.js';
export function taskState(task){return task.completed?'done':task.status==='doing'?'doing':'todo';}
export function taskPriority(task){return ['high','normal','low'].includes(task.priority)?task.priority:'normal';}
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').trim();
export function taskDeadline(task,now=Date.now()){
 const today=localDay(now);
 if(task.completed)return 'done';
 if(!task.due)return 'none';
 if(task.due<today)return 'overdue';
 if(task.due===today)return 'today';
 return 'future';
}
export function taskProgress(tasks,now=Date.now()){
 const counts={total:tasks.length,todo:0,doing:0,done:0,overdue:0,today:0,none:0};
 for(const task of tasks){counts[taskState(task)]++;const due=taskDeadline(task,now);if(['overdue','today','none'].includes(due))counts[due]++;}
 return {...counts,percent:counts.total?Math.round(counts.done/counts.total*100):0};
}
export function orderTasks(tasks,{project='',priority='all',query='',todayOnly=false,status='all',deadline='all',sort='priority',now=Date.now()}={}){
 const today=localDay(now),terms=normalize(query).split(/\s+/).filter(Boolean);
 const rank={high:0,normal:1,low:2};
 return tasks.filter(t=>(!project||(project==='none'?!t.projectId:t.projectId===project))&&(priority==='all'||taskPriority(t)===priority)&&(status==='all'||taskState(t)===status)&&(deadline==='all'||taskDeadline(t,now)===deadline)&&terms.every(term=>normalize([t.title,t.body].join(' ')).includes(term))&&(!todayOnly||(!t.completed&&t.due&&t.due<=today))).slice().sort((a,b)=>{
  const due=String(a.due||'9999').localeCompare(String(b.due||'9999')),name=String(a.title||'').localeCompare(String(b.title||''),'vi');
  return sort==='title'?name:sort==='deadline'?due||rank[taskPriority(a)]-rank[taskPriority(b)]||name:rank[taskPriority(a)]-rank[taskPriority(b)]||due||name;
 });
}
export function taskReportCsv(tasks,projects=[],en=false,now=Date.now()){
 const labels=en?{todo:'To do',doing:'In progress',done:'Done',high:'High',normal:'Normal',low:'Low',overdue:'Overdue',today:'Today',future:'Upcoming',none:'No deadline'}:{todo:'Chưa làm',doing:'Đang làm',done:'Hoàn thành',high:'Cao',normal:'Bình thường',low:'Thấp',overdue:'Quá hạn',today:'Hôm nay',future:'Sắp tới',none:'Không có hạn'};
 const cell=value=>{let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return '\ufeff'+[en?['Task','Project','Status','Priority','Due','Deadline status','Notes']:['Nhiệm vụ','Dự án','Trạng thái','Ưu tiên','Hạn hoàn thành','Tình trạng hạn','Nội dung'],...tasks.map(t=>[t.title,projects.find(p=>p.id===t.projectId)?.title||'',labels[taskState(t)],labels[taskPriority(t)],t.due||'',labels[taskDeadline(t,now)],t.body||''])].map(row=>row.map(cell).join(',')).join('\r\n');
}
