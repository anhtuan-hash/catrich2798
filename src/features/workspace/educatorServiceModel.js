export function mergeDeadlineRows(tasks,items,today,end,dayOf){
 const map=new Map();
 for(const t of tasks||[]){if(!t.id||t.completed||!t.due||t.due<today||t.due>end)continue;map.set('personal:'+t.id,{key:'personal:'+t.id,id:t.id,title:t.title,day:t.due,source:'personal'});}
 for(const x of items||[]){if(!x.id||!x.due_at)continue;const day=dayOf(x.due_at);if(!day||day<today||day>end||['submitted','completed','approved','archived','cancelled','draft'].includes(x.status))continue;if(map.has('assigned:'+x.id))continue;map.set('assigned:'+x.id,{key:'assigned:'+x.id,id:x.id,title:x.title,day,source:'assigned'});}
 return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day)||String(a.title).localeCompare(String(b.title)));
}
export function serviceReport({tasks=[],docs=[],projects=[],events=[],today,days=7,dayOf}){
 const start=dayOf(Date.parse(today+'T00:00:00+07:00')-(days-1)*86400000);
 const period=events.filter(e=>e.action!=='active.sample'&&dayOf(e.createdAt)>=start&&dayOf(e.createdAt)<=today);
 return {start,today,activity:period.length,total:tasks.length,done:tasks.filter(t=>t.completed).length,overdue:tasks.filter(t=>!t.completed&&t.due&&t.due<today).length,documents:docs.length,projects:projects.length};
}
export function reportText(r,en=false){
 return (en?['PERSONAL ACTIVITY REPORT — DRAFT','Period: '+r.start+' — '+r.today,'Recorded activities in period: '+r.activity,'Current tasks: '+r.total,'Completed tasks: '+r.done,'Overdue tasks: '+r.overdue,'Current documents: '+r.documents,'Current projects: '+r.projects,'Scope: current device and profile. Verify before submitting.']:['BÁO CÁO HOẠT ĐỘNG CÁ NHÂN — BẢN NHÁP','Kỳ báo cáo: '+r.start+' — '+r.today,'Hoạt động ghi nhận trong kỳ: '+r.activity,'Nhiệm vụ hiện có: '+r.total,'Nhiệm vụ đã hoàn thành: '+r.done,'Nhiệm vụ quá hạn: '+r.overdue,'Tài liệu hiện có: '+r.documents,'Dự án hiện có: '+r.projects,'Phạm vi: thiết bị và hồ sơ hiện tại. Kiểm tra trước khi nộp.']).join('\n');
}
