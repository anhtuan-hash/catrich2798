import {createClient} from 'npm:@supabase/supabase-js@2.89.0';
const BRIAN='https://xpkbgqdlfonsinriggmj.supabase.co', BRIAN_KEY="sb_publishable_GvHjEN-A96vMWo3ZLR71Mg_BJT1SS79";
const OBSERVE='https://iobggylkrwnjjziusgyn.supabase.co';
const ORIGIN='https://esl-brian.vercel.app';
const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'authorization,apikey,content-type,accept,prefer,range,range-unit,x-client-info,x-upsert,cache-control,accept-profile,content-profile,x-supabase-api-version','Access-Control-Allow-Methods':'GET,HEAD,POST,PATCH,PUT,DELETE,OPTIONS','Access-Control-Expose-Headers':'content-range,content-type,location','Vary':'Origin','Cache-Control':'no-store'};
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const roles=new Map([['admin','admin'],['administrator','admin'],['department_head','leader'],['department-head','leader'],['ttcm','leader'],['leader','leader'],['department_leader','leader'],['teacher','teacher'],['editor','teacher']]);
const fail=(status,message)=>Object.assign(Error(message),{status});
const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const authorization=async (token)=>{
 const brian=createClient(BRIAN,BRIAN_KEY,{...opts,global:{headers:{Authorization:'Bearer '+token}}});
 const {data,error}=await brian.auth.getUser(token);
 if(error||!uuid(data?.user?.id))throw fail(401,'Phiên Brian không hợp lệ hoặc đã hết hạn.');
 const id=data.user.id;
 const [p,a,d]=await Promise.all([
  brian.from('profiles').select('id,full_name,role,approved,must_change_password').eq('id',id).maybeSingle(),
  brian.from('system_roles').select('role').eq('user_id',id).eq('active',true).order('assigned_at',{ascending:false}).limit(1).maybeSingle(),
  brian.from('department_members').select('department_id,role').eq('user_id',id).eq('active',true).limit(2)
 ]);
 if(p.error||a.error||d.error)throw fail(503,'Không thể xác minh phân quyền Brian.');
 const profile=p.data,role=roles.get(String(a.data?.role||profile?.role||'').trim().toLowerCase());
 if(!profile||profile.approved!==true||profile.must_change_password===true||!role)throw fail(403,'Chỉ tài khoản nhân sự Brian đã được duyệt mới được sử dụng Observe.');
 const dept=d.data?.length===1&&uuid(d.data[0].department_id)?d.data[0]:null;
 // Department membership is canonical; no unchecked cross-department promotion.
 const memberRole=dept&&role!=='teacher'&&['leader','admin'].includes(roles.get(String(dept.role).toLowerCase()))?'leader':'teacher';
 return {id,name:String(profile.full_name||'Giáo viên Brian').trim().slice(0,120)||'Giáo viên Brian',role,department:dept?.department_id||null,memberRole};
};
const tables=new Set(['observe_prod_snapshots','observe_prod_members','observe_prod_registrations','observe_prod_attendance','observe_prod_shared_reports','observe_prod_report_comments','observe_prod_study_spaces']);
function allowedPath(path,method){
 if(!['GET','HEAD','POST','PATCH','PUT','DELETE'].includes(method))return false;
 if(path.startsWith('/rest/v1/'))return tables.has(path.slice(9))&&(!path.endsWith('_members')||['GET','HEAD'].includes(method));
 if(!path.startsWith('/storage/v1/object/'))return false;
 const parts=path.slice('/storage/v1/object/'.length).split('/');
 if(parts.some(p=>!p||p==='.'||p==='..'||p.includes('\\')||p.includes('%')))return false;
 return parts[0]==='observe-prod-evidence'||((parts[0]==='list'||parts[0]==='authenticated')&&parts[1]==='observe-prod-evidence');
}
const cache=new Map(),pending=new Map();
function ensureOK(result,msg){if(result.error)throw fail(503,msg);return result.data;}
async function internalSession(admin,publicClient,id){
 const marker='brian-observe-bridge-v1',email=id+'@observe-preview.invalid';
 const current=cache.get(id);
 if(current&&current.expires>Date.now()+30000)return current.token;
 if(pending.has(id))return pending.get(id);
 const task=(async()=>{
  let lookup=await admin.auth.admin.getUserById(id);
  if(lookup.error){
   if(lookup.error.status!==404)throw fail(503,'Không thể kiểm tra danh tính nội bộ.');
   const created=await admin.auth.admin.createUser({id,email,email_confirm:true,password:crypto.randomUUID()+crypto.randomUUID(),app_metadata:{observe_identity:marker}});
   lookup=created.error?await admin.auth.admin.getUserById(id):created;
  }
  const u=ensureOK(lookup,'Không thể khởi tạo danh tính nội bộ.')?.user;
  if(u?.id!==id||u.email!==email||u.app_metadata?.observe_identity!==marker)throw fail(409,'Danh tính thử nghiệm đã tồn tại nhưng không khớp. Liên hệ quản trị viên.');
  const link=ensureOK(await admin.auth.admin.generateLink({type:'magiclink',email}),'Không thể tạo phiên nội bộ.');
  if(link.user?.id!==id||!link.properties?.hashed_token)throw fail(503,'Phiên nội bộ không hợp lệ.');
  const result=ensureOK(await publicClient.auth.verifyOtp({token_hash:link.properties.hashed_token,type:'magiclink'}),'Không thể xác minh phiên nội bộ.');
  if(result.user?.id!==id||!result.session?.access_token||!result.session.expires_at)throw fail(503,'Phiên nội bộ không hợp lệ.');
  if(cache.size>=100)cache.delete(cache.keys().next().value);
  cache.set(id,{token:result.session.access_token,expires:result.session.expires_at*1000});
  return result.session.access_token;
 })().finally(()=>pending.delete(id));
 pending.set(id,task);return task;
}
async function syncMember(admin,identity){
 const existing=ensureOK(await admin.from('observe_prod_members').select('user_id,department,display_name,member_role,active').eq('user_id',identity.id).maybeSingle(),'Không thể kiểm tra thành viên Observe.');
 if(!identity.department){
  if(existing?.active)ensureOK(await admin.from('observe_prod_members').update({active:false}).eq('user_id',identity.id),'Không thể cập nhật phân quyền.');
  return false;
 }
 if(existing&&existing.department!==identity.department){
  if(existing.active)ensureOK(await admin.from('observe_prod_members').update({active:false}).eq('user_id',identity.id),'Không thể cập nhật phân quyền.');
  throw fail(409,'Tổ chuyên môn đã thay đổi. Quản trị viên cần kiểm tra lịch cũ.');
 }
 if(!existing||existing.display_name!==identity.name||existing.member_role!==identity.memberRole||!existing.active)
  ensureOK(await admin.from('observe_prod_members').upsert({user_id:identity.id,department:identity.department,display_name:identity.name,member_role:identity.memberRole,active:true},{onConflict:'user_id'}),'Không thể cập nhật thành viên Observe.');
 return true;
}
Deno.serve(async req=>{
 if(req.headers.get('origin')!==ORIGIN)return new Response('Not found',{status:404});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 try{
  const url=new URL(req.url),path=url.searchParams.get('path')||'',isSession=path==='session';
  if(!(isSession&&req.method==='POST')&&!allowedPath(path,req.method))throw fail(404,'Chức năng không khả dụng.');
  const token=(req.headers.get('authorization')||'').match(/^Bearer ([^\s]+)$/i)?.[1];
  if(!token||token.length>10000)throw fail(401,'Vui lòng đăng nhập Brian.');
  const identity=await authorization(token);
  if(identity.id!=='35085699-8cc0-4e2e-a24a-2d65c8fc2413'||identity.memberRole!=='leader'||!identity.department)throw fail(403,'Brian Observe hiện chỉ mở cho tài khoản tổ trưởng được cấp phép.');
  const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),publicKey=Deno.env.get('SUPABASE_ANON_KEY');
  if(Deno.env.get('SUPABASE_URL')!==OBSERVE||!service||!publicKey)throw fail(503,'Project Observe chưa được cấu hình.');
  const admin=createClient(OBSERVE,service,opts),publicClient=createClient(OBSERVE,publicKey,opts);
  const internal=await internalSession(admin,publicClient,identity.id);
  const member=await syncMember(admin,identity);
  if(isSession)return json(200,{id:identity.id,name:identity.name,role:member?identity.memberRole:'personal',member});
  const target=new URL(OBSERVE+path);
  for(const [k,v] of url.searchParams)if(k!=='path')target.searchParams.append(k,v);
  const headers=new Headers({apikey:publicKey,Authorization:'Bearer '+internal});
  for(const k of ['content-type','accept','prefer','range','range-unit','x-upsert','cache-control']){const v=req.headers.get(k);if(v)headers.set(k,v);}
  let body;
  if(!['GET','HEAD'].includes(req.method)){
   body=await req.arrayBuffer(); if(body.byteLength>9*1024*1024)throw fail(413,'Tệp hoặc dữ liệu quá lớn.');
   if(path==='/rest/v1/observe_prod_shared_reports'&&req.method==='POST'){
    let row;try{row=JSON.parse(new TextDecoder().decode(body));}catch{throw fail(400,'Phiếu không hợp lệ.');}
    if(!member||!uuid(row?.recipient_id)||row.owner_id!==identity.id||row.recipient_id===identity.id)throw fail(403,'Chỉ được chia sẻ cho thành viên cùng tổ.');
    const recipient=ensureOK(await admin.from('observe_prod_members').select('user_id').eq('user_id',row.recipient_id).eq('department',identity.department).eq('active',true).maybeSingle(),'Không thể xác minh người nhận.');
    if(!recipient)throw fail(403,'Người nhận chưa được kích hoạt trong cùng tổ.');
   }
  }
  const result=await fetch(target,{method:req.method,headers,body,redirect:'error'});
  const responseHeaders=new Headers(cors);
  for(const k of ['content-type','content-range','content-disposition']){const v=result.headers.get(k);if(v)responseHeaders.set(k,v);}
  return new Response(result.body,{status:result.status,headers:responseHeaders});
 }catch(e){return json(e.status||503,{message:e.status?e.message:'Không thể kết nối Observe. Vui lòng thử lại.'});}
});

