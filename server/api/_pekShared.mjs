import {SCHEMA,SOURCE,validateSnapshot} from '../../src/features/timetable/model.mjs';

export const isPublisher=role=>role==='admin'||role==='department_head';
const fail=(message,status=502)=>Object.assign(new Error(message),{status});
const TABLE='pek_timetable_snapshots';
const META='id,week_id,week_label,exported_at,teams_complete:payload->teamsComplete';

// Same precedence as requireApprovedUser: latest active database role,
// otherwise the approved profile's role. Never trust client/JWT metadata.
export function publisherIds(profiles,assignments,normalizeRole){
  const assigned=new Map();
  for(const row of assignments)if(row.active===true&&!assigned.has(row.user_id))assigned.set(row.user_id,normalizeRole(row.role));
  return profiles.filter(p=>p.approved===true&&p.must_change_password!==true&&isPublisher(assigned.get(p.id)||normalizeRole(p.role))).map(p=>p.id);
}
async function paged(build){
  const result=[];
  for(let start=0;;start+=500){
    const {data,error}=await build().range(start,start+499);
    if(error||!Array.isArray(data))throw fail('Không tải được danh sách phân quyền thời khóa biểu.');
    result.push(...data);if(data.length<500)return result;
  }
}
export async function authorizedPublishers(client,normalizeRole){
  const profiles=await paged(()=>client.from('profiles').select('id,role,approved,must_change_password').eq('approved',true).order('id'));
  const assignments=[];
  for(let i=0;i<profiles.length;i+=100){
    const ids=profiles.slice(i,i+100).map(p=>p.id);
    assignments.push(...await paged(()=>client.from('system_roles').select('user_id,role,active,assigned_at').in('user_id',ids).eq('active',true).order('assigned_at',{ascending:false}).order('user_id')));
  }
  return publisherIds(profiles,assignments,normalizeRole);
}
export function validateShared(snapshot){
  const value=validateSnapshot(snapshot);
  if(!value.scope.includes('teacher')||!value.scope.includes('class'))throw fail('Bản lịch chung phải có đủ giáo viên và lớp.',400);
  return value;
}
const completeFilter={schema:SCHEMA,source:SOURCE,complete:true,scope:['teacher','class']};
export async function sharedList(client,ids){
  if(!ids.length)return [];
  const {data,error}=await client.from(TABLE).select(META).in('owner_id',ids).contains('payload',completeFilter).order('exported_at',{ascending:false}).order('id').limit(120);
  if(error)throw fail('Không tải được lịch chung.');
  return data||[];
}
function driveLog(event){console.info('[pek-drive]',event);}
function bounded(promise,ms=10000){
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Drive timeout')),ms);})]).finally(()=>clearTimeout(timer));
}
async function driveWrite(drive,id,payload){if(!drive)return;try{await bounded(drive.put(id,payload));driveLog('verified-write');}catch{driveLog('write-fallback');}}
const matches=(payload,meta)=>payload&&payload.week.id===meta.week_id&&payload.week.name===meta.week_label&&Date.parse(payload.exportedAt)===Date.parse(meta.exported_at);
export async function sharedRead(client,ids,id,drive=null,runtime=null){
  if(typeof id!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw fail('Mã bản lịch không hợp lệ.',400);
  if(!ids.length)throw fail('Không tìm thấy bản lịch chung.',404);
  let meta=null;
  if(drive||runtime){
    // Each request, including a cache hit or coalesced waiter, must pass
    // the current publisher ownership and completeness check in Supabase.
    const result=await client.from(TABLE).select('id,week_id,week_label,exported_at').eq('id',id).in('owner_id',ids).contains('payload',completeFilter).maybeSingle();
    if(result.error)throw fail('Không đọc được lịch chung.');
    if(!result.data)throw fail('Không tìm thấy bản lịch chung.',404);
    meta=result.data;
  }
  const load=async()=>{
    let driveAvailable=drive;
    if(runtime&&meta){
      try{const cached=await bounded(runtime.get(id,meta),2000);if(matches(cached,meta))return {id,payload:validateShared(cached)};}catch{/* fail open to authorized Drive / DB */}
    }
    if(drive){
      try{
        const cached=await bounded(drive.get(id));
        if(matches(cached,meta)){
          const payload=validateShared(cached);driveLog('hit');
          if(runtime)await bounded(runtime.put(id,meta,payload),2000).catch(()=>{});
          return {id,payload};
        }
        driveLog('miss');
      }catch{driveAvailable=null;driveLog('read-fallback');}
    }
    const {data,error}=await client.from(TABLE).select('id,payload').eq('id',id).in('owner_id',ids).contains('payload',completeFilter).maybeSingle();
    if(error)throw fail('Không đọc được lịch chung.');
    if(!data)throw fail('Không tìm thấy bản lịch chung.',404);
    const payload=validateShared(data.payload);
    await driveWrite(driveAvailable,data.id,payload);
    if(runtime&&meta&&matches(payload,meta))await bounded(runtime.put(id,meta,payload),2000).catch(()=>{});
    return {id:data.id,payload};
  };
  return runtime&&meta?runtime.coalesce(id,meta,load):load();
}
export async function publishShared(context,snapshot,drive=null,runtime=null){
  if(!isPublisher(context.role))throw fail('Chỉ Admin hoặc tổ trưởng được đồng bộ lịch chung.',403);
  let value;try{value=validateShared(snapshot);}catch(error){throw fail(error.message,400);}
  // Store complete published data atomically in the existing private snapshot
  // table; its own-row RLS also applies to this authenticated insert.
  const {data,error}=await context.client.from(TABLE).insert({owner_id:context.user.id,week_id:value.week.id,week_label:value.week.name,exported_at:value.exportedAt,payload:value}).select('id').single();
  if(error||!data)throw fail('Không lưu được lịch chung.');
  await driveWrite(drive,data.id,value);
  if(runtime)await bounded(runtime.put(data.id,{week_id:value.week.id,week_label:value.week.name,exported_at:value.exportedAt},value),2000).catch(()=>{});
  return {id:data.id};
}


