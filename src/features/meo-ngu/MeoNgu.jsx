import React,{useEffect,useRef,useState} from 'react';
import {Heart,PawPrint,Utensils,Gamepad2,Layers,Gift,X} from 'lucide-react';
import LivingCat from './LivingCat.jsx';
import './living-cat.css';
import {readCat,writeCat,updateCat,routine,hueHour,PLACES,GIFTS} from './model.mjs';
const ART='/meo-ngu-living/';
const placeNames={veranda:['Hiên nhà rường','Huế veranda'],tea:['Trà thất','Tea room'],pond:['Bên hồ Koi','Koi pond'],rain:['Mưa Huế','Huế rain']};
const giftNames={lotus:['Hoa sen','Lotus'],leaf:['Lá vườn','Garden leaf'],porcelain:['Chén sứ','Porcelain cup'],lantern:['Đèn lồng','Lantern']};
const giftIcons={lotus:'🪷',leaf:'🍃',porcelain:'🍵',lantern:'🏮'};
const moods={sleep:['Đang ngủ ngon','Sleeping peacefully'],sun:['Đang sưởi nắng','Basking in the sun'],nap:['Đang nghỉ trưa','Taking a nap'],curious:['Đang ngắm vườn','Watching the garden'],evening:['Đang thư giãn','Relaxing']};
const actions={walk:['Đang đi dạo','Walking through the garden'],pet:['Đang lim dim vì thích','Enjoying your pets'],feed:['Đang thưởng thức bữa ăn','Enjoying a meal'],play:['Đang chơi cùng bạn','Playing with you']};
const safeStore={getItem:k=>{try{return localStorage.getItem(k)}catch{return null}},setItem:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
export default function MeoNgu({currentUser,language='vi'}){
 const en=language==='en',tr=(vi,enText)=>en?enText:vi,key='brian-meo-ngu-v1:'+currentUser.id;
 const [state,setState]=useState(()=>readCat(safeStore,key)),[scene,setScene]=useState(state.place),[previous,setPrevious]=useState(null),[panel,setPanel]=useState(''),[reaction,setReaction]=useState(''),[notice,setNotice]=useState(''),[hour,setHour]=useState(()=>hueHour()),[visible,setVisible]=useState(false);
 const cat=useRef(null),region=useRef(null),trigger=useRef(null),close=useRef(null),timer=useRef(null),transition=useRef(null),request=useRef(0),last=useRef(0);
 useEffect(()=>{setState(s=>updateCat(s,{type:'visit'}));const clock=setInterval(()=>setHour(hueHour()),60000);return()=>{clearInterval(clock);clearTimeout(timer.current);clearTimeout(transition.current);request.current++}},[]);
 useEffect(()=>{writeCat(safeStore,key,state)},[key,state]);
 useEffect(()=>{const el=region.current;if(!el)return;let on=true;const update=()=>setVisible(on&&!document.hidden);const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(e=>{on=e[0].isIntersecting;update()}):null;observer?.observe(el);document.addEventListener('visibilitychange',update);update();return()=>{observer?.disconnect();document.removeEventListener('visibilitychange',update)}},[]);
 useEffect(()=>{if(panel)close.current?.focus()},[panel]);
 const dismiss=()=>{setPanel('');trigger.current?.focus()};
 function pick(place){if(place===scene){dismiss();return}const id=++request.current;const img=new Image();img.onload=()=>{if(id!==request.current)return;setPrevious(scene);setScene(place);setState(s=>updateCat(s,{type:'place',place}));clearTimeout(transition.current);transition.current=setTimeout(()=>setPrevious(null),850);dismiss()};img.onerror=()=>{if(id===request.current)setNotice(tr('Không tải được không gian. Hãy thử lại.','Could not load the scene. Try again.'))};img.src=ART+place+'.webp'}
 function act(type){const now=Date.now();if(now-last.current<350)return;last.current=now;setNotice('');cat.current?.act(type)}
 function complete(type){if(['pet','feed','play'].includes(type))setState(s=>updateCat(s,{type},Date.now()))}
 const status=(actions[reaction]||moods[routine(hour)])[en?1:0];
 const toggle=(value,e)=>{if(panel===value){dismiss();return}trigger.current=e.currentTarget;setPanel(value)};
 return <div ref={region} className="mn-card" data-scene={scene} data-reaction={reaction||'idle'} data-renderer="living-sprite" data-active={visible?'true':'false'} data-night={hour>=19||hour<6?'true':'false'} onKeyDown={e=>{if(e.key==='Escape'&&panel){e.stopPropagation();dismiss()}}}>
 <div className="mn-art" aria-hidden="true">{previous&&<img className="mn-picture mn-previous" src={ART+previous+'.webp'} alt="" draggable="false"/>}<img key={scene} className={'mn-picture'+(previous?' mn-enter':'')} src={ART+scene+'.webp'} alt="" decoding="async" draggable="false"/><div className="mn-grade"/><div className="mn-shade"/></div>
 <LivingCat ref={cat} active={visible} scene={scene} onPet={()=>act('pet')} onStatus={p=>setReaction(p==='idle'?'':p)} onComplete={complete} language={language}/>
 <span className="mn-living-hint">{tr('Chạm mặt sân để gọi mèo','Tap the ground to call the cat')}</span>
 <div className="mn-top"><button type="button" className="mn-pill mn-gift" onClick={e=>toggle('gifts',e)} aria-expanded={panel==='gifts'} aria-label={tr('Bộ sưu tập quà','Gift collection')}><Gift size={17}/>{state.gifts.length>0&&<span>{state.gifts.length}</span>}</button><button type="button" className="mn-pill" onClick={e=>toggle('places',e)} aria-expanded={panel==='places'}><Layers size={17}/><span>{tr('Không gian','Spaces')}</span></button></div>
 <div className="mn-copy"><h2>{en?'Imperial Cat':'Mèo Ngự'}</h2><p className="mn-status" role="status">{notice||status}</p><div className="mn-bond"><Heart size={16}/><span>{tr('Thân thiết','Bond')}</span><progress value={state.bond} max="100" aria-label={tr('Mức thân thiết','Bond level')}/><span className="mn-bond-value">{state.bond}%</span></div></div>
 <div className="mn-actions" aria-label={tr('Tương tác với mèo','Interact with the cat')}><button type="button" className="mn-pill" data-act="pet" onClick={()=>act('pet')} aria-pressed={reaction==='pet'}><PawPrint size={17}/><span>{tr('Vuốt ve','Pet')}</span></button><button type="button" className="mn-pill" data-act="feed" onClick={()=>act('feed')} aria-pressed={reaction==='feed'}><Utensils size={17}/><span>{tr('Cho ăn','Feed')}</span></button><button type="button" className="mn-pill" data-act="play" onClick={()=>act('play')} aria-pressed={reaction==='play'}><Gamepad2 size={17}/><span>{tr('Chơi cùng','Play')}</span></button></div>
 {panel&&<aside className="mn-panel" aria-label={panel==='places'?tr('Chọn không gian','Choose a space'):tr('Bộ sưu tập','Collection')}><div className="mn-panel-title"><h3>{panel==='places'?tr('Không gian','Spaces'):tr('Quà của Mèo Ngự','Gifts from your cat')}</h3><button ref={close} type="button" className="mn-close" onClick={dismiss} aria-label={tr('Đóng','Close')}><X size={19}/></button></div>
 {panel==='places'?<div className="mn-places">{PLACES.map(p=><button type="button" key={p} data-place={p} aria-pressed={scene===p} onClick={()=>pick(p)}><img src={ART+p+'.webp'} alt="" loading="lazy"/><span>{placeNames[p][en?1:0]}</span></button>)}</div>:<><div className="mn-gifts">{GIFTS.map(g=><div key={g} data-unlocked={state.gifts.includes(g)}><span aria-hidden="true">{state.gifts.includes(g)?giftIcons[g]:'·'}</span><small>{giftNames[g][en?1:0]}</small></div>)}</div><p>{tr('Cứ mỗi 5 lần tương tác, mèo tặng bạn một món quà mới.','Every 5 interactions unlock a new gift.')}</p><p>{state.pets} {tr('lần vuốt ve','pets')} · {state.meals} {tr('bữa ăn','meals')} · {state.plays} {tr('lần chơi','playtimes')}</p></>}
 </aside>}
 </div>
}

