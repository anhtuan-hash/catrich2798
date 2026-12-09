export const MUSIC_PATH='/augustverse-music.json';
export const DEFAULT_MUSIC=Object.freeze({enabled:true,guest:true,autoplay:true,loop:true,shuffle:false,volume:25,tracks:[],url:''});
export function parseDriveTrack(input){
  if(typeof input!=='string'||!input.trim()||input.length>1024)return null;
  try{
    const u=new URL(input.trim()),host=u.hostname.toLowerCase();
    if(u.protocol!=='https:'||u.username||u.password||u.port||!['drive.google.com','drive.usercontent.google.com'].includes(host))return null;
    const m=u.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)(?:\/|$)/);
    const id=m?.[1]||(['/open','/uc','/download'].includes(u.pathname)?u.searchParams.get('id'):'');
    if(!/^[A-Za-z0-9_-]{10,150}$/.test(id||''))return null;
    const resourcekey=u.searchParams.get('resourcekey')||'';
    if(resourcekey&&!/^[A-Za-z0-9_-]{1,200}$/.test(resourcekey))return null;
    const url='https://drive.google.com/file/d/'+id+'/view'+(resourcekey?'?resourcekey='+resourcekey:'');
    return {id,resourcekey,url};
  }catch{return null;}
}
export function driveAudioSource(input,alternate=false){
  const track=parseDriveTrack(input);if(!track)return '';
  const u=new URL(alternate?'https://drive.google.com/uc':'https://drive.usercontent.google.com/download');
  u.searchParams.set('id',track.id);u.searchParams.set('export','download');
  if(track.resourcekey)u.searchParams.set('resourcekey',track.resourcekey);
  return u.href;
}
export function normalizeMusic(value={}){
  const src=value&&typeof value==='object'?value:{};
  const unique=new Map();
  for(const input of Array.isArray(src.tracks)?src.tracks.slice(0,100):[]){
    const track=parseDriveTrack(input);if(track&&!unique.has(track.id))unique.set(track.id,track.url);
  }
  // Retain the previous YouTube reference without loading it.
  const legacy=typeof src.url==='string'&&/^https:\/\/(www\.)?youtube\.com\/watch\?/.test(src.url)?src.url.slice(0,1024):'';
  return {enabled:src.enabled!==false,guest:src.guest!==false,autoplay:src.autoplay!==false,loop:src.loop!==false,shuffle:src.shuffle===true,volume:typeof src.volume==='number'&&Number.isFinite(src.volume)?Math.max(0,Math.min(100,Math.round(src.volume))):25,tracks:[...unique.values()],url:legacy};
}
let pending;
export function loadMusic(){
  if(!pending)pending=fetch(MUSIC_PATH,{cache:'default',credentials:'omit'}).then(r=>{if(!r.ok)throw Error('Music configuration unavailable');return r.json()}).then(normalizeMusic).catch(e=>{pending=null;throw e;});
  return pending;
}
