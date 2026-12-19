import { AUTH_EVENT, getCurrentUser } from './utils/auth.js';
import { getCurrentHomeroomWorkspaceId,setCurrentHomeroomWorkspaceId } from './utils/homeroomClassWorkspaceStore.js';
import { isSupabaseConfigured,supabase } from './utils/supabase.js';
import { fetchHomeroomAccess,invalidateHomeroomAccess,HOMEROOM_ACCESS_EVENT } from './utils/homeroomAccess.js';

let installed=false,previousHomeroomRoute=false,sequence=0,running=null;
const route=()=>/homeroom|chu-nhiem|gvcn/i.test(window.location.hash||'');
const account=user=>String(user?.id||'').trim().toLowerCase();
const clear=()=>{delete window.__besAssignedHomeroomWorkspaceId;};
function apply(user,preferred){
 if(!preferred?.id||!route())return {ok:true,changed:false,skipped:'no-verified-homeroom'};
 const changed=getCurrentHomeroomWorkspaceId(user)!==preferred.id;
 window.__besAssignedHomeroomWorkspaceId=preferred.id;
 setCurrentHomeroomWorkspaceId(user,preferred.id);
 window.dispatchEvent(new CustomEvent('bes-preferred-homeroom-selected',{detail:{
  workspaceId:preferred.id,className:preferred.className,source:'server-assignment'}}));
 window.dispatchEvent(new CustomEvent('bes-homeroom-command',{detail:{
  type:'homeroom.navigate',workspaceId:preferred.id,tab:'overview',preserveTab:true,source:'server-assignment'}}));
 return {ok:true,changed,workspaceId:preferred.id,className:preferred.className,source:'server-assignment'};
}
export async function preparePreferredHomeroomEntry(){
 if(!route())return {ok:true,changed:false,skipped:'outside-homeroom'};
 if(running)return running;
 const token=++sequence;
 const task=(async()=>{
  clear();
  const user=await getCurrentUser(),actor=account(user);
  if(!actor||user.approved===false||!isSupabaseConfigured||!supabase)return {ok:false,changed:false,skipped:'unverified'};
  try{
   const access=await fetchHomeroomAccess(supabase,user);
   const latest=await getCurrentUser();
   if(token!==sequence||account(latest)!==actor||!route())return {ok:false,changed:false,skipped:'stale'};
   // A preferred pointer is navigation only. No local/cache fallback and no
   // choice among duplicate active GVCN workspaces.
   const homerooms=[...access.workspaces.values()].filter(w=>w.institutional&&w.classType==='homeroom'&&w.status==='active');
   if(homerooms.length!==1)return {ok:true,changed:false,skipped:'no-unique-verified-homeroom'};
   return apply(user,homerooms[0]);
  }catch(error){
   if(token===sequence)clear();
   return {ok:false,changed:false,skipped:error.message};
  }
 })();
 running=task;
 try{return await task;}finally{if(running===task)running=null;}
}
function refresh(){void preparePreferredHomeroomEntry().catch(()=>{});}
function revoke(){
 sequence+=1;running=null;clear();invalidateHomeroomAccess();
 window.dispatchEvent(new CustomEvent(HOMEROOM_ACCESS_EVENT));
 if(route())refresh();
}
export function installPreferredHomeroomEntry(){
 if(installed||typeof window==='undefined')return;
 installed=true;previousHomeroomRoute=route();
 window.addEventListener(AUTH_EVENT,revoke);
 window.addEventListener('hashchange',()=>{
  const current=route(),entering=current&&!previousHomeroomRoute;previousHomeroomRoute=current;
  if(entering)refresh();
 });
 window.addEventListener('bes-school-class-registry-updated',revoke);
 window.addEventListener('bes-school-class-assignment-synced',event=>{
  if(event?.detail?.changed){sequence+=1;running=null;clear();if(route())refresh();}
  else if(!event?.detail?.homeroomWorkspaceId)clear();
 });
}
installPreferredHomeroomEntry();
