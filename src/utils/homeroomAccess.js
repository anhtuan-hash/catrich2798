// Server-verified, metadata-only admission. Local state is never authorization.
import { SCHOOL_ROSTER_CLASS, schoolYearInVietnam } from './verifiedSchoolDirectory.js';
export const HOMEROOM_ACCESS_RPC='bes_my_homeroom_access_v2';
export const HOMEROOM_ACCESS_EVENT='bes-homeroom-access-invalidated';
const TTL=35000, TIMEOUT=5500;
const memory=new Map(), generations=new Map(), inflight=new Map();
const key=user=>String(user?.id||'').trim().toLowerCase();
const txt=x=>typeof x==='string'&&x.length>0&&x.length<=250&&!/[\u0000-\u001f\u007f]/.test(x);
const types=new Set(['subject','homeroom']);
const scopeKey=(name,type)=>name+'|'+type;
const reject=()=>{throw new Error('INVALID_HOMEROOM_ACCESS');};
export function isInstitutionalHomeroom(w){
 return Boolean(w&&(String(w.id||w.workspace_id||'').startsWith('school-')
 || SCHOOL_ROSTER_CLASS.test(String(w.classProfile?.className||w.class_name||w.className||''))
 || w.schoolAssignment?.source==='school-class-registry'||w.institutional===true));
}
export function normalizeHomeroomAccess(raw,user,now=new Date()){
 const actor=key(user),year=schoolYearInVietnam(now);
 if(!actor||user?.approved===false||raw?.version!==1||String(raw.actor_id).toLowerCase()!==actor||raw.school_year!==year
 || !Array.isArray(raw.reserved_ids)||!Array.isArray(raw.workspaces)||!Array.isArray(raw.scopes))reject();
 const reserved=new Set(raw.reserved_ids);
 if(reserved.size!==raw.reserved_ids.length||raw.reserved_ids.some(x=>!txt(x)))reject();
 const scopes=new Set();
 for(const s of raw.scopes){
  if(!SCHOOL_ROSTER_CLASS.test(s?.class_name||'')||!types.has(s?.class_type))reject();
  const k=scopeKey(s.class_name,s.class_type);if(scopes.has(k))reject();scopes.add(k);
 }
 const workspaces=new Map();
 for(const w of raw.workspaces){
  if(!txt(w?.workspace_id)||!reserved.has(w.workspace_id)||workspaces.has(w.workspace_id)||typeof w.institutional!=='boolean'
  || typeof w.class_name!=='string'||typeof w.school_year!=='string'||!txt(w.status))reject();
  if(w.institutional&&(!types.has(w.class_type)||w.school_year!==year||w.status!=='active'||!scopes.has(scopeKey(w.class_name,w.class_type))))reject();
  if(!w.institutional&&isInstitutionalHomeroom(w))reject();
  workspaces.set(w.workspace_id,{id:w.workspace_id,className:w.class_name,schoolYear:w.school_year,classType:w.class_type,
    status:w.status,institutional:w.institutional});
 }
 return {actor,year,workspaces,reserved,scopes,expires:Date.now()+TTL};
}
export function invalidateHomeroomAccess(user){
 const actor=key(user);
 if(actor){generations.set(actor,(generations.get(actor)||0)+1);memory.delete(actor);inflight.delete(actor);}
 else {for(const k of new Set([...memory.keys(),...inflight.keys(),...generations.keys()]))generations.set(k,(generations.get(k)||0)+1);memory.clear();inflight.clear();}
}
export function currentHomeroomAccess(user,now=Date.now()){
 const value=memory.get(key(user));
 return value&&value.expires>now&&value.year===schoolYearInVietnam(new Date(now))?value:null;
}
export async function fetchHomeroomAccess(client,user){
 const actor=key(user);
 if(!actor||user?.approved===false||!client?.rpc)throw new Error('HOMEROOM_ACCESS_UNAVAILABLE');
 if(inflight.has(actor))return inflight.get(actor);
 const generation=generations.get(actor)||0;
 let timer;
 const task=(async()=>{
  try{
   const response=await Promise.race([Promise.resolve(client.rpc(HOMEROOM_ACCESS_RPC)),
      new Promise((_,rejectTimeout)=>{timer=setTimeout(()=>rejectTimeout(new Error('HOMEROOM_ACCESS_TIMEOUT')),TIMEOUT);})]);
   if(response?.error)throw new Error(response.error.code==='PGRST202'||response.error.code==='42883'?'HOMEROOM_ACCESS_NOT_DEPLOYED':'HOMEROOM_ACCESS_UNAVAILABLE');
   const value=normalizeHomeroomAccess(response?.data,user);
   if((generations.get(actor)||0)!==generation)throw new Error('HOMEROOM_ACCESS_STALE');
   memory.set(actor,value);return value;
  }catch(error){if((generations.get(actor)||0)===generation)memory.delete(actor);throw error;}
  finally{clearTimeout(timer);}
 })();
 inflight.set(actor,task);
 try{return await task;}finally{if(inflight.get(actor)===task)inflight.delete(actor);}
}
export function localWorkspaceAllowed(access,w){
 if(!access||!w?.id)return false;
 const row=access.workspaces.get(w.id);
 if(!row)return !access.reserved.has(w.id)&&!isInstitutionalHomeroom(w);
 if(!row.institutional)return !isInstitutionalHomeroom(w);
 return w.classProfile?.className===row.className&&w.classProfile?.schoolYear===row.schoolYear
   &&w.classProfile?.classType===row.classType&&w.status==='active';
}
export function workspaceReadAllowed(access,id,local){
 if(!access)return false;
 if(access.workspaces.has(id))return true; // request exact cloud row; stale local data still rejected separately
 return Boolean(local&&local.id===id&&localWorkspaceAllowed(access,local));
}
export function workspaceWriteAllowed(access,w){
 if(!access||!w?.id)return false;
 const row=access.workspaces.get(w.id),institutional=isInstitutionalHomeroom(w);
 if(!institutional)return !access.reserved.has(w.id)||Boolean(row&&!row.institutional);
 const p=w.classProfile||{};
 if(w.status!=='active'||p.schoolYear!==access.year||!SCHOOL_ROSTER_CLASS.test(p.className||'')
 || !access.scopes.has(scopeKey(p.className,p.classType))||w.settings?.privacyMode==='device-only')return false;
 if(row)return row.institutional&&row.className===p.className&&row.schoolYear===p.schoolYear
    &&(row.classType===p.classType||(row.classType==='subject'&&p.classType==='homeroom'));
 if(access.reserved.has(w.id)||w.schoolAssignment?.source!=='school-class-registry')return false;
 const base='school-'+(p.className+'-'+p.schoolYear).replace(/[^a-z0-9]+/g,'-');
 return w.id===base||Array.from({length:100},(_,i)=>base+'-reassigned-'+(i+1)).includes(w.id);
}
export function allowedCatalogMetadata(access,items){
 if(!access)return [];
 return (items||[]).filter(item=>access.workspaces.has(item.id)||(!access.reserved.has(item.id)&&!isInstitutionalHomeroom(item)))
 .map(item=>({...item,...(access.workspaces.get(item.id)||{})}));
}
export function reservedCatalogEntries(access,items){
 const known=new Set((items||[]).map(x=>x.id));
 return [...(access?.reserved||[])].filter(x=>!known.has(x)).map(id=>({id,status:'archived',reserved:true}));
}
