// UI guard only; server RLS and Work Hub RPC remain authoritative.
export function professionalActions(item,userId,leader=false){
 if(!item||!userId)return [];
 const assigned=Array.isArray(item.assignee_ids)&&item.assignee_ids.includes(userId);
 const manager=leader&&item.owner_id===userId;
 if(manager&&item.status==='submitted')return ['changes_requested','approved'];
 if(!assigned)return [];
 if(item.status==='assigned')return ['accepted','in_progress','submitted'];
 if(['accepted','changes_requested'].includes(item.status))return ['in_progress','submitted'];
 if(item.status==='in_progress')return ['submitted'];
 return [];
}
export function professionalScope(item,userId,leader=false){
 return !!(item&&userId&&((leader&&item.owner_id===userId)||(Array.isArray(item.assignee_ids)&&item.assignee_ids.includes(userId))));
}

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function assignmentPayloads({owner,group,title,description='',due='',priority='normal',itemType='task',makeId}){
 if(!uuid.test(owner)||!uuid.test(group?.id)||!['task','approval','document'].includes(itemType)||!['normal','high','urgent','low'].includes(priority))throw Error('Invalid assignment');
 const members=[...new Set(group.member_ids||[])];
 if(!members.length||members.length>100||members.some(id=>!uuid.test(id)))throw Error('Invalid group members');
 const name=String(title).trim(),body=String(description).trim();
 if(!name||name.length>240||body.length>4000)throw Error('Invalid title or description');
 if(due&&(!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(Date.parse(due+'T23:59:59+07:00'))))throw Error('Invalid deadline');
 return members.map(id=>({id:makeId(),title:name,description:body,item_type:itemType,status:'assigned',priority,visibility:'restricted',owner_id:owner,created_by:owner,assignee_ids:[id],watcher_ids:[],due_at:due?due+'T23:59:59+07:00':null,attachments:[],source_module:'workspace-studio',metadata:{workspace_group_id:group.id,notify_assignee:id!==owner}}));
}

export function professionalProgressRows(rows,owner,today,dayOf){
 const map=new Map(),seen=new Set();
 for(const item of rows){
  if(item.owner_id!==owner||!item.id||seen.has(item.id))continue;
  seen.add(item.id);
  if(['draft','archived','cancelled'].includes(item.status))continue;
  for(const id of new Set(Array.isArray(item.assignee_ids)?item.assignee_ids:[])){
   if(!uuid.test(id))continue;
   const p=map.get(id)||{id,total:0,done:0,review:0,overdue:0,open:0};
   p.total++;
   if(['approved','completed'].includes(item.status))p.done++;
   else if(item.status==='submitted')p.review++;
   else p.open++;
   if(item.due_at&&!['approved','completed','submitted'].includes(item.status)&&dayOf(item.due_at)<today)p.overdue++;
   map.set(id,p);
  }
 }
 return [...map.values()].map(p=>({...p,percent:Math.round(p.done*100/p.total)})).sort((a,b)=>b.overdue-a.overdue||b.review-a.review||a.percent-b.percent||a.id.localeCompare(b.id));
}
export function professionalCsv(rows,en=false){
 const cell=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const header=en?['Teacher','Assigned','Done','Review','Open','Overdue','Completion %']:['Giáo viên','Đã giao','Hoàn thành','Chờ duyệt','Đang xử lý','Quá hạn','Tiến độ (%)'];
 return '\ufeff'+[header,...rows.map(p=>[p.name,p.total,p.done,p.review,p.open,p.overdue,p.percent])].map(r=>r.map(cell).join(',')).join('\r\n');
}

export function submissionAllowed(item,userId){return !!(item&&Array.isArray(item.assignee_ids)&&item.assignee_ids.includes(userId)&&['assigned','accepted','in_progress','changes_requested'].includes(item.status));}
