import React,{lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {CalendarDays,CalendarCheck,Compass,Fish,Sprout,PawPrint,Layers,Maximize2,Minimize2,Sun,Moon,Coffee,Gift,Lock,CloudSun,ArrowLeft} from 'lucide-react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from './access.mjs';
import {dailyJourney,readWorld,saveWorld,advanceWorld,readHueWeather} from './world-model.mjs';
import {places,SceneCamera,ExploreStage,CompanionStage,CompanionPanel,GardenStage,GardenPanel,CollectionPanel,RelaxStage} from './WorldActivities.jsx';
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
 const [view,setView]=useState('explore'),[garden,setGarden]=useState(null),[expanded,setExpanded]=useState(false),[stroll,setStroll]=useState(false),[place,setPlace]=useState(null),[notice,setNotice]=useState(''),[activity,setActivity]=useState({type:'idle',serial:0}),[selected,setSelected]=useState(0);
 const journey=dailyJourney(todayEvents,loading),weather=readHueWeather();
 const closeGarden=useCallback(()=>setGarden(null),[]);
 const dispatch=useCallback(action=>setState(s=>advanceWorld(s,action)),[]);
 const completeRelax=useCallback(()=>dispatch('relax-complete'),[dispatch]);
 useEffect(()=>{if(journey.eligible&&!state.lantern)dispatch('unlock');},[journey.eligible,state.lantern,dispatch]);
 useEffect(()=>{saveWorld(key,state);},[key,state]);
 useEffect(()=>{const onFull=()=>setExpanded(document.fullscreenElement===ref.current);const esc=e=>{if(e.key==='Escape'&&!document.fullscreenElement)setExpanded(false)};document.addEventListener('fullscreenchange',onFull);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('fullscreenchange',onFull);document.removeEventListener('keydown',esc)}},[]);
 useEffect(()=>{if(!garden&&back.current){ref.current?.querySelector('.aw-nav button[aria-pressed=true]')?.focus();back.current=null}},[garden]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),2600);return()=>clearTimeout(t)},[notice]);
 useEffect(()=>{if(activity.type==='idle')return;const t=setTimeout(()=>setActivity(a=>({...a,type:'idle'})),activity.type==='rest-cat'?2700:2000);return()=>clearTimeout(t)},[activity]);
 const interact=action=>{dispatch(action);setActivity(a=>({type:typeof action==='string'?action:action.type,serial:a.serial+1}));};
 const open=(mode,e)=>{back.current=e?.currentTarget||true;setGarden(mode);setStroll(false)};
 const select=(id,e)=>{if(id==='pond'){open('observe',e);return}setView(id);setPlace(null);setStroll(false)};
 const visit=id=>{if(!places[id])return;setView('explore');setPlace(id);dispatch({type:'visit',place:id});};
 const goStroll=()=>{if(stroll){setStroll(false);setPlace(null);return}setStroll(true);visit('citadel')};
 const full=async()=>{try{if(document.fullscreenElement===ref.current)await document.exitFullscreen();else if(ref.current?.requestFullscreen)await ref.current.requestFullscreen();else setExpanded(x=>!x)}catch{setExpanded(x=>!x)}};
 const catAct=action=>{interact(action);setNotice(({pet:tr('Mèo thích được vuốt ve.','Your cat enjoys the pets.'),'feed-cat':tr('Mèo đang ăn.','Your cat is having a meal.'),'play-cat':tr('Cùng mèo chơi bóng!','Play ball with your cat!'),'rest-cat':tr('Mèo đang nghỉ ngơi.','Your cat is resting.')})[action]||'')};
 const gardenAct=action=>{interact(action);if(action.type==='harvest')setNotice(tr('Đã thêm cây vào bộ sưu tập.','Plant added to your collection.'))};
 const displayDate=new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}).format(now);
 const activePlace=view==='companion'?'pavilion':view==='builder'?'lotus':place;
 return <section ref={ref} className={'dashboard-koi-section aw-world'+(expanded?' aw-expanded':'')} aria-label="Augustophile World" data-world-night={state.night} data-world-view={view}>
  {garden?<div className="aw-live"><AppErrorBoundary compact scope="dashboard-koi-garden" label="Koi Garden"><Suspense fallback={<div className="aw-loading" role="status">{tr('Đang mở hồ cá…','Opening the pond…')}</div>}><Garden currentUser={currentUser} language={language} embedded initialAction={garden} onBack={closeGarden}/></Suspense></AppErrorBoundary></div>:<div className={'aw-scene'+(stroll?' aw-strolling':'')+(view==='relax'?' aw-relaxing':'')}>
   <img data-aw-motion className="aw-art" src={backdrop} alt="" loading="lazy" decoding="async" style={SceneCamera({place:activePlace})}/>
   <div className="aw-scrim" aria-hidden="true"/>
   {state.ornament&&<div data-aw-motion className="aw-hanging-lantern" role="img" aria-label={tr('Đèn lồng Huế đang treo','Huế lantern displayed')}><i/><b/><span/></div>}
   <header className="aw-header"><div className="aw-title"><h2>Augustophile World</h2><p>{tr('Một khoảng trời riêng','A little world of your own')}</p></div><div className="aw-header-actions"><div className="aw-glass aw-date"><CalendarDays size={20}/><span>{displayDate}</span>{weather&&<span className="aw-weather"><CloudSun size={18}/>{weather.temp}°C · Huế</span>}</div><button type="button" className="aw-glass aw-square" aria-label={expanded?tr('Thu nhỏ','Exit fullscreen'):tr('Toàn màn hình','Fullscreen')} onClick={full}>{expanded?<Minimize2/>:<Maximize2/>}</button></div></header>
   <div className="aw-middle">
    <nav className="aw-glass aw-nav" aria-label={tr('Khám phá thế giới','Explore the world')}>{options.map(([id,Icon,viText,enText])=><button type="button" key={id} aria-pressed={view===id} onClick={e=>select(id,e)}><Icon/><span>{tr(viText,enText)}</span></button>)}</nav>
    <div className="aw-center">
      {view==='companion'?<CompanionStage action={activity.type} serial={activity.serial} tr={tr} pet={()=>catAct('pet')}/>:view==='builder'?<GardenStage state={state} selected={selected} select={setSelected} vi={vi} tr={tr} action={activity.type} serial={activity.serial}/>:view==='relax'?<RelaxStage tr={tr} complete={completeRelax} exit={()=>select('explore')}/>:view==='collection'?<div className="aw-glass aw-collection-stage"><Gift/><strong>{tr('Bộ sưu tập cá nhân','Personal collection')}</strong><span>{state.visits.length}/4 {tr('điểm tham quan','landmarks')} · {state.harvest.lotus+state.harvest.bamboo} {tr('cây đã thu hoạch','plants harvested')}</span><span>{state.relaxation} {tr('phiên thư giãn','relaxation sessions')}</span></div>:<ExploreStage place={place} visit={visit} tr={tr} vi={vi} state={state} stroll={stroll}/>}
    </div>
    <aside className="aw-glass aw-card" aria-live="polite">
     {view==='companion'?<><h3><PawPrint/>{tr('Bạn đồng hành','Companion')}</h3><CompanionPanel state={state} act={catAct} tr={tr} open={open}/></>:view==='builder'?<><h3><Sprout/>{tr('Khu vườn của bạn','Your garden')}</h3><GardenPanel state={state} selected={selected} dispatch={gardenAct} vi={vi} tr={tr} open={open}/></>:view==='collection'?<><h3><Layers/>{tr('Bộ sưu tập','Collection')}</h3><CollectionPanel state={state} tr={tr} vi={vi} dispatch={dispatch} open={open}/></>:view==='relax'?<><h3><Coffee/>{tr('Thư giãn','Relax')}</h3><p>{tr('Dành một khoảng thời gian yên tĩnh cho riêng mình.','Take a quiet moment for yourself.')}</p><button className="aw-mini" onClick={e=>open('zen',e)}>{tr('Thiền bên hồ cá','Koi pond Zen')}</button></>:<><h3><CalendarCheck/>{tr('Hành trình hôm nay','Today’s journey')}</h3><p>{journey.loading?tr('Đang cập nhật lịch…','Updating schedule…'):journey.total?tr('Tiến độ hoàn thành nhiệm vụ','Task completion progress'):tr('Hôm nay chưa có nhiệm vụ','No tasks scheduled today')}</p><div className="aw-progress"><progress max={journey.total||1} value={journey.done} aria-label={tr('Tiến độ hoàn thành','Completion progress')}/><span>{journey.done}/{journey.total} {tr('nhiệm vụ','tasks')}</span></div><button type="button" className="aw-reward" onClick={()=>select('collection')}>{state.lantern?<Gift/>:<Lock/>}<span>{state.lantern?tr('Đã mở khóa đèn lồng','Lantern unlocked'):tr('Mở khóa đèn lồng','Unlock a lantern')}</span></button></>}
    </aside>
   </div>
   <footer className="aw-footer"><div className="aw-footer-spacer"/><nav className="aw-glass aw-tools" aria-label={tr('Điều khiển thế giới','World controls')}>
    <button type="button" onClick={e=>open('feed',e)}><Fish/>{tr('Cho cá ăn','Feed koi')}</button><button type="button" aria-pressed={stroll} onClick={goStroll}><Sprout/>{stroll?tr('Về khám phá','Explore'):tr('Dạo vườn','Stroll')}</button><button type="button" onClick={()=>select('companion')}><PawPrint/>{tr('Chăm sóc','Care')}</button><button type="button" onClick={()=>select('relax')}><Coffee/>{tr('Thư giãn','Relax')}</button>
   </nav><div className="aw-glass aw-daynight" role="group" aria-label={tr('Ánh sáng','Lighting')}><button type="button" aria-label={tr('Ban ngày','Day')} aria-pressed={!state.night} onClick={()=>dispatch('day')}><Sun/></button><button type="button" aria-label={tr('Ban đêm','Night')} aria-pressed={state.night} onClick={()=>dispatch('night')}><Moon/></button></div></footer>
   {notice&&<div className="aw-notice aw-glass" role="status">{notice}</div>}
  </div>}
 </section>;
}
