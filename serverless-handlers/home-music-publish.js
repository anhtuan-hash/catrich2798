import { adminClient, requireUser, send } from '../server/api/_googleDrive.js';
import { normalizeMusic, parseDriveTrack } from '../src/utils/homeMusicConfig.js';
import { randomUUID } from 'node:crypto';

const CONFIG_ID=process.env.MUSIC_EDGE_CONFIG_ID;
const READ_TOKEN=process.env.MUSIC_EDGE_CONFIG_READ_TOKEN;
const TEAM_ID=process.env.MUSIC_VERCEL_TEAM_ID;
const MAX_BYTES=7000;
function validStore(){return /^ecfg_[a-zA-Z0-9]+$/.test(CONFIG_ID||'')&&Boolean(READ_TOKEN);}
export default async function handler(req,res){
  if(req.method==='GET'){
    if(!validStore())return send(res,503,{error:'Music configuration unavailable'});
    try{
      const response=await fetch('https://edge-config.vercel.com/'+CONFIG_ID+'/item/music',{headers:{Authorization:'Bearer '+READ_TOKEN},signal:AbortSignal.timeout(5000)});
      if(!response.ok)throw Error('read failed');
      const item=await response.json();
      if(!item?.config||!Array.isArray(item.config.tracks))throw Error('invalid configuration');
      res.statusCode=200;
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','public, max-age=30, s-maxage=60, stale-while-revalidate=60');
      return res.end(JSON.stringify({config:normalizeMusic(item.config),revision:item.revision||''}));
    }catch{return send(res,503,{error:'Music configuration temporarily unavailable'});}
  }
  if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
  let user;
  try{user=await requireUser(req);}catch{return send(res,401,{error:'Authentication required'});}
  try{
    const client=adminClient();
    let profile=null;
    for(const column of ['id','user_id','profile_id']){
      const {data,error}=await client.from('profiles').select('role,approved').eq(column,user.id).limit(1).maybeSingle();
      if(!error&&data){profile=data;break;}
    }
    const role=String(profile?.role||user.app_metadata?.role||'').toLowerCase();
    if(!['admin','administrator'].includes(role)||profile?.approved===false)return send(res,403,{error:'Administrator access required'});
    const token=String(process.env.MUSIC_VERCEL_WRITE_TOKEN||'').trim();
    if(!validStore()||!token||!/^team_[a-zA-Z0-9]+$/.test(TEAM_ID||''))return send(res,503,{error:'Chưa cấu hình quyền ghi Global Config (MUSIC_VERCEL_WRITE_TOKEN).'});
    const raw=req.body?.config;
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||JSON.stringify(raw).length>120000)return send(res,400,{error:'Invalid configuration'});
    if(!Array.isArray(raw.tracks)||raw.tracks.length>100||raw.tracks.some(track=>!parseDriveTrack(track)||parseDriveTrack(track).resourcekey))return send(res,400,{error:'Invalid Google Drive playlist'});
    const config=normalizeMusic(raw);
    const item={config,revision:randomUUID()};
    if(Buffer.byteLength(JSON.stringify(item),'utf8')>MAX_BYTES)return send(res,400,{error:'Playlist exceeds the 7 KB configuration budget.'});
    const response=await fetch('https://api.vercel.com/v1/edge-config/'+CONFIG_ID+'/items?teamId='+encodeURIComponent(TEAM_ID),{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({items:[{operation:'upsert',key:'music',value:item}]}),signal:AbortSignal.timeout(10000)});
    if(!response.ok){
      const status=response.status;
      let reason='';
      try{const body=await response.json();const candidate=body?.error?.code; if(typeof candidate==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(candidate))reason=candidate;}catch{}
      // Never log the credential, request headers, or complete upstream response.
      console.warn('[music-config-write]',{status,reason});
      const messages={
        400:'Vercel từ chối nội dung cấu hình (400).',
        401:'Token ghi Vercel không hợp lệ hoặc đã hết hạn (401).',
        402:'Vercel yêu cầu kiểm tra gói dịch vụ hoặc thanh toán (402).',
        403:'Token ghi không có quyền sửa Global Config của team (403). Kiểm tra Scope của token.',
        404:'Vercel không tìm thấy Global Config trong phạm vi token (404). Kiểm tra team của token.',
        409:'Cấu hình đang được cập nhật bởi yêu cầu khác (409). Thử lại.',
        413:'Cấu hình vượt giới hạn dung lượng của Vercel (413).',
        429:'Đã chạm giới hạn ghi Global Config (429). Thử lại sau.'
      };
      return send(res,status===429?429:502,{error:messages[status]||('Vercel từ chối ghi Global Config (HTTP '+status+').'),upstreamStatus:status,...(reason?{upstreamCode:reason}:{})});
    }
    return send(res,200,item);
  }catch{return send(res,500,{error:'Music configuration could not be saved. Please retry.'});}
}
