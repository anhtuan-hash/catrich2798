import crypto from 'node:crypto';
import {requireApprovedUser,sendJson} from '../server/api/_security.js';
import {getCatalog,getBatch} from '../server/api/_pekSource.mjs';

const limits=new Map(),TTL=15*60*1000;
function limit(user,action){
  const now=Date.now(),key=user+':'+action,cap=action==='catalog'?4:120;
  for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
  const entry=limits.get(key)||{count:0,until:now+600000};
  if(++entry.count>cap)throw Object.assign(new Error('Đã đạt giới hạn đồng bộ. Vui lòng thử lại sau.'),{status:429});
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
  try{
    const context=await requireApprovedUser(req,{roles:['admin','department_head','teacher']});
    // Authenticate and scope before any source request. No data or token is
    // forwarded to the upstream source; the adapter only uses school IDs.
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||!['catalog','batch'].includes(body.action))return sendJson(res,400,{error:'Thao tác không hợp lệ.'});
    limit(context.user.id,body.action);
    if(body.action==='catalog'){
      secret(); // fail before accessing PEK if signing is not configured
      const catalog=await getCatalog();
      return sendJson(res,200,{week:catalog.week,entities:catalog.entities,token:sign(context.user.id,catalog),batchSize:2});
    }
    const catalog=verify(context.user.id,body.token);
    if(!Number.isInteger(body.offset)||body.offset<0||body.offset%2!==0||body.offset>=catalog.entities.length)return sendJson(res,400,{error:'Vị trí đồng bộ không hợp lệ.'});
    const records=await getBatch(catalog,body.offset);
    return sendJson(res,200,{records,offset:body.offset});
  }catch(error){
    // Do not leak upstream responses, credentials, roster contents or other
    // internal details into the API response or logs.
    const status=Number(error?.status||502);
    const message=status===502?'Không đọc được dữ liệu PEK. Bản thời khóa biểu đã lưu vẫn được giữ nguyên.':error.message;
    return sendJson(res,status,{error:message});
  }
}
