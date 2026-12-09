import { adminClient, requireUser, send } from '../server/api/_googleDrive.js';
import { githubSettings, publishCommit } from './homepage-hero-publish.js';
import { normalizeMusic, parseDriveTrack } from '../src/utils/homeMusicConfig.js';
export default async function handler(req,res){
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
    // Never authorize using client-editable user_metadata.
    const role=String(profile?.role||user.app_metadata?.role||'').toLowerCase();
    if(!['admin','administrator'].includes(role)||profile?.approved===false)return send(res,403,{error:'Administrator access required'});
    const raw=req.body?.config;
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||JSON.stringify(raw).length>120000)return send(res,400,{error:'Invalid configuration'});
    if(!Array.isArray(raw.tracks)||raw.tracks.length>100||raw.tracks.some(track=>!parseDriveTrack(track)))return send(res,400,{error:'Invalid Google Drive playlist'});
    const config=normalizeMusic(raw);
    const settings=githubSettings();
    if(settings.repository.toLowerCase()!=='anhtuan-hash/catrich2798'||settings.branch!=='main')return send(res,500,{error:'Unexpected publishing target'});
    const commitSha=await publishCommit(settings,[{path:'public/augustverse-music.json',content:JSON.stringify(config,null,2)+'\n'}],'Publish Augustverse Music configuration');
    return send(res,200,{config,commitSha});
  }catch(error){return send(res,error?.status===409?409:500,{error:'Music configuration could not be published. Please retry.'});}
}
