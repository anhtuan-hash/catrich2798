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
