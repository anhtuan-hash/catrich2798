import React,{lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {CalendarDays,CalendarCheck,Compass,Fish,Sprout,PawPrint,Layers,MapPin,Maximize2,Minimize2,Sun,Moon,Coffee,Heart,Gift,Lock,CloudSun} from 'lucide-react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from './access.mjs';
import {dailyJourney,readWorld,saveWorld,advanceWorld,readHueWeather} from './world-model.mjs';
import './augustophile-world.css';
const Garden=lazy(()=>import('./Garden.jsx'));
const backdrop=new URL('./assets/augustophile-world.webp',import.meta.url).href;
const options=[['explore',Compass,'Khám phá','Explore'],['pond',Fish,'Hồ cá Koi','Koi pond'],['builder',Sprout,'Khu vườn','Garden'],['companion',PawPrint,'Bạn đồng hành','Companion'],['collection',Layers,'Bộ sưu tập','Collection']];
export default function AugustophileWorld(props){
 if(!canUseKoiGarden(props.currentUser)||props.currentUser?.approved!==true)return null;
 return <World key={props.currentUser.id} {...props}/>;
}
function World({currentUser,language='vi',todayEvents=[],now=new Date(),loading=false}){
 const vi=language!=='en',tr=(a,b)=>vi?a:b,ref=useRef(null),back=useRef(null),key='augustophile-world-v1:'+currentUser.id;
 const [state,setState]=useState(()=>readWorld(key));
 const [view,setView]=useState('explore'),[garden,setGarden]=useState(null),[expanded,setExpanded]=useState(false),[quiet,setQuiet]=useState(false),[notice,setNotice]=useState('');
 const journey=dailyJourney(todayEvents,loading);
 const weather=readHueWeather();
 const closeGarden=useCallback(()=>setGarden(null),[]);
 const unlocked=state.lantern||journey.eligible;
 useEffect(()=>{if(journey.eligible&&!state.lantern)setState(s=>advanceWorld(s,'unlock'));},[journey.eligible,state.lantern]);
 useEffect(()=>{saveWorld(key,state);},[key,state]);
 useEffect(()=>{const onFull=()=>setExpanded(document.fullscreenElement===ref.current);const esc=e=>{if(e.key==='Escape'&&!document.fullscreenElement)setExpanded(false)};document.addEventListener('fullscreenchange',onFull);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('fullscreenchange',onFull);document.removeEventListener('keydown',esc)}},[]);
 useEffect(()=>{if(!garden&&back.current){back.current.focus();back.current=null}},[garden]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),3000);return()=>clearTimeout(t)},[notice]);
 const open=(mode,e)=>{back.current=e?.currentTarget||null;setGarden(mode);setQuiet(false)};
 const select=(id,e)=>{if(id==='pond'||id==='builder'){open(id==='pond'?'observe':'builder',e);return}setView(id);setQuiet(false)};
 const full=async()=>{try{if(document.fullscreenElement===ref.current)await document.exitFullscreen();else if(ref.current?.requestFullscreen)await ref.current.requestFullscreen();else setExpanded(x=>!x)}catch{setExpanded(x=>!x)}};
 const pet=()=>{setState(s=>advanceWorld(s,'pet'));setNotice(tr('Một chút yêu thương cho bạn đồng hành.','A little affection for your companion.'))};
 const displayDate=new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}).format(now);
 return <section ref={ref} className={'dashboard-koi-section aw-world'+(expanded?' aw-expanded':'')} aria-label="Augustophile World" data-world-night={state.night}>
  {garden?<div className="aw-live"><AppErrorBoundary compact scope="dashboard-koi-garden" label="Koi Garden"><Suspense fallback={<div className="aw-loading" role="status">{tr('Đang mở hồ cá…','Opening the pond…')}</div>}><Garden currentUser={currentUser} language={language} embedded initialAction={garden} onBack={closeGarden}/></Suspense></AppErrorBoundary></div>:<div className={'aw-scene'+(quiet?' aw-quiet':'')}>
   <img className="aw-art" src={backdrop} alt="" loading="lazy" decoding="async"/>
   <div className="aw-scrim" aria-hidden="true"/>
   <header className="aw-header"><div className="aw-title"><h2>Augustophile World</h2><p>{tr('Một khoảng trời riêng','A little world of your own')}</p></div><div className="aw-header-actions"><div className="aw-glass aw-date"><CalendarDays size={20}/><span>{displayDate}</span>{weather&&<span className="aw-weather"><CloudSun size={18}/>{weather.temp}°C · Huế</span>}</div><button type="button" className="aw-glass aw-square" aria-label={expanded?tr('Thu nhỏ','Exit fullscreen'):tr('Toàn màn hình','Fullscreen')} onClick={full}>{expanded?<Minimize2/>:<Maximize2/>}</button></div></header>
   <div className="aw-middle">
    {!quiet&&<nav className="aw-glass aw-nav" aria-label={tr('Khám phá thế giới','Explore the world')}>{options.map(([id,Icon,viText,enText])=><button type="button" key={id} aria-pressed={view===id} onClick={e=>select(id,e)}><Icon/><span>{tr(viText,enText)}</span></button>)}</nav>}
    <div className="aw-center">{!quiet&&<button type="button" className="aw-pin" onClick={()=>{setView('explore');setQuiet(true)}}><MapPin size={15}/>{tr('Tiểu kinh thành','Little imperial city')}</button>}</div>
    {!quiet&&<aside className="aw-glass aw-card" aria-live="polite">
     {view==='companion'?<><h3><PawPrint/>{tr('Bạn đồng hành','Companion')}</h3><p>{tr('Mèo nhỏ bên hiên vườn','A little cat on the veranda')}</p><div className="aw-companion"><Heart size={18}/><span>{state.pets} {tr('lần vuốt ve','gentle pets')}</span></div><button type="button" className="aw-mini" onClick={pet}>{tr('Vuốt ve','Pet gently')}</button><button type="button" className="aw-mini" onClick={e=>open('companion',e)}>{tr('Cá đồng hành','Koi companion')}</button></>:view==='collection'?<><h3><Layers/>{tr('Bộ sưu tập','Collection')}</h3><p>{tr('Vật phẩm mở khóa từ lịch làm việc thực tế.','Collectibles unlocked by real work progress.')}</p><div className="aw-reward">{unlocked?<Gift/>:<Lock/>}<span>{tr('Đèn lồng Huế','Huế lantern')}<small>{unlocked?tr('Đã mở khóa','Unlocked'):tr('Hoàn thành mọi nhiệm vụ trong ngày','Complete all tasks in a day')}</small></span></div><button type="button" className="aw-mini" onClick={e=>open('fish-list',e)}>{tr('Xem bộ sưu tập cá','See koi collection')}</button></>:<><h3><CalendarCheck/>{tr('Hành trình hôm nay','Today’s journey')}</h3><p>{journey.loading?tr('Đang cập nhật lịch…','Updating schedule…'):journey.total?tr('Tiến độ hoàn thành nhiệm vụ','Task completion progress'):tr('Hôm nay chưa có nhiệm vụ','No tasks scheduled today')}</p><div className="aw-progress"><progress max={journey.total||1} value={journey.done} aria-label={tr('Tiến độ hoàn thành','Completion progress')}/><span>{journey.done}/{journey.total} {tr('nhiệm vụ','tasks')}</span></div><button type="button" className="aw-reward" onClick={()=>setView('collection')}>{unlocked?<Gift/>:<Lock/>}<span>{unlocked?tr('Đã mở khóa đèn lồng','Lantern unlocked'):tr('Mở khóa đèn lồng','Unlock a lantern')}</span></button></>}
    </aside>}
   </div>
   <footer className="aw-footer"><div className="aw-footer-spacer"/><nav className="aw-glass aw-tools" aria-label={tr('Điều khiển thế giới','World controls')}>
    <button type="button" onClick={e=>open('feed',e)}><Fish/>{tr('Cho cá ăn','Feed koi')}</button><button type="button" aria-pressed={quiet} onClick={()=>{setQuiet(q=>!q);setView('explore')}}><Sprout/>{quiet?tr('Về khám phá','Explore'):tr('Dạo vườn','Stroll')}</button><button type="button" onClick={()=>{setView('companion');setQuiet(false)}}><PawPrint/>{tr('Chăm sóc','Care')}</button><button type="button" onClick={e=>open('zen',e)}><Coffee/>{tr('Thư giãn','Relax')}</button>
   </nav><div className="aw-glass aw-daynight" role="group" aria-label={tr('Ánh sáng','Lighting')}><button type="button" aria-label={tr('Ban ngày','Day')} aria-pressed={!state.night} onClick={()=>setState(s=>advanceWorld(s,'day'))}><Sun/></button><button type="button" aria-label={tr('Ban đêm','Night')} aria-pressed={state.night} onClick={()=>setState(s=>advanceWorld(s,'night'))}><Moon/></button></div></footer>
   {notice&&<div className="aw-notice aw-glass" role="status">{notice}</div>}
  </div>}
 </section>;
}
