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
// A browser-restricted Google Cloud API key, never an OAuth token or service-account secret.
export const DRIVE_MUSIC_API_KEY=String(import.meta.env?.VITE_GOOGLE_DRIVE_MUSIC_API_KEY||'').trim();
export function driveApiAudioRequest(input,apiKey=DRIVE_MUSIC_API_KEY){
  const track=parseDriveTrack(input);if(!track||typeof apiKey!=='string'||!apiKey.trim())return null;
  const u=new URL('https://www.googleapis.com/drive/v3/files/'+track.id);
  u.searchParams.set('alt','media');u.searchParams.set('key',apiKey.trim());
  return {url:u.href,headers:track.resourcekey?{'X-Goog-Drive-Resource-Keys':track.id+'/'+track.resourcekey}:{}};
}
export function driveAudioSource(input,apiKey=DRIVE_MUSIC_API_KEY){
  const track=parseDriveTrack(input);if(!track)return '';
  // Native audio cannot set a custom header. For link-shared files use the
  // public download URL carrying the supplied key; API blob fallback uses the header.
  return track.resourcekey?drivePublicDownloadSource(input):(driveApiAudioRequest(input,apiKey)?.url||drivePublicDownloadSource(input));
}
// Public Drive download endpoint; no server proxy or authorization bypass.
export function drivePublicDownloadSource(input){
  const track=parseDriveTrack(input);
  if(!track)return '';
  const u=new URL('https://drive.usercontent.google.com/download');
  u.searchParams.set('id',track.id);u.searchParams.set('export','download');
  if(track.resourcekey)u.searchParams.set('resourcekey',track.resourcekey);
  return u.href;
}
export function driveNativeAudioSources(input,apiKey=DRIVE_MUSIC_API_KEY){
  const track=parseDriveTrack(input);if(!track)return [];
  const uc=new URL('https://drive.google.com/uc');
  uc.searchParams.set('export','download');uc.searchParams.set('id',track.id);
  if(track.resourcekey)uc.searchParams.set('resourcekey',track.resourcekey);
  return [...new Set([driveAudioSource(input,apiKey),drivePublicDownloadSource(input),uc.href].filter(Boolean))];
}
// Read the real public Google Drive filename (never infer a title from a file ID).
// This does not expose credentials or change the published playlist schema.
export function driveTrackMetadataRequest(input,apiKey=DRIVE_MUSIC_API_KEY){
  const track=parseDriveTrack(input);
  if(!track || !String(apiKey||'').trim())return null;
  const url=new URL('https://www.googleapis.com/drive/v3/files/'+track.id);
  url.searchParams.set('fields','id,name');
  url.searchParams.set('key',String(apiKey).trim());
  return {url:url.href,headers:track.resourcekey?{'X-Goog-Drive-Resource-Keys':track.id+'/'+track.resourcekey}:{}};
}
export function displayMusicFileName(name){
  if(typeof name!=='string')return '';
  return name.replace(/[\\u0000-\\u001f\\u007f]/g,' ').trim().replace(/\\.(?:mp3|m4a|aac|flac|ogg|oga|wav|opus|aiff?)$/i,'').trim().slice(0,140);
}

// Local-only batch paste. Preserve existing drafts, order and resource keys.
export const MAX_MUSIC_TRACKS=100;
export function previewMusicLinkImport(text,existing=[]){
  const rows=existing.filter(row=>typeof row==='string'&&row.trim());
  const byId=new Map();
  for(let i=0;i<rows.length;i++){
    const track=parseDriveTrack(rows[i]);
    if(track&&(!byId.has(track.id)||track.resourcekey&&!byId.get(track.id).track.resourcekey))byId.set(track.id,{index:i,track});
  }
  const result={rows,added:0,duplicates:0,upgraded:0,invalid:[],overflow:[]};
  for(const token of String(text??'').split(/[\s,;]+/).filter(Boolean)){
    const track=parseDriveTrack(token);
    if(!track){result.invalid.push(token);continue;}
    const known=byId.get(track.id);
    if(known){
      if(track.resourcekey&&!known.track.resourcekey){
        rows[known.index]=track.url;byId.set(track.id,{index:known.index,track});result.upgraded++;
      }else result.duplicates++;
      continue;
    }
    if(rows.length>=MAX_MUSIC_TRACKS){result.overflow.push(token);continue;}
    byId.set(track.id,{index:rows.length,track});rows.push(track.url);result.added++;
  }
  return result;
}

export function normalizeMusic(value={}){
  const src=value&&typeof value==='object'?value:{};
  const unique=new Map();
  for(const input of Array.isArray(src.tracks)?src.tracks.slice(0,MAX_MUSIC_TRACKS):[]){
    const track=parseDriveTrack(input);if(track&&(!unique.has(track.id)||(track.resourcekey&&!parseDriveTrack(unique.get(track.id))?.resourcekey)))unique.set(track.id,track.url);
  }
  // Retain the previous YouTube reference without loading it.
  const legacy=typeof src.url==='string'&&/^https:\/\/(www\.)?youtube\.com\/watch\?/.test(src.url)?src.url.slice(0,1024):'';
  return {enabled:src.enabled!==false,guest:src.guest!==false,autoplay:src.autoplay!==false,loop:src.loop!==false,shuffle:src.shuffle===true,volume:typeof src.volume==='number'&&Number.isFinite(src.volume)?Math.max(0,Math.min(100,Math.round(src.volume))):25,tracks:[...unique.values()],url:legacy};
}
const LIVE_MUSIC_PATH='/api/homepage-hero-gateway?handler=music-publish';
const MUSIC_CACHE_KEY='av-music-config-cache-v2';
const MUSIC_REFRESH_MS=120000;
export const MUSIC_SYNC_EVENT='av-music-config-synced';
let pending,lastChecked=0,memory=null,generation=0;
function cachedMusic(){
  if(memory)return memory;
  try{const value=JSON.parse(localStorage.getItem(MUSIC_CACHE_KEY)||'null');if(value&&Array.isArray(value.tracks))memory=normalizeMusic(value);}catch{}
  return memory;
}
function rememberMusic(config){
  memory=normalizeMusic(config);
  try{localStorage.setItem(MUSIC_CACHE_KEY,JSON.stringify(memory));}catch{}
  return memory;
}
export function acceptMusicConfig(config){
  generation++;lastChecked=Date.now();
  const value=rememberMusic(config);
  if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(MUSIC_SYNC_EVENT,{detail:value}));
  return value;
}
export function loadMusic(){
  const cached=cachedMusic();
  if(cached&&Date.now()-lastChecked<MUSIC_REFRESH_MS)return Promise.resolve(cached);
  if(pending)return pending;
  const version=generation;
  lastChecked=Date.now();
  pending=(async()=>{
    try{
      const response=await fetch(LIVE_MUSIC_PATH,{credentials:'omit',signal:AbortSignal.timeout(7000)});
      if(!response.ok)throw Error('Music configuration unavailable');
      const value=await response.json();
      if(!value.config||!Array.isArray(value.config.tracks))throw Error('Invalid music configuration');
      return version===generation?rememberMusic(value.config):cachedMusic();
    }catch(error){
      if(cachedMusic())return cachedMusic();
      const response=await fetch(MUSIC_PATH,{cache:'default',credentials:'omit'});
      if(!response.ok)throw error;
      const fallback=await response.json();
      return version===generation?rememberMusic(fallback):cachedMusic();
    }
  })().finally(()=>{pending=null});
  return pending;
}
export function subscribeMusicConfig(onConfig){
  let alive=true;
  const apply=value=>{if(alive&&value)onConfig(value)};
  const refresh=()=>{if(document.visibilityState==='visible')loadMusic().then(apply).catch(()=>{})};
  const update=e=>apply(e.detail);
  const storage=e=>{if(e.key===MUSIC_CACHE_KEY&&e.newValue){try{const value=normalizeMusic(JSON.parse(e.newValue));memory=value;generation++;lastChecked=Date.now();apply(value)}catch{}}};
  apply(cachedMusic());loadMusic().then(apply).catch(()=>{});
  window.addEventListener(MUSIC_SYNC_EVENT,update);
  window.addEventListener('storage',storage);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return()=>{alive=false;window.removeEventListener(MUSIC_SYNC_EVENT,update);window.removeEventListener('storage',storage);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
}

// Route audio policy is independent of the saved legacy volume field.
export const MUSIC_FADE_MS=1500;
export function routeMusicVolume(route){return route==='home'?1:0.25;}
export function interpolateMusicVolume(from,to,progress){
  const t=Math.max(0,Math.min(1,progress));
  const eased=t*t*(3-2*t);
  return Math.max(0,Math.min(1,from+(to-from)*eased));
}
