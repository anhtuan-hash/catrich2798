export const MUSIC_PATH='/augustverse-music.json';
export const DEFAULT_MUSIC=Object.freeze({enabled:true,guest:true,autoplay:true,loop:true,volume:25,url:'',audioUrl:''});
export function parseMusicUrl(input){
  if(typeof input!=='string'||!input.trim())return null;
  try{
    const u=new URL(input.trim());
    if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
    const host=u.hostname.toLowerCase();
    if(!['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host))return null;
    const parts=u.pathname.split('/').filter(Boolean);
    const id=host==='youtu.be'?parts[0]:parts[0]==='watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(parts[0])?parts[1]:null;
    const list=u.searchParams.get('list');
    const videoId=/^[\w-]{11}$/.test(id||'')?id:'';
    const playlistId=/^[\w-]{10,100}$/.test(list||'')?list:'';
    if(!videoId&&!playlistId)return null;
    return {videoId,playlistId,url:videoId?'https://www.youtube.com/watch?v='+videoId+(playlistId?'&list='+playlistId:''):'https://www.youtube.com/playlist?list='+playlistId};
  }catch{return null;}
}
export function parseAudioUrl(input){
  if(typeof input!=='string'||!input.trim())return '';
  try{
    const u=new URL(input.trim()),host=u.hostname.toLowerCase();
    if(u.protocol!=='https:'||u.username||u.password||u.port||!/\.(mp3|m4a|aac|ogg|opus|wav)$/i.test(u.pathname))return '';
    if(/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|googlevideo\.com|supabase\.co|vercel\.app)$/.test(host))return '';
    return u.href;
  }catch{return '';}
}
export function normalizeMusic(value={}){
  const src=value&&typeof value==='object'?value:{};
  return {enabled:src.enabled!==false,guest:src.guest!==false,autoplay:src.autoplay!==false,loop:src.loop!==false,volume:typeof src.volume==='number'&&Number.isFinite(src.volume)?Math.max(0,Math.min(100,Math.round(src.volume))):25,url:parseMusicUrl(src.url)?.url||'',audioUrl:parseAudioUrl(src.audioUrl)};
}
let pending;
export function loadMusic(){
  if(!pending)pending=fetch(MUSIC_PATH,{cache:'default',credentials:'omit'}).then(r=>{if(!r.ok)throw Error('Music configuration unavailable');return r.json()}).then(normalizeMusic).catch(e=>{pending=null;throw e;});
  return pending;
}
