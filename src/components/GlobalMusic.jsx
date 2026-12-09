import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import {loadMusic} from '../utils/homeMusicConfig.js';
import './GlobalMusic.css';
const MusicContext=createContext(null);
const KEY='augustverse-music-off';
function readOff(){try{return localStorage.getItem(KEY)==='1'}catch{return false}}
function saveOff(off){try{localStorage.setItem(KEY,off?'1':'0')}catch{}}
export function GlobalMusicProvider({children,currentUser}){
  const [config,setConfig]=useState(null),[off,setOff]=useState(readOff),[playing,setPlaying]=useState(false);
  const audio=useRef(null);
  useEffect(()=>{let active=true;loadMusic().then(c=>{if(active)setConfig(c)}).catch(()=>{});return()=>{active=false}},[]);
  const available=Boolean(config?.enabled&&config.audioUrl&&(config.guest||currentUser));
  const url=available?config.audioUrl:'';
  const play=()=>{const element=audio.current;if(element){element.play().catch(()=>setPlaying(false));}};
  useEffect(()=>{
    const element=audio.current;if(!element||!url)return;
    element.volume=config.volume/100;
    if(off){element.pause();return;}
    if(!config.autoplay)return;
    play();
    // Browsers may block autoplay until the first trusted interaction.
    const retry=()=>{if(!readOff()&&!element.error&&element.paused)play();};
    document.addEventListener('pointerdown',retry,{once:true});
    document.addEventListener('keydown',retry,{once:true});
    return()=>{document.removeEventListener('pointerdown',retry);document.removeEventListener('keydown',retry)};
  },[url,off,config?.volume,config?.autoplay]);
  useEffect(()=>{const sync=e=>{if(e.key===KEY)setOff(readOff())};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync)},[]);
  function toggle(){
    if(!available)return;
    if(playing){saveOff(true);setOff(true);audio.current?.pause();}
    else{saveOff(false);setOff(false);play();}
  }
  return <MusicContext.Provider value={{available,playing,toggle}}>
    {children}
    {url&&<audio key={url} ref={audio} src={url} preload="none" loop={config.loop} onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setPlaying(false)}/>}
  </MusicContext.Provider>;
}
export function GlobalMusicToggle({language='vi',mobile=false}){
  const music=useContext(MusicContext);if(!music?.available)return null;
  const vi=language!=='en',label=music.playing?(vi?'Tắt nhạc':'Pause music'):(vi?'Bật nhạc':'Play music');
  return <button type="button" data-guest-allow="public-home-navigation" className={mobile?'bes-mobile-icon-button av-global-music-mobile':'av-hub-music-button'} aria-label={label} title={label} aria-pressed={music.playing} onClick={music.toggle}>{music.playing?<Volume2 size={17}/>:<VolumeX size={17}/>}</button>;
}
