import React,{createContext,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Play,Pause,SkipForward} from 'lucide-react';
import {subscribeMusicConfig,driveAudioSource,driveNativeAudioSources,driveTrackMetadataRequest,displayMusicFileName,routeMusicVolume,interpolateMusicVolume,MUSIC_FADE_MS} from '../utils/homeMusicConfig.js';
import {loadDriveAudioBlob} from '../utils/driveAudioFallback.js';
import './GlobalDriveMusic.css';
import {PARENT_ORIGINS,SANDBOX_ORIGIN,PROTOCOL_VERSION} from '../sandbox/isolation.mjs';
import {MUSIC_COMMAND,MUSIC_STATE,musicState} from '../sandbox/musicChannel.mjs';

const MusicContext=createContext(null);
const trackTitleCache=new Map(); // filename lookups only, capped; never cache API URLs or keys.

const OFF_KEY='av-drive-music-off-v1';
function readOff(){try{return localStorage.getItem(OFF_KEY)==='1'}catch{return false}}
function saveOff(off){try{localStorage.setItem(OFF_KEY,off?'1':'0')}catch{}}
function orderTracks(tracks,shuffle){
  const ordered=[...tracks];
  if(shuffle)for(let i=ordered.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ordered[i],ordered[j]]=[ordered[j],ordered[i]];}
  return ordered;
}
export function useGlobalDriveMusic(){return useContext(MusicContext);}
// One authoritative visual gate for all music-driven decorative effects.
function useMusicVisualGate(playing){
  useLayoutEffect(()=>{const root=document.documentElement;root.dataset.avMusicPlaying=playing?'true':'false';return()=>{root.dataset.avMusicPlaying='false';};},[playing]);
}
// The child has no Google key and no external network permission. Only the
// verified parent session owns the native player.
function RemoteMusicProvider({children,route}){
 const [state,setState]=useState({available:false,playing:false,blocked:false,count:0});
 useMusicVisualGate(Boolean(state.playing));
 const nonce=new URLSearchParams(location.search).get('session')||'';
 const parentOrigin=useRef('');
 const send=(action,extra={})=>{
  const message={type:MUSIC_COMMAND,protocol:PROTOCOL_VERSION,nonce,action,...extra};
  const targets=parentOrigin.current?[parentOrigin.current]:PARENT_ORIGINS;
  for(const origin of targets)window.parent.postMessage(message,origin);
 };
 useEffect(()=>{
  const receive=e=>{
   if(e.source!==window.parent||!PARENT_ORIGINS.includes(e.origin)||e.data?.nonce!==nonce||e.data?.protocol!==PROTOCOL_VERSION||e.data?.type!==MUSIC_STATE)return;
   const next=musicState(e.data);if(!next)return;
   const first=!parentOrigin.current;
   parentOrigin.current=e.origin;setState(next);
   if(first)send('route',{route:route==='home'?'home':'other'});
  };
  window.addEventListener('message',receive);
  send('sync');send('route',{route:route==='home'?'home':'other'});
  return()=>window.removeEventListener('message',receive);
 },[nonce,route]);
 return <MusicContext.Provider value={{...state,toggle:()=>send('toggle'),next:()=>send('next'),previous:()=>send('previous'),toggleShuffle:()=>send('shuffle'),selectTrack:position=>send('select',{position}),requestPlaylist:()=>send('playlist')}}>{children}</MusicContext.Provider>;
}
export function GlobalDriveMusicProvider(props){
 const remote=props.currentUser?.sandbox===true&&props.currentUser?.provider==='offline-demo'&&typeof window!=='undefined'&&window.location.origin===SANDBOX_ORIGIN&&window.parent!==window;
 return remote?<RemoteMusicProvider {...props}/>:<NativeDriveMusicProvider {...props}/>;
}
function NativeDriveMusicProvider({children,currentUser,route='home',sessionOnly=false}){
  const [config,setConfig]=useState(null),[tracks,setTracks]=useState([]),[off,setOff]=useState(()=>sessionOnly?false:readOff()),[playing,setPlaying]=useState(false),[blocked,setBlocked]=useState(false),[currentTrack,setCurrentTrack]=useState(''),[trackTitle,setTrackTitle]=useState('');
  const [shuffleOverride,setShuffleOverride]=useState(null),[playlistRequested,setPlaylistRequested]=useState(false),[playlistTitles,setPlaylistTitles]=useState({});
  const shufflePreference=useRef(null);
  const shuffle=shuffleOverride??Boolean(config?.shuffle);
  useMusicVisualGate(playing);
  const sessionOff=useRef(false);
  const sourceMode=useRef('cors');
  const readPlaybackOff=()=>sessionOnly?sessionOff.current:readOff();
  const savePlaybackOff=value=>{if(sessionOnly)sessionOff.current=value;else saveOff(value);};
  const audio=useRef(null),index=useRef(0),failures=useRef(0),intent=useRef(false),fallback=useRef(false),lastConfig=useRef(null),wasEligible=useRef(false),activeTrack=useRef(null),blobRequest=useRef(null),blobUrl=useRef(null),loadTimer=useRef(null),failedAll=useRef(false);
  function clearLoadTimer(){clearTimeout(loadTimer.current);loadTimer.current=null;}
  function releaseBlob(){clearLoadTimer();blobRequest.current?.abort();blobRequest.current=null;if(blobUrl.current){URL.revokeObjectURL(blobUrl.current);blobUrl.current=null;}}
  useEffect(()=>()=>releaseBlob(),[]);
  const eligible=Boolean(config?.enabled&&(config.guest||currentUser)&&tracks.some(t=>driveAudioSource(t)));
  useEffect(()=>subscribeMusicConfig(c=>{
    if(JSON.stringify(c)===JSON.stringify(lastConfig.current))return;
    const old=lastConfig.current;lastConfig.current=c;
    setConfig(c);
    if(!old||old.shuffle!==c.shuffle||JSON.stringify(old.tracks)!==JSON.stringify(c.tracks))setTracks(orderTracks(c.tracks.filter(t=>driveAudioSource(t)),shufflePreference.current??c.shuffle));
  }),[]);
  useEffect(()=>{
    setTrackTitle('');
    if(!currentTrack)return;
    const request=driveTrackMetadataRequest(currentTrack);
    if(!request)return; // Browser key/public file metadata unavailable; show honest status.
    const key=currentTrack;
    if(trackTitleCache.has(key)){setTrackTitle(trackTitleCache.get(key));return;}
    const controller=new AbortController();
    const timeout=window.setTimeout(()=>controller.abort(),6500);
    fetch(request.url,{headers:request.headers,credentials:'omit',mode:'cors',signal:controller.signal})
      .then(response=>{if(!response.ok)throw new Error('Drive metadata unavailable');return response.json();})
      .then(data=>{
        const title=displayMusicFileName(data?.name);
        if(!title)return;
        if(trackTitleCache.size>=100)trackTitleCache.clear();
        trackTitleCache.set(key,title);
        if(!controller.signal.aborted)setTrackTitle(title);
      }).catch(()=>{}).finally(()=>window.clearTimeout(timeout));
    return()=>{window.clearTimeout(timeout);controller.abort();};
  },[currentTrack]);
  // Metadata only, and only after the listener opens the playlist. Limit concurrency.
  useEffect(()=>{
    if(!playlistRequested||!eligible)return;
    const controller=new AbortController();
    const pending=tracks.filter(track=>!trackTitleCache.has(track));
    const publish=()=>{if(!controller.signal.aborted)setPlaylistTitles(Object.fromEntries(tracks.map(track=>[track,trackTitleCache.get(track)||''])));};
    publish();
    async function worker(){
      while(pending.length&&!controller.signal.aborted){
        const track=pending.shift(),request=driveTrackMetadataRequest(track);
        if(!request)continue;
        const timeout=new AbortController();
        const abort=()=>timeout.abort();
        controller.signal.addEventListener('abort',abort,{once:true});
        const timer=setTimeout(abort,6500);
        try{
          const response=await fetch(request.url,{headers:request.headers,credentials:'omit',mode:'cors',signal:timeout.signal});
          if(response.ok){const title=displayMusicFileName((await response.json())?.name);if(title){if(trackTitleCache.size>=200)trackTitleCache.clear();trackTitleCache.set(track,title);}}
        }catch{}finally{clearTimeout(timer);controller.signal.removeEventListener('abort',abort);}
        publish();
      }
    }
    for(let i=0;i<Math.min(4,pending.length);i++)worker();
    return()=>controller.abort();
  },[playlistRequested,eligible,tracks]);
  function play(){
    const el=audio.current;
    if(!el||!eligible||!intent.current)return;
    if(!el.getAttribute('src'))assign(Math.max(0,index.current));
    const src=el.getAttribute('src');
    clearLoadTimer();
    if(el.readyState<2)loadTimer.current=setTimeout(()=>{if(intent.current&&el.getAttribute('src')===src&&el.readyState<2)handleFailure();},15000);
    el.play().then(()=>setBlocked(false)).catch(err=>{
      if(el.getAttribute('src')!==src||!intent.current||err?.name==='AbortError')return;
      if(err?.name==='NotAllowedError'){clearLoadTimer();setBlocked(true);}
      else if(!el.error&&err?.name==='NotSupportedError')handleFailure();
    });
  }
  function assign(position){
    const el=audio.current,track=tracks[position];
    if(!el||!track)return;
    releaseBlob();index.current=position;activeTrack.current=track;setCurrentTrack(track);fallback.current=0;
    sourceMode.current='cors';
    el.crossOrigin='anonymous';
    el.src=driveNativeAudioSources(track)[0];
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
  // Preserve playback when a public Drive endpoint does not grant CORS.
  // Opaque sources cannot be analysed; never attach an analyser to them.
  function startOpaque(track){
    const el=audio.current;if(!el||!track)return;
    releaseBlob();sourceMode.current='opaque';fallback.current=0;
    el.removeAttribute('crossorigin');
    el.src=driveNativeAudioSources(track)[0];
    if(intent.current)play();
  }
  function handleFailure(){
    if(!eligible||!intent.current)return;
    if(blobRequest.current)return;
    const track=activeTrack.current;
    clearLoadTimer();
    const sources=driveNativeAudioSources(track);
    if(sourceMode.current==='blob'){startOpaque(track);return;}
    if(track&&fallback.current+1<sources.length){
      fallback.current++;
      if(audio.current){audio.current.src=sources[fallback.current];play();return;}
    }
    if(sourceMode.current==='cors'&&track&&fallback.current<sources.length){
      fallback.current=sources.length;
      const request=new AbortController();blobRequest.current=request;
      loadDriveAudioBlob(track,request.signal).then(blob=>{
        if(blobRequest.current!==request)return;
        blobRequest.current=null;
        if(!audio.current||activeTrack.current!==track)return;
        blobUrl.current=URL.createObjectURL(blob);
        sourceMode.current='blob';
        audio.current.crossOrigin='anonymous';
        audio.current.src=blobUrl.current;
        if(intent.current)play();
      }).catch(()=>{
        if(blobRequest.current!==request)return;
        blobRequest.current=null;
        if(intent.current)startOpaque(track);
      });
      return;
    }
    skipFailedTrack();
  }
  function skipFailedTrack(){
    if(!eligible||!intent.current)return;
    failures.current++;
    if(failures.current>=tracks.length){
      failedAll.current=true;intent.current=false;setPlaying(false);setBlocked(false);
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
    if(!eligible){intent.current=false;el.pause();releaseBlob();activeTrack.current=null;setCurrentTrack('');el.removeAttribute('src');el.load();setPlaying(false);return;}
    const currentSrc=el.getAttribute('src');
    index.current=currentSrc?tracks.findIndex(t=>t===activeTrack.current):0;
    // Keep the current source and time, even if its playlist entry was removed.
    // When it ends or Next is pressed, select from the updated list.
    if(!previouslyEligible){intent.current=config.autoplay&&!readPlaybackOff();if(intent.current)play();}
    else if(failedAll.current&&!readPlaybackOff()&&config.autoplay){failedAll.current=false;failures.current=0;intent.current=true;assign(Math.max(0,index.current));play();}
    else if(intent.current&&!currentSrc)play();
    // The persistent provider deliberately does not depend on route or user identity.
  },[eligible,config,tracks]);
  useEffect(()=>{
    if(!eligible||!blocked||off)return;
    function retry(e){
      if(e.target?.closest?.('[data-av-music-control]'))return;
      if(intent.current&&!readPlaybackOff())play();
    }
    document.addEventListener('pointerdown',retry,true);document.addEventListener('keydown',retry,true);
    return()=>{document.removeEventListener('pointerdown',retry,true);document.removeEventListener('keydown',retry,true)};
  },[eligible,blocked,off,tracks]);
  useEffect(()=>{
    if(sessionOnly)return;
    function sync(e){if(e.key!==OFF_KEY)return;const next=readOff();setOff(next);if(next){intent.current=false;setPlaying(false);audio.current?.pause();}else if(eligible){intent.current=true;failures.current=0;play();}}
    window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);
  },[eligible,tracks,sessionOnly]);
  function toggle(){
    if(!eligible)return;
    if(playing||(intent.current&&!blocked&&!audio.current?.paused)){intent.current=false;savePlaybackOff(true);setOff(true);setPlaying(false);setBlocked(false);audio.current?.pause();}
    else{failedAll.current=false;intent.current=true;savePlaybackOff(false);setOff(false);failures.current=0;if(blobRequest.current)return;if(audio.current?.error)assign(Math.max(0,index.current));play();}
  }
  function next(){if(!eligible)return;if(failedAll.current&&!readPlaybackOff()){failedAll.current=false;intent.current=true;}advance(true);}
  function previous(){
    if(!eligible)return;
    const el=audio.current;
    if(el&&el.currentTime>3){try{el.currentTime=0;return;}catch{}}
    failures.current=0;
    assign((Math.max(0,index.current)-1+tracks.length)%tracks.length);
    if(intent.current)play();
  }
  function selectTrack(position){
    if(!eligible||!Number.isInteger(position)||position<0||position>=tracks.length)return;
    failedAll.current=false;failures.current=0;intent.current=true;savePlaybackOff(false);setOff(false);setBlocked(false);
    if(activeTrack.current!==tracks[position]||audio.current?.error)assign(position);
    play();
  }
  function toggleShuffle(){
    if(!eligible||tracks.length<2)return;
    const enabled=!shuffle;
    shufflePreference.current=enabled;setShuffleOverride(enabled);
    const source=(config?.tracks||[]).filter(t=>driveAudioSource(t));
    const ordered=orderTracks(source,enabled);
    // Preserve the source and elapsed time; randomise only the remaining queue.
    const active=activeTrack.current;
    if(enabled&&active&&ordered.includes(active)){ordered.splice(ordered.indexOf(active),1);ordered.unshift(active);}
    setTracks(ordered);
  }
  const currentIndex=eligible?tracks.indexOf(currentTrack):-1;
  const playlist=eligible&&playlistRequested?tracks.map((track,i)=>({title:track===currentTrack&&trackTitle?trackTitle:(playlistTitles[track]||trackTitleCache.get(track)||''),position:i})):[];
  return <MusicContext.Provider value={{available:eligible,playing,blocked,toggle,next,count:tracks.length,trackTitle,audioRef:audio,sourceMode,previous,selectTrack,toggleShuffle,shuffle,currentIndex,playlist,requestPlaylist:()=>setPlaylistRequested(true)}}>
    {children}
    <audio ref={audio} preload="none" onPlaying={()=>{clearLoadTimer();failedAll.current=false;failures.current=0;setPlaying(true);setBlocked(false)}} onWaiting={()=>setPlaying(false)} onPause={()=>{if(!intent.current)clearLoadTimer();setPlaying(false)}} onEnded={()=>{setPlaying(false);advance()}} onError={e=>{if(e.currentTarget.error)handleFailure()}}/>
  </MusicContext.Provider>;
}
// Separate controls use ordinary button clicks for mouse, touch and keyboard.
export function GlobalDriveMusicControls({language='vi',mobile=false}){
  const music=useContext(MusicContext);
  if(!music?.available)return null;
  const vi=language!=='en';
  const playbackLabel=music.playing?(vi?'Tạm dừng nhạc':'Pause music'):(vi?'Phát nhạc':'Play music');
  const nextLabel=vi?'Bài tiếp theo':'Next track';
  return <span className={'av-drive-music-controls'+(mobile?' is-mobile':'')} data-guest-allow="public-home-navigation" data-av-music-control="true">
    <button type="button" className="av-drive-music-button av-music-playback" aria-label={playbackLabel} title={playbackLabel} aria-pressed={music.playing} onClick={()=>music.toggle()}>
      {music.playing?<Pause size={17} fill="currentColor" strokeWidth={1.6}/>:<Play size={17} fill="currentColor" strokeWidth={1.6}/>}
    </button>
    <button type="button" className="av-drive-music-button av-music-next" aria-label={nextLabel} title={nextLabel} disabled={music.count<2} onClick={()=>music.next()}>
      <SkipForward size={17} fill="currentColor" strokeWidth={1.6}/>
    </button>
  </span>;
}
