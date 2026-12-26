import {validateShared} from './_pekShared.mjs';
import {SCHEMA,SOURCE} from '../../src/features/timetable/model.mjs';

// Explicit one-time migration, not a generic admin private-data read API.
// The record identity stays server-side; never accept an ID from the browser.
const TARGET='883bc3e7-301f-4f5b-8f75-f1ad6d8f378d';
const EXPORTED='2026-12-25T14:36:30.591Z';
const TABLE='pek_timetable_snapshots';
const FILTER={schema:SCHEMA,source:SOURCE,complete:true,scope:['teacher','class']};
const matches=(snapshot,meta)=>snapshot?.week?.id===meta.week_id&&snapshot.week.name===meta.week_label&&Date.parse(snapshot.exportedAt)===Date.parse(meta.exported_at);
const fail=(message,status=502)=>Object.assign(new Error(message),{status});
let done=false,flight=null;
export const privateArchivePending=role=>role==='admin'&&!done&&process.env.VERCEL_ENV==='production';
export async function archivePrivateSnapshot(context,normalizeRole,makeArchive){
  if(context.role!=='admin')throw fail('Không có quyền thực hiện lưu trữ.',403);
  const client=context.adminClient;
  const {data:meta,error}=await client.from(TABLE).select('id,owner_id,week_id,week_label,exported_at').eq('id',TARGET).contains('payload',FILTER).maybeSingle();
  if(error||!meta||Date.parse(meta.exported_at)!==Date.parse(EXPORTED))throw fail('Không xác minh được bản lưu riêng.');
  const [profile,role]=await Promise.all([
    client.from('profiles').select('id,role,approved,must_change_password').eq('id',meta.owner_id).maybeSingle(),
    client.from('system_roles').select('role').eq('user_id',meta.owner_id).eq('active',true).order('assigned_at',{ascending:false}).limit(1).maybeSingle()
  ]);
  if(profile.error||role.error||!profile.data||profile.data.approved!==true||profile.data.must_change_password===true||normalizeRole(role.data?.role||profile.data.role)!=='teacher')throw fail('Quyền sở hữu bản riêng đã thay đổi; không sao chép.',409);
  const drive=await makeArchive(meta.owner_id);
  if(!drive)throw fail('Không kết nối được kho lưu riêng.');
  const existing=await drive.get(TARGET);
  if(existing&&matches(validateShared(existing),meta)){console.info('[pek-drive-private] verified-existing');return {verified:true};}
  const {data:row,error:readError}=await client.from(TABLE).select('id,payload').eq('id',TARGET).eq('owner_id',meta.owner_id).contains('payload',FILTER).maybeSingle();
  if(readError||!row)throw fail('Không đọc được bản lưu riêng.');
  const payload=validateShared(row.payload);
  if(!matches(payload,meta))throw fail('Bản lưu riêng đã thay đổi.');
  await drive.put(TARGET,payload);
  const stored=await drive.get(TARGET);
  if(!stored||JSON.stringify(stored)!==JSON.stringify(payload))throw fail('Không xác minh được bản sao riêng.');
  console.info('[pek-drive-private] verified-write');
  return {verified:true};
}
export async function runPrivateArchive(context,normalizeRole,makeArchive){
  if(context.role!=='admin'||process.env.VERCEL_ENV!=='production')throw fail('Không có quyền thực hiện lưu trữ.',403);
  if(done)return {verified:true};
  if(!flight)flight=archivePrivateSnapshot(context,normalizeRole,makeArchive).then(value=>{done=value.verified===true;return value;}).catch(error=>{console.warn('[pek-drive-private] fallback');throw error;}).finally(()=>{flight=null;});
  return flight;
}
