import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX,SkipForward} from 'lucide-react';
import {subscribeMusicConfig,driveAudioSource,DRIVE_MUSIC_API_KEY,routeMusicVolume,interpolateMusicVolume,MUSIC_FADE_MS} from '../utils/homeMusicConfig.js';
import './GlobalDriveMusic.css';

const MusicContext=createContext(null);
const OFF_KEY='av-drive-music-off-v1';
function readOff(){try{return localStorage.getItem(OFF_KEY)==='1'}catch{return false}}
function saveOff(off){try{localStorage.setItem(OFF_KEY,off?'1':'0')}catch{}}
function orderTracks(tracks,shuffle){
  const ordered=[...tracks];
  if(shuffle)for(let i=ordered.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ordered[i],ordered[j]]=[ordered[j],ordered[i]];}
  return ordered;
}
export function GlobalDriveMusicProvider({children,currentUser,route='home'}){
  const [config,setConfig]=useState(null),[tracks,setTracks]=useState([]),[off,setOff]=useState(readOff),[playing,setPlaying]=useState(false),[blocked,setBlocked]=useState(false);
  const audio=useRef(null),index=useRef(0),failures=useRef(0),intent=useRef(false),fallback=useRef(false),lastConfig=useRef(null),wasEligible=useRef(false);
  const eligible=Boolean(config?.enabled&&DRIVE_MUSIC_API_KEY&&(config.guest||currentUser)&&tracks.some(t=>driveAudioSource(t)));
  useEffect(()=>subscribeMusicConfig(c=>{
    if(JSON.stringify(c)===JSON.stringify(lastConfig.current))return;
    const old=lastConfig.current;lastConfig.current=c;
    setConfig(c);
    if(!old||old.shuffle!==c.shuffle||JSON.stringify(old.tracks)!==JSON.stringify(c.tracks))setTracks(orderTracks(c.tracks.filter(t=>driveAudioSource(t)),c.shuffle));
  }),[]);
  function play(){
    const el=audio.current;
    if(!el||!eligible||!intent.current)return;
    if(!el.getAttribute('src'))assign(Math.max(0,index.current));
    const src=el.getAttribute('src');
    el.play().then(()=>setBlocked(false)).catch(err=>{
      if(el.getAttribute('src')!==src||!intent.current||err?.name==='AbortError')return;
      if(err?.name==='NotAllowedError')setBlocked(true);
      else if(!el.error&&err?.name==='NotSupportedError')handleFailure();
    });
  }
  function assign(position,alternate=false){
    const el=audio.current,track=tracks[position];
    if(!el||!track)return;
    index.current=position;fallback.current=alternate;
    el.src=driveAudioSource(track);
  }
  function advance(manual=false){
    if(!eligible)return;
    if(manual)failures.current=0;
    if(!manual&&!config.loop&&index.current===tracks.length-1){
      intent.current=false;setPlaying(false);return;
    }
    assign((index.current+1)%tracks.length);
    if(intent.current)play();
  }
  function handleFailure(){
    if(!eligible||!intent.current)return;
    // Do not retry deprecated Drive download endpoints.
    failures.current++;
    if(failures.current>=tracks.length){
      intent.current=false;setPlaying(false);setBlocked(false);
      audio.current?.pause();return;
    }
    assign((index.current+1)%tracks.length);play();
  }
  // Only adjust gain on navigation; never reload, seek, or restart a track.
  const targetVolume=routeMusicVolume(route);
  useEffect(()=>{
    const el=audio.current;if(!el||!eligible)return;
    const target=targetVolume,from=el.volume;
    if(el.paused||Math.abs(from-target)<0.001){el.volume=target;return;}
    const start=performance.now();let frame=0;
    function fade(now){
      const progress=Math.min(1,(now-start)/MUSIC_FADE_MS);
      el.volume=interpolateMusicVolume(from,target,progress);
      if(progress<1)frame=requestAnimationFrame(fade);
    }
    frame=requestAnimationFrame(fade);
    return()=>cancelAnimationFrame(frame);
  },[eligible,targetVolume]);
  useEffect(()=>{
    const el=audio.current;if(!el)return;
    const previouslyEligible=wasEligible.current;wasEligible.current=eligible;
    if(!eligible){intent.current=false;el.pause();el.removeAttribute('src');el.load();setPlaying(false);return;}
    const currentSrc=el.getAttribute('src');
    index.current=currentSrc?tracks.findIndex(t=>driveAudioSource(t)===currentSrc):0;
    // Keep the current source and time, even if its playlist entry was removed.
    // When it ends or Next is pressed, select from the updated list.
    if(!previouslyEligible){intent.current=config.autoplay&&!readOff();if(intent.current)play();}
    else if(intent.current&&!currentSrc)play();
    // The persistent provider deliberately does not depend on route or user identity.
  },[eligible,config,tracks]);
  useEffect(()=>{
    if(!eligible||!blocked||off)return;
    function retry(e){
      if(e.target?.closest?.('[data-av-music-control]'))return;
      if(intent.current&&!readOff())play();
    }
    document.addEventListener('pointerdown',retry,true);document.addEventListener('keydown',retry,true);
    return()=>{document.removeEventListener('pointerdown',retry,true);document.removeEventListener('keydown',retry,true)};
  },[eligible,blocked,off,tracks]);
  useEffect(()=>{
    function sync(e){if(e.key!==OFF_KEY)return;const next=readOff();setOff(next);if(next){intent.current=false;audio.current?.pause();}else if(eligible){intent.current=true;failures.current=0;play();}}
    window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);
  },[eligible,tracks]);
  function toggle(){
    if(!eligible)return;
    if(playing||(intent.current&&!blocked&&!audio.current?.paused)){intent.current=false;saveOff(true);setOff(true);setBlocked(false);audio.current?.pause();}
    else{intent.current=true;saveOff(false);setOff(false);failures.current=0;if(audio.current?.error)assign(Math.max(0,index.current));play();}
  }
  function next(){if(!eligible)return;advance(true);}
  return <MusicContext.Provider value={{available:eligible,playing,blocked,toggle,next,count:tracks.length}}>
    {children}
    <audio ref={audio} preload="none" onPlaying={()=>{failures.current=0;setPlaying(true);setBlocked(false)}} onPause={()=>setPlaying(false)} onEnded={()=>{setPlaying(false);advance()}} onError={e=>{if(e.currentTarget.error)handleFailure()}}/>
  </MusicContext.Provider>;
}
export function GlobalDriveMusicControls({language='vi',mobile=false}){
  const music=useContext(MusicContext);if(!music?.available)return null;
  const vi=language!=='en',label=music.playing?(vi?'Tắt nhạc':'Pause music'):(vi?'Bật nhạc':'Play music'),next=vi?'Bài tiếp theo':'Next track';
  return <span className={'av-drive-music-controls'+(mobile?' is-mobile':'')} data-guest-allow="public-home-navigation" data-av-music-control="true">
    <button type="button" className="av-drive-music-button" aria-label={label} title={label} aria-pressed={music.playing} onClick={music.toggle}>{music.playing?<Volume2 size={17}/>:<VolumeX size={17}/>}</button>
    <button type="button" className="av-drive-music-button" aria-label={next} title={next} disabled={music.count<2} onClick={music.next}><SkipForward size={16}/></button>
  </span>;
}
