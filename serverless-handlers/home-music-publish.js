import { adminClient, requireUser, send } from '../server/api/_googleDrive.js';
import { normalizeMusic, parseDriveTrack } from '../src/utils/homeMusicConfig.js';
import { randomUUID } from 'node:crypto';

// One tiny configuration row, not audio media. Public responses are CDN-cached.
const TABLE='augustverse_music_config';
const MAX_BYTES=120000;
export default async function handler(req,res){
  if(req.method==='GET'){
    try{
      const {data,error}=await adminClient().from(TABLE).select('config,revision').eq('id','global').single();
      if(error||!data?.config||!Array.isArray(data.config.tracks))throw Error('read failed');
      res.statusCode=200;
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','public, max-age=0, s-maxage=60, stale-while-revalidate=60');
      return res.end(JSON.stringify({config:normalizeMusic(data.config),revision:data.revision||''}));
    }catch(e){console.error('[music-config] read failed',e?.code||'read');return send(res,503,{error:'Không đọc được cấu hình âm nhạc. Vui lòng thử lại.'});}
  }
  if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
  let user;
  try{user=await requireUser(req);}catch{return send(res,401,{error:'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'});}
  try{
    const client=adminClient();
    let profile=null;
    for(const column of ['id','user_id','profile_id']){
      const {data,error}=await client.from('profiles').select('role,approved').eq(column,user.id).limit(1).maybeSingle();
      if(!error&&data){profile=data;break;}
    }
    const role=String(profile?.role||user.app_metadata?.role||'').toLowerCase();
    if(!['admin','administrator'].includes(role)||profile?.approved===false)return send(res,403,{error:'Administrator access required'});
    const raw=req.body?.config;
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||Buffer.byteLength(JSON.stringify(raw),'utf8')>MAX_BYTES)return send(res,400,{error:'Cấu hình không hợp lệ.'});
    if(!Array.isArray(raw.tracks)||raw.tracks.length>100||raw.tracks.some(track=>!parseDriveTrack(track)||parseDriveTrack(track).resourcekey))return send(res,400,{error:'Danh sách Google Drive không hợp lệ.'});
    const config=normalizeMusic(raw);
    const item={config,revision:randomUUID()};
    const {data,error}=await client.from(TABLE).upsert({id:'global',...item,updated_at:new Date().toISOString()},{onConflict:'id'}).select('config,revision').single();
    if(error||data?.revision!==item.revision){console.error('[music-config] write failed',error?.code||'revision');return send(res,503,{error:'Chưa lưu được cấu hình âm nhạc. Danh sách hiện tại vẫn được giữ trong biểu mẫu; hãy thử lại.'});}
    return send(res,200,{config:normalizeMusic(data.config),revision:data.revision});
  }catch(e){console.error('[music-config] request failed',e?.code||'request');return send(res,500,{error:'Không thể lưu cấu hình âm nhạc. Vui lòng thử lại.'});}
}
