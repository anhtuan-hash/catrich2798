import { adminClient, driveFetch, ensureFolder, getConnection, send, uploadFile } from '../server/api/_googleDrive.js';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID=/^[A-Za-z0-9_-]{10,150}$/;
const MAX_BYTES=800*1024;
const ROOT='AUGUSTOPHILE — MINH CHỨNG HỌC TẬP';
const API='https://www.googleapis.com/drive/v3';
const safePart=(v,fallback)=>String(v||fallback).replace(/[\\/\u0000-\u001f]/g,'_').trim().slice(0,100)||fallback;
const partId=(id)=>encodeURIComponent(id);
export function readImage(data,mime){
  if(!['image/webp','image/png'].includes(mime)||typeof data!=='string'||data.length>Math.ceil(MAX_BYTES/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error('Ảnh xác nhận không hợp lệ hoặc quá lớn.');
  const b=Buffer.from(data,'base64');
  const valid=mime==='image/webp'?b.length>=12&&b.subarray(0,4).toString('ascii')==='RIFF'&&b.subarray(8,12).toString('ascii')==='WEBP':b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if(!valid||!b.length||b.length>MAX_BYTES)throw Error('Định dạng ảnh xác nhận không hợp lệ.');
  return b;
}
async function reserve(client,token,practiceId,kind,candidate=null,ready=false){
  const {data,error}=await client.rpc('weekly_daily_drive_proof',{p_token:token,p_practice:practiceId,p_kind:kind,p_candidate:candidate,p_ready:ready});
  if(error||!data?.owner_user_id)throw Error('Phiên hoặc quyền lưu ảnh không hợp lệ.');
  return data;
}
async function privateFile(token,id){
  const r=await driveFetch(API+'/files/'+partId(id)+'/permissions?fields=nextPageToken,permissions(type,role)&pageSize=100',token);
  if(r.nextPageToken||!r.permissions?.length||r.permissions.some(p=>p.type!=='user'||p.role!=='owner'))throw Error('Thư mục hoặc ảnh minh chứng không riêng tư.');
}
async function folderFor(accessToken,info){
  let parent=await ensureFolder(accessToken,ROOT,'root');
  await privateFile(accessToken,parent);
  for(const name of ['Năm học '+safePart(info.school_year,'Không rõ'),'Học kỳ II','Khối '+safePart(info.grade,'Không rõ'),'Lớp '+safePart(info.class_code,'Không rõ'),safePart(info.week_key,'Không rõ tuần'),'Day '+String(info.day_index).padStart(2,'0')]){
    parent=await ensureFolder(accessToken,name,parent);
    await privateFile(accessToken,parent);
  }
  return parent;
}
async function readStored(accessToken,id){
  const response=await fetch(API+'/files/'+partId(id)+'?fields=id,trashed,mimeType,size,appProperties',{headers:{Authorization:'Bearer '+accessToken}});
  if(response.status===404)return null;
  if(!response.ok)throw Error('Không thể kiểm tra ảnh trên Drive.');
  return response.json();
}
export default async function handler(req,res){
  if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
  try{
    let payload=req.body;
    if(typeof payload==='string')payload=JSON.parse(payload);
    if(!payload||typeof payload!=='object'||Array.isArray(payload))return send(res,400,{error:'Dữ liệu ảnh không hợp lệ.'});
    const {practiceId,sessionToken,mimeType,image,kind}=payload;
    if(!['score','viewing','partial','confirmation'].includes(kind))return send(res,400,{error:'Loại minh chứng không hợp lệ.'});
    if(!UUID.test(String(practiceId))||!UUID.test(String(sessionToken)))return send(res,400,{error:'Phiên làm bài không hợp lệ.'});
    const buffer=readImage(image,mimeType);
    const db=adminClient();
    let info=await reserve(db,sessionToken,practiceId,kind);
    const {client,connection,accessToken}=await getConnection();
    if(connection.owner_user_id!==info.owner_user_id)throw Error('Drive đang kết nối không phải tài khoản TTCM đã cấu hình.');
    const [{data:owner,error:ownerError},about]=await Promise.all([
      client.auth.admin.getUserById(info.owner_user_id),
      driveFetch(API+'/about?fields=user(emailAddress)',accessToken)
    ]);
    if(ownerError||!owner?.user?.email||String(about?.user?.emailAddress||'').toLowerCase()!==owner.user.email.toLowerCase())throw Error('Không xác minh được chủ tài khoản Google Drive TTCM.');
    if(!info.file_id){
      const generated=await driveFetch(API+'/files/generateIds?count=1&space=drive&type=files',accessToken);
      if(!ID.test(String(generated.ids?.[0])))throw Error('Google Drive không cấp mã ảnh.');
      info=await reserve(db,sessionToken,practiceId,kind,generated.ids[0]);
    }
    const id=info.file_id;
    if(!ID.test(String(id)))throw Error('Mã ảnh không hợp lệ.');
    let stored=await readStored(accessToken,id);
    if(!stored){
      const parent=await folderFor(accessToken,info);
      const ext=mimeType==='image/webp'?'webp':'png';
      const name=safePart(info.student_name,'Hoc_sinh')+'_'+safePart(info.class_code,'Lop')+'_'+safePart(info.proof_code,'receipt')+'_'+kind+'.'+ext;
      try{
        await uploadFile(accessToken,buffer,{id,name,parents:[parent],appProperties:{augustophileProof:'daily',practiceId:String(practiceId),proofCode:String(info.proof_code||''),kind}},mimeType);
      }catch(e){
        // A concurrent retry can have already created the preallocated Drive ID.
        stored=await readStored(accessToken,id);
        if(!stored)throw e;
      }
      stored=stored||await readStored(accessToken,id);
    }
    if(!stored||stored.trashed||stored.appProperties?.augustophileProof!=='daily'||stored.appProperties?.practiceId!==String(practiceId)||stored.appProperties?.proofCode!==String(info.proof_code||'')||stored.appProperties?.kind!==kind||!['image/webp','image/png'].includes(stored.mimeType)||Number(stored.size)<=0||Number(stored.size)>MAX_BYTES)throw Error('Ảnh trên Drive chưa được xác minh.');
    await privateFile(accessToken,id);
    const confirmed=await reserve(db,sessionToken,practiceId,kind,id,true);
    if(!confirmed.ready)throw Error('Chưa xác nhận lưu ảnh.');
    return send(res,200,{proofPath:practiceId+'/drive/'+id});
  }catch(error){
    // Never expose tokens, images or raw Google errors in logs or responses.
    return send(res,400,{error:'Chưa lưu được ảnh vào Google Drive TTCM. Hãy thử lại; bài làm vẫn được giữ trên thiết bị.'});
  }
}
