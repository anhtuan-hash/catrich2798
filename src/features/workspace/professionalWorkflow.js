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
export function assignmentPayloads({owner,group,title,description='',due='',priority='normal',itemType='task',makeId,recipientIds}){
 if(!uuid.test(owner)||!uuid.test(group?.id)||!['task','approval','document'].includes(itemType)||!['normal','high','urgent','low'].includes(priority))throw Error('Invalid assignment');
 const groupMembers=[...new Set(group.member_ids||[])];
 if(!groupMembers.length||groupMembers.length>100||groupMembers.some(id=>!uuid.test(id)))throw Error('Invalid group members');
 if(recipientIds!==undefined&&!Array.isArray(recipientIds))throw Error('Invalid recipients');
 const members=recipientIds===undefined?groupMembers:[...new Set(recipientIds)];
 if(!members.length||members.some(id=>!groupMembers.includes(id)))throw Error('Recipients must belong to the selected group');
 const name=String(title).trim(),body=String(description).trim();
 if(!name||name.length>240||body.length>4000)throw Error('Invalid title or description');
 if(due&&(!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(Date.parse(due+'T00:00:00Z'))||new Date(due+'T00:00:00Z').toISOString().slice(0,10)!==due))throw Error('Invalid deadline');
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
   if(professionalOverdue(item,today,dayOf))p.overdue++;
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

export function professionalOverdue(item,today,dayOf){
 return !!(item?.due_at&&['assigned','accepted','in_progress','changes_requested'].includes(item.status)&&dayOf(item.due_at)<today);
}
export function professionalManagedReport(rows,owner,today,dayOf,limited=false){
 const seen=new Set();
 const unique=rows.filter(x=>{if(!x.id||x.owner_id!==owner||seen.has(x.id))return false;seen.add(x.id);return true;});
 const active=unique.filter(x=>!['draft','archived','cancelled'].includes(x.status));
 const done=active.filter(x=>['approved','completed'].includes(x.status)).length;
 const review=active.filter(x=>x.status==='submitted').length;
 return {total:active.length,done,review,open:active.length-done-review,overdue:active.filter(x=>professionalOverdue(x,today,dayOf)).length,percent:active.length?Math.round(done*100/active.length):0,teachers:professionalProgressRows(unique,owner,today,dayOf).length,limited};
}
export function professionalReportText(r,today,en=false){
 return (en?['MANAGED PROFESSIONAL WORK — DRAFT','Snapshot date: '+today,'Teachers represented: '+r.teachers,'Active and completed items: '+r.total,'Completed: '+r.done,'Awaiting review: '+r.review,'In progress: '+r.open,'Overdue (not submitted): '+r.overdue,'Completion: '+r.percent+'%','Coverage: '+(r.limited?'Partial; more records available.':'Loaded records in your management scope.'),'Verify against official records before submitting.']:['BÁO CÁO CÔNG VIỆC CHUYÊN MÔN — BẢN NHÁP','Ngày tổng hợp: '+today,'Giáo viên có nhiệm vụ: '+r.teachers,'Nhiệm vụ đang xử lý và đã hoàn thành: '+r.total,'Hoàn thành: '+r.done,'Chờ duyệt: '+r.review,'Đang xử lý: '+r.open,'Quá hạn chưa nộp: '+r.overdue,'Tỷ lệ hoàn thành: '+r.percent+'%','Phạm vi: '+(r.limited?'Chưa đầy đủ; còn dữ liệu chưa tải.':'Dữ liệu đã tải thuộc phạm vi quản lý của tài khoản.'),'Đối chiếu hồ sơ chính thức trước khi nộp.']).join('\n');
}

// A selected file belongs to a submission, never to a status change or text comment.
export function submissionDraftAllowsAction(action,files){return action==='submitted'||!Array.isArray(files)||files.length===0;}

export const normalizeProfessionalText=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').trim();
export function filterProfessionalProgress(rows,nameFor,{query='',status='all',sort='attention'}={}){
 const terms=normalizeProfessionalText(query).split(/\s+/).filter(Boolean);
 return rows.filter(p=>terms.every(term=>normalizeProfessionalText(nameFor(p.id)).includes(term))&&(status==='all'||(status==='overdue'?p.overdue>0:status==='review'?p.review>0:status==='open'?p.open>0:status==='done'?p.total>0&&p.done===p.total:false))).slice().sort((a,b)=>sort==='name'?nameFor(a.id).localeCompare(nameFor(b.id),'vi'):sort==='completion'?b.percent-a.percent||nameFor(a.id).localeCompare(nameFor(b.id),'vi'):b.overdue-a.overdue||b.review-a.review||a.percent-b.percent||a.id.localeCompare(b.id));
}
export function professionalReviewState(item,comments,count){
 const loaded=Array.isArray(comments)?comments:[];
 const attachments=(Array.isArray(item?.attachments)?item.attachments.length:0)+loaded.reduce((n,c)=>n+(Array.isArray(c.attachments)?c.attachments.length:0),0);
 const complete=Number.isInteger(count)&&count===loaded.length;
 const hasSubmission=loaded.some(c=>c.comment_type==='submission'&&item?.assignee_ids?.includes(c.author_id));
 return {attachments,complete,hasSubmission,canApproveTextOnly:complete&&!attachments&&hasSubmission};
}
