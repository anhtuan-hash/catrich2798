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
