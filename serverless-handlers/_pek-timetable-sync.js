import crypto from 'node:crypto';
import {requireApprovedUser,sendJson,normalizeRole} from '../server/api/_security.js';
import {getCatalog,getBatch,getTeamBatch,listPublishedWeeks,PekSourceError,pekErrorCode} from '../server/api/_pekSource.mjs';

import {authorizedPublishers,isPublisher,sharedList,sharedRead,publishShared} from '../server/api/_pekShared.mjs';
import {runtimeTimetableDrive} from '../server/api/_pekDriveCache.mjs';
import {runtimeSnapshotCache} from '../server/api/_pekRuntimeCache.mjs';
const driveCache=()=>runtimeTimetableDrive().catch(()=>null);

const limits=new Map(),TTL=15*60*1000;
function limit(user,action,cost=1){
  const now=Date.now(),key=user+':'+action,cap=action.startsWith('catalog')?4:action==='published-weeks'?6:120;
  for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
  const entry=limits.get(key)||{count:0,until:now+600000};
  if((entry.count+=cost)>cap)throw Object.assign(new Error('Đã đạt giới hạn đồng bộ. Vui lòng thử lại sau.'),{status:429});
  limits.set(key,entry);
}
function secret(){
  const value=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!value)throw Object.assign(new Error('Máy chủ Brian chưa được cấu hình đồng bộ PEK.'),{status:503});
  return value;
}
function mac(body){return crypto.createHmac('sha256',secret()).update('pek-timetable-v1:'+body).digest('base64url');}
function sign(user,catalog){
  const body=Buffer.from(JSON.stringify({user,catalog,expiresAt:Date.now()+TTL})).toString('base64url');
  return body+'.'+mac(body);
}
function verify(user,token){
  const denied=()=>{throw Object.assign(new Error('Phiên đồng bộ đã hết hạn hoặc không hợp lệ.'),{status:403});};
  if(typeof token!=='string'||token.length>200000)denied();
  const parts=token.split('.');if(parts.length!==2||!parts[0]||!parts[1])denied();
  const [body,sig]=parts,expected=Buffer.from(mac(body)),actual=Buffer.from(sig);
  if(expected.length!==actual.length||!crypto.timingSafeEqual(expected,actual))denied();
  const payload=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
  if(payload.user!==user||payload.expiresAt<Date.now())denied();
  return payload.catalog;
}
export default async function handler(req,res){
  if(req.method!=='POST')return sendJson(res,405,{error:'Method not allowed'});
  let stage='auth';const start=Date.now();
  try{
    const context=await requireApprovedUser(req,{roles:['admin','department_head','teacher']});
    stage='request';
    // Authenticate and scope before any source request. No data or token is
    // forwarded to the upstream source; the adapter only uses school IDs.
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||!['catalog','batch','team-batch','published-weeks','shared-list','shared-read','shared-publish'].includes(body.action))return sendJson(res,400,{error:'Thao tác không hợp lệ.'});
    const readOnlyPreview = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_GIT_COMMIT_REF === 'preview/bos3-native';
    if(readOnlyPreview && !['shared-list','shared-read'].includes(body.action))return sendJson(res,403,{error:'Preview chỉ đọc.'});
    if(body.action==='shared-list'||body.action==='shared-read'){
      stage='shared-read';
      secret(); // require the configured service role; do not silently read a private subset
      limit(context.user.id,body.action);
      const ids=await authorizedPublishers(context.adminClient,normalizeRole);
      if(body.action==='shared-list')return sendJson(res,200,{rows:await sharedList(context.adminClient,ids),canPublish:!readOnlyPreview&&isPublisher(context.role)});
      return sendJson(res,200,await sharedRead(context.adminClient,ids,body.id,readOnlyPreview?null:await driveCache(),readOnlyPreview?null:await runtimeSnapshotCache()));
    }
    // The shared copy is published only by Admin/TTCM. Teacher accounts read
    // the same snapshot and never contact the school site.
    if(!isPublisher(context.role))return sendJson(res,403,{error:'Chỉ Admin hoặc tổ trưởng được đồng bộ lịch chung.'});
    if(body.action==='shared-publish'){
      stage='shared-publish';
      return sendJson(res,200,await publishShared(context,body.snapshot,await driveCache(),await runtimeSnapshotCache()));
    }
    if(body.action==='published-weeks'){
      limit(context.user.id,body.action);stage='weeks';return sendJson(res,200,{weeks:await listPublishedWeeks()});
    }
    if(body.action==='catalog'){
      if(body.weekId!=null&&(typeof body.weekId!=='string'||!/^\d{1,9}$/.test(body.weekId)))return sendJson(res,400,{error:'Mã tuần không hợp lệ.'});
      limit(context.user.id,body.action+':'+(body.weekId||'latest'));
      stage='configuration';secret(); // fail before accessing PEK if signing is not configured
      stage='catalog';const catalog=await getCatalog(fetch,body.weekId??null,body.includeTeams===true);
      // Existing open tabs keep their two-table protocol. New clients opt in.
      const batchSize=body.maxBatchSize===4?4:2;
      catalog.batchSize=batchSize;
      return sendJson(res,200,{week:catalog.week,entities:catalog.entities,...(catalog.teams?{teams:catalog.teams}:{}),token:sign(context.user.id,catalog),batchSize});
    }
    const catalog=verify(context.user.id,body.token);
    if(body.action==='team-batch'){
      limit(context.user.id,'team-batch:'+catalog.week.id);
      if(!Array.isArray(catalog.teams)||!Number.isInteger(body.offset)||body.offset<0||body.offset%2!==0||body.offset>=catalog.teams.length)return sendJson(res,400,{error:'Vị trí tổ không hợp lệ.'});
      stage='team-batch';return sendJson(res,200,{offset:body.offset,teams:await getTeamBatch(catalog,body.offset)});
    }
    if(!Number.isInteger(body.offset)||body.offset<0||body.offset%(catalog.batchSize??2)!==0||body.offset>=catalog.entities.length)return sendJson(res,400,{error:'Vị trí đồng bộ không hợp lệ.'});
    // Count four-table batches as two old batches; keep the prior quota.
    limit(context.user.id,body.action+':'+catalog.week.id,Math.ceil(Math.min(catalog.batchSize??2,catalog.entities.length-body.offset)/2));
    stage='batch';const records=await getBatch(catalog,body.offset);
    return sendJson(res,200,{records,offset:body.offset});
  }catch(error){
    // Log sanitized stage/code/timing only. No upstream body, URL, token, user
    // identity or timetable entries are included.
    const isSource=error instanceof PekSourceError;
    const status=isSource?502:Number(error?.status||502);
    const code=isSource?pekErrorCode(error):'BRIAN-'+stage.toUpperCase()+'-'+status;
    console.warn('[pek-sync]',JSON.stringify({stage,code,status,elapsedMs:Date.now()-start}));
    const message=status===502
      ?(stage==='auth'?'Brian không xác thực được phiên đồng bộ.':stage.startsWith('shared-')?'Không truy cập được lịch chung.':'Không đọc được dữ liệu PEK.')+' Bản thời khóa biểu đã lưu vẫn được giữ nguyên. ('+code+')'
      :error.message;
    return sendJson(res,status,{error:message,code});
  }
}



