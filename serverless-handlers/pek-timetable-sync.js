import { createClient } from '@supabase/supabase-js';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { createSchoolSource, collectSnapshot, schoolToday, snapshotHash } from './pek-timetable/source.mjs';
import { isDepartmentLeaderRole, normalizeSystemRole } from '../src/utils/roles.js';
import { weekBounds,weekStartForISO } from '../src/features/pek-timetable/calendar-model.mjs';
import { timetableHealth } from '../src/features/pek-timetable/sync-status.mjs';

const TABLE='brian_pek_timetable_snapshots', STATE='brian_pek_timetable_sync_state';
const env=k=>String(process.env[k]||'').trim();
const err=(message,status)=>Object.assign(new Error(message),{status});
const json=(res,status,data)=>{res.setHeader('Cache-Control','private, no-store');return res.status(status).json(data);};
const dbClient=()=>{
  const url=env('SUPABASE_URL')||env('VITE_SUPABASE_URL');
  const key=env('SUPABASE_SERVICE_ROLE_KEY');
  if(!url||!key)throw err('Timetable database not configured.',503);
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
};
const tokenFrom=req=>String(req.headers?.authorization||'').replace(/^Bearer\s+/i,'').trim();
function cronAuthorized(req){
  const expected=env('CRON_SECRET'), actual=tokenFrom(req);
  return !!expected&&Buffer.byteLength(expected)===Buffer.byteLength(actual)&&timingSafeEqual(Buffer.from(expected),Buffer.from(actual));
}
async function checked(query){const r=await query;if(r.error)throw err('Timetable storage is unavailable; run its migration.',503);return r.data;}
async function authenticate(req,db){
  const token=tokenFrom(req);if(!token)throw err('Authentication required.',401);
  const {data,error}=await db.auth.getUser(token);if(error||!data?.user)throw err('Authentication required.',401);
  const id=data.user.id;
  const profile=await checked(db.from('profiles').select('id,full_name,role,approved').eq('id',id).maybeSingle());
  if(!profile?.approved)throw err('Approved staff only.',403);
  const assigned=await db.from('system_roles').select('role').eq('user_id',id).eq('active',true).order('assigned_at',{ascending:false}).limit(1).maybeSingle();
  const role=normalizeSystemRole(assigned.data?.role||profile.role,'guest');
  if(!['admin','department_head','teacher'].includes(role))throw err('Approved staff only.',403);
  return {...profile,role};
}
export async function readTimetable(db,today=schoolToday(),week=null){
  const bounds=week===null?null:weekBounds(week);
  if(week!==null&&!bounds)throw err('Invalid timetable week; use a Monday in YYYY-MM-DD format.',400);
  const active=await checked(db.from(TABLE).select('source_version,source_name,effective_date,payload,observed_at').lte('effective_date',today).order('effective_date',{ascending:false}).order('observed_at',{ascending:false}).limit(1).maybeSingle());
  const upcoming=await checked(db.from(TABLE).select('source_version,source_name,effective_date').gt('effective_date',today).order('effective_date',{ascending:true}).order('observed_at',{ascending:false}).limit(1).maybeSingle());
  const status=await checked(db.from(STATE).select('last_success_at,last_error_at').eq('id',1).maybeSingle());
  if(!bounds)return {active,upcoming,status}; // preserve existing clients
  const current=active&&{source_version:active.source_version,source_name:active.source_name,effective_date:active.effective_date};
  let selected=null;
  if(week===weekStartForISO(today)){
    // Prefer the active timetable; an old unverified version must not masquerade as a new week.
    if(active&&(active.effective_date>=bounds.start||!timetableHealth(status).unverified))selected=active;
  }else{
    selected=await checked(db.from(TABLE).select('source_version,source_name,effective_date,payload,observed_at').gte('effective_date',bounds.start).lte('effective_date',bounds.end).order('effective_date',{ascending:false}).order('observed_at',{ascending:false}).limit(1).maybeSingle());
  }
  return {active:selected,current,upcoming,status,week};
}
export async function syncTimetable(db,{force=false,sourceFactory=createSchoolSource,now=new Date()}={}){
  if(env('PEK_TIMETABLE_SYNC_ENABLED')!=='true')throw err('Source sync is disabled pending school authorization.',503);
  const lease=randomUUID();
  if(!await checked(db.rpc('brian_pek_timetable_acquire',{p_token:lease})))throw err('A sync is already running.',409);
  let success=false;
  try{
    const source=await sourceFactory();
    const versions=await source.versions(), today=schoolToday(now);
    const active=versions.find(x=>x.effectiveDate<=today);
    // Capture the active version and nearest upcoming version; never activate early.
    const next=versions.filter(x=>x.effectiveDate>today).sort((a,b)=>a.effectiveDate.localeCompare(b.effectiveDate)||Number(b.id)-Number(a.id))[0];
    const targets=[active,next].filter(Boolean);
    const changed=[];
    for(const version of targets){
      const prior=await checked(db.from(TABLE).select('revision_hash,observed_at,source_name,effective_date').eq('source_version',version.id).order('observed_at',{ascending:false}).limit(1).maybeSingle());
      if(!force&&prior&&prior.source_name===version.name&&prior.effective_date===version.effectiveDate&&now-Date.parse(prior.observed_at)<24*3600_000)continue;
      const payload=await collectSnapshot(source,version);
      // Stable ordering ensures the hash describes the data, not response row order.
      payload.teachers.sort((a,b)=>Number(a.id)-Number(b.id));
      payload.classes.sort((a,b)=>Number(a.id)-Number(b.id));
      payload.slots.sort((a,b)=>Number(a.teacherId)-Number(b.teacherId)||a.day-b.day||a.shift.localeCompare(b.shift)||a.period-b.period);
      const hash=snapshotHash(payload);
      await checked(db.from(TABLE).upsert({source_version:version.id,revision_hash:hash,effective_date:version.effectiveDate,source_name:version.name,payload,observed_at:now.toISOString()},{onConflict:'source_version,revision_hash'}));
      if(prior?.revision_hash!==hash)changed.push(version.id);
    }
    success=true;
    return {changed,checkedAt:now.toISOString()};
  }finally{
    const patch={lease_token:null,lease_until:null,[success?'last_success_at':'last_error_at']:new Date().toISOString()};
    await db.from(STATE).update(patch).eq('id',1).eq('lease_token',lease);
  }
}
export default async function handler(req,res){
  try{
    const action=String(req.query?.action||'read');
    if(!['read','sync','cron'].includes(action))return json(res,404,{error:'Unknown timetable action.'});
    if((action==='sync'&&req.method!=='POST')||(action!=='sync'&&req.method!=='GET'))return json(res,405,{error:'Method not allowed.'});
    if(action==='cron'){
      if(!cronAuthorized(req))return json(res,401,{error:'Unauthorized.'});
    }
    const db=dbClient();
    if(action!=='cron'){
      const profile=await authenticate(req,db);
      if(action==='sync'&&!isDepartmentLeaderRole(profile.role))return json(res,403,{error:'Admin/TTCM only.'});
    }
    if(action==='read')return json(res,200,await readTimetable(db,schoolToday(),req.query?.week===undefined?null:req.query.week));
    return json(res,200,await syncTimetable(db,{force:action==='sync'}));
  } catch(e){
    console.error('[PEK timetable]',e.status||500,e.message);
    if(e.sourceStatus===403)return json(res,502,{code:'PEK_SOURCE_ACCESS_DENIED',error:'School source access denied (HTTP 403); the last valid timetable was retained.'});
    return json(res,e.status||502,{...(e.status?{}:{code:'PEK_SOURCE_UNAVAILABLE'}),error:e.status?e.message:'School source sync failed; the last valid timetable was retained.'});
  }
}
