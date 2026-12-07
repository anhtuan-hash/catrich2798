import crypto from 'node:crypto';
import { requireApprovedUser, enforceRateLimit, sendJson } from '../server/api/_security.js';
import { githubSettings, githubFetch, publishCommit } from './homepage-hero-publish.js';
import { STATIC_HERO_SLOTS, staticHeroPath, renderStaticHeroCss } from '../src/utils/staticHeroSlots.js';

const MANIFEST='public/hero/section-artwork.json';
const MAX=2.5*1024*1024;
function validateImage(data,mime) {
  if(typeof data!=='string'||data.length>Math.ceil(MAX/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Object.assign(new Error('Invalid or oversized image.'),{status:400});
  const bytes=Buffer.from(data,'base64');
  if(!bytes.length||bytes.length>MAX)throw Object.assign(new Error('Image exceeds 2.5 MB.'),{status:413});
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp=bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
  const ext=mime==='image/jpeg'&&jpg?'jpg':mime==='image/png'&&png?'png':mime==='image/webp'&&webp?'webp':'';
  if(!ext)throw Object.assign(new Error('Only valid JPG, PNG and WebP images are accepted.'),{status:400});
  return {bytes,ext};
}
export default async function handler(req,res) {
  try {
    if(req.method!=='POST')return sendJson(res,405,{error:'Method not allowed'});
    const context=await requireApprovedUser(req,{roles:['admin']});
    // A verified factor requires an AAL2 token. Never trust editable user metadata.
    const factors=await context.adminClient.auth.admin.mfa.listFactors({userId:context.user.id});
    if(factors.error)throw Object.assign(new Error('Cannot verify account security.'),{status:503});
    const list=factors.data?.factors;
    if(!Array.isArray(list))throw Object.assign(new Error('Cannot verify account security.'),{status:503});
    const claims=JSON.parse(Buffer.from(context.token.split('.')[1],'base64url').toString('utf8'));
    if(list.some(f=>f.status==='verified')&&claims.aal!=='aal2')return sendJson(res,403,{error:'Complete MFA before publishing.'});
    await enforceRateLimit(context,{feature:'section-hero-publish',perMinute:4,perDay:30});
    const {id,action,mime,data}=req.body||{};
    if(!STATIC_HERO_SLOTS.some(s=>s.id===id)||!['publish','reset'].includes(action))return sendJson(res,400,{error:'Unknown hero slot or action.'});
    const settings=githubSettings();
    const ref=await githubFetch(settings,'git/ref/heads/'+encodeURIComponent(settings.branch));
    const parent=ref.object.sha;
    const doc=await githubFetch(settings,'contents/'+MANIFEST+'?ref='+encodeURIComponent(parent));
    const current=JSON.parse(Buffer.from(doc.content,'base64').toString('utf8'));
    const images={};
    for(const s of STATIC_HERO_SLOTS)if(staticHeroPath(current.images?.[s.id]?.url))images[s.id]={url:current.images[s.id].url};
    const entries=[];
    if(action==='reset')delete images[id];
    else {
      const {bytes,ext}=validateImage(data,mime);
      const hash=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,24);
      const url='/hero/media/section-'+hash+'.'+ext;
      images[id]={url};
      entries.push({path:'public'+url,content:bytes});
    }
    const next={schemaVersion:1,images,updatedAt:new Date().toISOString()};
    entries.push({path:MANIFEST,content:JSON.stringify(next,null,2)+'\n'},{path:'public/hero/section-artwork.css',content:renderStaticHeroCss(images)});
    const commitSha=await publishCommit(settings,entries,'Publish section hero: '+id,parent);
    return sendJson(res,202,{ok:true,commitSha,deploymentPending:true,url:images[id]?.url||''});
  } catch(e) {
    const status=Number(e?.status)||500;
    return sendJson(res,status,{error:status>=500?'Hero publishing is unavailable. Check server configuration.':String(e?.message||'Publishing failed.')});
  }
}
