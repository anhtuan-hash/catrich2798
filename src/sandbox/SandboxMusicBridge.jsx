import React,{useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import {GlobalDriveMusicProvider,useGlobalDriveMusic} from '../components/GlobalDriveMusic.jsx';
import {SANDBOX_ORIGIN,PROTOCOL_VERSION,trustedChildEvent} from './isolation.mjs';
import {MUSIC_COMMAND,MUSIC_STATE,musicCommand} from './musicChannel.mjs';

function SessionMusicBridge({frame,nonce,onRoute,language}){
 const music=useGlobalDriveMusic();
 const latest=useRef(music);latest.current=music;
 const send=()=>{
  const m=latest.current;
  if(!m)return;
  frame.current?.contentWindow?.postMessage({type:MUSIC_STATE,protocol:PROTOCOL_VERSION,nonce,available:Boolean(m.available),playing:Boolean(m.playing),blocked:Boolean(m.blocked),count:Math.min(100,Math.max(0,m.count||0)),shuffle:Boolean(m.shuffle),currentIndex:m.currentIndex,trackTitle:m.available?m.trackTitle||'':'',playlist:m.available?m.playlist||[]:[]},SANDBOX_ORIGIN);
 };
 useEffect(()=>{
  function receive(e){
   if(!trustedChildEvent(e,frame.current?.contentWindow,nonce,MUSIC_COMMAND))return;
   const command=musicCommand(e.data);
   if(!command)return;
   if(command.action==='route')onRoute(command.route);
   else if(command.action==='toggle')latest.current?.toggle();
   else if(command.action==='next')latest.current?.next();
   else if(command.action==='previous')latest.current?.previous?.();
   else if(command.action==='shuffle')latest.current?.toggleShuffle?.();
   else if(command.action==='select')latest.current?.selectTrack?.(command.position);
   else if(command.action==='playlist')latest.current?.requestPlaylist?.();
   send();
  }
  window.addEventListener('message',receive);
  send();
  return()=>window.removeEventListener('message',receive);
 },[frame,nonce,onRoute]);
 useEffect(()=>{send()},[nonce,music?.available,music?.playing,music?.blocked,music?.count,music?.shuffle,music?.currentIndex,music?.trackTitle,JSON.stringify(music?.playlist||[])]);
 // Explicit top-document user gesture for browsers (especially iOS) that
 // reject audio activation via cross-origin postMessage.
 if(!music?.available||music.playing)return null;
 return <button type="button" onClick={()=>music.toggle()} title={language==='en'?'Play simulation music':'Bật nhạc mô phỏng'}><VolumeX size={14}/> {language==='en'?'Play music':'Bật nhạc'}</button>;
}
export default function SandboxMusicBridge({frame,nonce,currentUser,language='vi'}){
 const [route,setRoute]=useState('other');
 return <GlobalDriveMusicProvider currentUser={currentUser} route={route} sessionOnly>
  <SessionMusicBridge frame={frame} nonce={nonce} onRoute={setRoute} language={language}/>
 </GlobalDriveMusicProvider>;
}
