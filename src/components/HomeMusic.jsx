import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Music2,X} from 'lucide-react';
import {loadMusic,parseMusicUrl} from '../utils/homeMusicConfig.js';
import './HomeMusic.css';
const pref='av-home-music-dismissed';
function dismissed(){try{return sessionStorage.getItem(pref)==='1'}catch{return false}}
function setDismissed(value){try{sessionStorage.setItem(pref,value?'1':'0')}catch{}}
let ytPromise;
function loadYT(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(!ytPromise)ytPromise=new Promise((resolve,reject)=>{
    let script=document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if(!script){script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;document.head.appendChild(script);}
    const start=Date.now();
    const timer=setInterval(()=>{if(window.YT?.Player){clearInterval(timer);resolve(window.YT);}else if(Date.now()-start>12000){clearInterval(timer);reject(Error('YouTube API unavailable'));}},100);
  }).catch(e=>{ytPromise=null;throw e});
  return ytPromise;
}
function Player({source,config,vi}){
  const holder=useRef(null),player=useRef(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let alive=true;
    const node=document.createElement('div');
    holder.current?.appendChild(node);
    loadYT().then(YT=>{
      if(!alive)return;
      const vars={autoplay:0,controls:1,playsinline:1,origin:window.location.origin,loop:config.loop?1:0};
      if(source.playlistId){vars.listType='playlist';vars.list=source.playlistId;}
      else if(config.loop&&source.videoId)vars.playlist=source.videoId;
      player.current=new YT.Player(node,{host:'https://www.youtube-nocookie.com',width:'100%',height:'200',videoId:source.videoId||undefined,playerVars:vars,events:{
        onReady:e=>{if(!alive)return;e.target.setVolume(config.volume);if(!document.hidden)e.target.playVideo();},
        onError:()=>{if(alive)setFailed(true);}
      }});
    }).catch(()=>{if(alive)setFailed(true)});
    const onHidden=()=>{if(document.hidden)try{player.current?.pauseVideo();}catch{}};
    document.addEventListener('visibilitychange',onHidden);
    return()=>{alive=false;document.removeEventListener('visibilitychange',onHidden);try{player.current?.destroy()}catch{}player.current=null;node.remove()};
  },[source.videoId,source.playlistId,config.volume,config.loop]);
  return <><div className="av-music-video" ref={holder}/>{failed&&<p role="status">{vi?'Không thể phát video này.':'This video cannot be played.'} <a href={source.url} target="_blank" rel="noreferrer">{vi?'Mở YouTube':'Open YouTube'}</a></p>}</>;
}
export default function HomeMusic({currentUser,language='vi'}){
  const vi=language!=='en';
  const [config,setConfig]=useState(null),[open,setOpen]=useState(false);
  useEffect(()=>{let active=true;loadMusic().then(c=>{if(active)setConfig(c)}).catch(()=>{});return()=>{active=false}},[]);
  const eligible=Boolean(config?.enabled&&(config.guest||currentUser)&&parseMusicUrl(config.url));
  useEffect(()=>{if(eligible&&config.autoplay&&!dismissed()&&!document.hidden)setOpen(true);else if(!eligible)setOpen(false)},[eligible,config?.autoplay]);
  if(!eligible||typeof document==='undefined')return null;
  const source=parseMusicUrl(config.url);
  const toggle=()=>{setDismissed(open);setOpen(!open)};
  return createPortal(<aside className="av-home-music" data-guest-allow="public-home-navigation" aria-label="Augustverse Music">
    {open&&<div className="av-music-panel"><header><span><Music2 size={15}/> Augustverse Music</span><button type="button" aria-label={vi?'Dừng và đóng nhạc':'Stop and close music'} onClick={toggle}><X size={18}/></button></header><Player source={source} config={config} vi={vi}/><small>{vi?'Phát trực tiếp từ YouTube':'Streaming directly from YouTube'}</small></div>}
    <button type="button" className="av-music-toggle" onClick={toggle} aria-expanded={open}><Music2 size={15}/>{vi?'Âm nhạc':'Music'}{open?' · '+(vi?'Đóng':'Close'):''}</button>
  </aside>,document.body);
}
