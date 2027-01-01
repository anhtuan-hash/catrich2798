import React,{lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {Fish,Sprout,Maximize2,Minimize2,Sun,Moon,Coffee,Gift,CloudSun,Footprints,Flower2,Droplets,Scissors,MousePointer2,X,ChevronLeft,ChevronRight} from 'lucide-react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from './access.mjs';
import {signal,rare} from '../hidden-heritage/model.mjs';
import {hueTime} from '../hidden-heritage/interactions.mjs';
import {dailyJourney,readWorld,saveWorld,advanceWorld,readHueWeather} from './world-model.mjs';
import {createLiving,readLiving,saveLiving,stepLiving,addRipple,plantAt,plantHit,waterPlant,harvestPlant,onWater,clamp} from './living-model.mjs';
import {loadLivingArt,renderLiving} from './living-renderer.mjs';
import './living-world.css';
const Garden=lazy(()=>import('./Garden.jsx'));
export default function AugustophileWorld(props){
 if(!canUseKoiGarden(props.currentUser)||props.currentUser?.approved!==true)return null;
 return <World key={props.currentUser.id} {...props}/>;
}
function World({currentUser,language='vi',todayEvents=[],now=new Date(),loading=false}){
 const vi=language!=='en',tr=(a,b)=>vi?a:b,key='augustophile-world-v1:'+currentUser.id,lk='augustophile-living-v1:'+currentUser.id;
 const [state,setState]=useState(()=>readWorld(key)),[garden,setGarden]=useState(null),[mode,setMode]=useState('walk'),[expanded,setExpanded]=useState(false),[collection,setCollection]=useState(false),[zen,setZen]=useState(false),[notice,setNotice]=useState(''),[ready,setReady]=useState(false),[failed,setFailed]=useState(false),[snapshot,setSnapshot]=useState({plants:0}),[selected,setSelected]=useState(null),[focused,setFocused]=useState(null);
 const ref=useRef(null),canvas=useRef(null),sim=useRef(null),projection=useRef(null),camera=useRef(.5),manualCamera=useRef(0),live=useRef(null),gesture=useRef(null),returnFocus=useRef(null),zenStart=useRef(null);
 if(!sim.current)sim.current=createLiving(readLiving(globalThis.localStorage,lk,state));
 const journey=dailyJourney(todayEvents,loading),weather=readHueWeather();
 const heritageVisits=useRef({pavilion:0,bridge:0,nightSeen:false,rainbowAt:0});
 live.current={state,selected,mode,zen,vi,focused};
 const say=useCallback((a,b)=>setNotice(vi?a:b),[vi]);
 const dispatch=useCallback(a=>setState(s=>advanceWorld(s,a)),[]);
 const closeGarden=useCallback(()=>{setGarden(null);setReady(false);setFailed(false)},[]);
 useEffect(()=>{if(!garden&&returnFocus.current){returnFocus.current=null;setTimeout(()=>canvas.current?.focus(),0)}},[garden]);
 useEffect(()=>{if(journey.eligible&&!state.lantern)dispatch('unlock')},[journey.eligible,state.lantern,dispatch]);
 useEffect(()=>{saveWorld(key,state)},[state,key]);
 useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(''),3300);return()=>clearTimeout(id)},[notice]);
 useEffect(()=>{const f=()=>setExpanded(document.fullscreenElement===ref.current);document.addEventListener('fullscreenchange',f);return()=>document.removeEventListener('fullscreenchange',f)},[]);
 useEffect(()=>{
  if(garden)return;const c=canvas.current;if(!c)return;
  let alive=true,art,raf=0,last=0,lastUI=0,lastSave=0,visible=true,w=1,h=1,dpr=1,zoom=1;
  const ctx=c.getContext('2d',{alpha:false});if(!ctx){setFailed(true);return}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const resize=()=>{const b=c.getBoundingClientRect();w=Math.max(1,b.width);h=Math.max(1,b.height);dpr=Math.min(devicePixelRatio||1,1.5);c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)};
  const ro=new ResizeObserver(resize);ro.observe(c);resize();
  const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;last=0;if(visible&&!document.hidden&&art&&!raf)raf=requestAnimationFrame(frame)},{rootMargin:'100px'});io.observe(c);
  const pause=()=>{last=0;if(!document.hidden&&visible&&art&&!raf)raf=requestAnimationFrame(frame)};document.addEventListener('visibilitychange',pause);
  function frame(t){
   raf=0;if(!alive||!art||!visible||document.hidden)return;
   const s=sim.current,L=live.current,dt=last?Math.min((t-last)/1000,.12):0;last=t;
   stepLiving(s,dt,Date.now());
   const target=L.focused?.x??(Date.now()<=manualCamera.current?camera.current:.5);zoom+=( (L.focused?1.35:1)-zoom)*Math.min(1,dt*4);
   camera.current+= (target-camera.current)*Math.min(1,dt*3);
   ctx.setTransform(dpr,0,0,dpr,0,0);
   projection.current=renderLiving(ctx,art,s,w,h,{camera:camera.current,zoom,night:L.state.night,reduced:reduce.matches,selectedPlant:L.selected,lantern:L.state.ornament});
   for(const ev of s.events.splice(0)){
    if(ev.type==='harvest'){if(rare(Math.random,.04))signal('artifact');setState(old=>({...old,harvest:{...old.harvest,[ev.kind]:Math.min(Number.MAX_SAFE_INTEGER,old.harvest[ev.kind]+1)}}));say('Đã thu hoạch cây.','Plant harvested.')}
   }
   if(s.dirty||t-lastSave>3500){saveLiving(globalThis.localStorage,lk,s);s.dirty=false;lastSave=t}
   if(t-lastUI>180){lastUI=t;setSnapshot({plants:s.plants.length,selected:s.plants.find(p=>p.id===L.selected)?.stage});
    // Diagnostic state is derived from the actual simulation, not independent UI counters.
    const p=projection.current;Object.assign(c.dataset,{plantCount:String(s.plants.length),fishX:s.fish[0].x.toFixed(4),projectionLeft:String(p.left),projectionTop:String(p.top),projectionWidth:String(p.cw),projectionHeight:String(p.ch),rippleCount:String(s.ripples.length)});
   }
   raf=requestAnimationFrame(frame);
  }
  loadLivingArt().then(a=>{if(!alive)return;art=a;setReady(true);raf=requestAnimationFrame(frame)}).catch(()=>alive&&setFailed(true));
  return()=>{alive=false;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',pause);saveLiving(globalThis.localStorage,lk,sim.current);projection.current=null};
 },[garden,lk,dispatch,say]);
 const choose=m=>{setMode(m);setSelected(null);setFocused(null);setNotice('')};
 const interact=(x,y)=>{
  const s=sim.current;
  if(mode==='walk'){
   if(onWater(x,y)){addRipple(s,x,y);if(state.night&&!heritageVisits.current.nightSeen&&hueTime(new Date()).hour>=18){heritageVisits.current.nightSeen=true;signal('fireflies')}return}
   const landmark=x>.76&&y<.70?{id:'pavilion',x:.84,vi:'Thủy tạ',en:'Pavilion'}:x>.08&&x<.35&&y>.36&&y<.60?{id:'bridge',x:.22,vi:'Cầu đá',en:'Stone bridge'}:x>.39&&x<.68&&y>.24&&y<.60?{id:'citadel',x:.54,vi:'Tiểu kinh thành',en:'Little imperial city'}:x<.20&&y>.56&&y<.75?{id:'lotus',x:.14,vi:'Vườn sen',en:'Lotus garden'}:null;
   if(landmark){setFocused(landmark);dispatch({type:'visit',place:landmark.id});say(landmark.vi,landmark.en);const h=heritageVisits.current;if(landmark.id==='pavilion'&&++h.pavilion===3)signal('cat-letter');if(landmark.id==='bridge'&&++h.bridge===4)signal('cats');return}
   say('Chạm vào di tích hoặc mặt hồ.','Tap a landmark or the pond.');return;
  }
  if(mode==='lotus'||mode==='bamboo'){const p=plantAt(s,mode,x,y);if(!p)return say('Chọn vị trí trống phù hợp: sen dưới hồ, trúc trên bờ.','Choose an empty spot: lotus in water, bamboo on land.');setSelected(p.id);choose('water');setSelected(p.id);say('Cây đã được trồng. Chạm cây để tưới.','Planted. Tap the plant to water it.');return}
  const p=plantHit(s,x,y);if(!p)return say('Chạm vào cây bạn đã trồng.','Tap a plant you planted.');setSelected(p.id);
  if(mode==='water'){if(waterPlant(s,p)){if(p.kind==='lotus'&&rare(Math.random,.04))signal('lotus');else if(!state.night&&Date.now()-heritageVisits.current.rainbowAt>60000&&rare(Math.random,.06)){heritageVisits.current.rainbowAt=Date.now();signal('rainbow')}say('Cây đang lớn lên.','Your plant is growing.');}else say(p.stage>=3?'Cây đã trưởng thành.':'Cây đang hấp thụ nước.',p.stage>=3?'Ready to harvest.':'Already growing.')}
  if(mode==='harvest'){if(harvestPlant(s,p))setSelected(null);else say('Cây chưa trưởng thành.','This plant is not mature yet.')}
 };
 const pointerDown=e=>{if(!projection.current)return;const b=e.currentTarget.getBoundingClientRect();gesture.current={x:e.clientX,y:e.clientY,camera:camera.current,rect:b};e.currentTarget.setPointerCapture?.(e.pointerId)};
 const pointerMove=e=>{const g=gesture.current,p=projection.current;if(!g||!p)return;if(mode==='walk'&&Math.abs(e.clientX-g.x)>10&&p.cw>p.w){setFocused(null);camera.current=clamp(g.camera-(e.clientX-g.x)/p.cw,p.w/(2*p.cw),1-p.w/(2*p.cw));manualCamera.current=Date.now()+7000;g.drag=true}};
 const pointerUp=e=>{const g=gesture.current;gesture.current=null;if(!g||g.drag||!projection.current)return;const p=projection.current.unpoint(e.clientX-g.rect.left,e.clientY-g.rect.top);interact(p.x,p.y)};
 const pan=dir=>{setFocused(null);const p=projection.current;if(p){camera.current=clamp(camera.current+dir*.17,p.w/(2*p.cw),1-p.w/(2*p.cw));manualCamera.current=Date.now()+7000}};
 const open=m=>{returnFocus.current=true;setGarden(m);setZen(false);setCollection(false)};
 const full=async()=>{try{if(document.fullscreenElement===ref.current)await document.exitFullscreen();else if(ref.current?.requestFullscreen)await ref.current.requestFullscreen();else setExpanded(x=>!x)}catch{setExpanded(x=>!x)}};
 const toggleZen=()=>{if(zen){if(Date.now()-zenStart.current>=60000)dispatch('relax-complete');setZen(false)}else{zenStart.current=Date.now();setCollection(false);setZen(true);choose('walk')}};
 const tools=[['walk',Footprints,tr('Dạo vườn','Walk')],['lotus',Flower2,tr('Trồng sen','Plant lotus')],['bamboo',Sprout,tr('Trồng trúc','Plant bamboo')],['water',Droplets,tr('Tưới nước','Water')],['harvest',Scissors,tr('Thu hoạch','Harvest')]];
 const hint={walk:tr('Chạm mặt hồ hoặc di tích để khám phá', 'Tap the pond or a landmark to explore'),lotus:tr('Chạm mặt hồ để trồng sen','Tap the pond to plant lotus'),bamboo:tr('Chạm lối đá để trồng trúc','Tap the path to plant bamboo'),water:tr('Chạm cây để tưới và chờ cây lớn','Tap a plant to water and watch it grow'),harvest:tr('Chạm cây trưởng thành để thu hoạch','Tap a mature plant to harvest')};
 return <section ref={ref} className={'dashboard-koi-section aw-world lw-world'+(expanded?' lw-expanded':'')} aria-label="Augustophile World" data-world-night={state.night} data-world-view={mode}>
 {garden?<div className="lw-live"><AppErrorBoundary compact scope="dashboard-koi-garden" label="Koi Garden"><Suspense fallback={<div className="lw-load" role="status">{tr('Đang mở hồ cá…','Opening the pond…')}</div>}><Garden currentUser={currentUser} language={language} embedded initialAction={garden} onBack={closeGarden}/></Suspense></AppErrorBoundary></div>:
 <div className={'lw-scene'+(zen?' lw-zen':'')} data-ready={ready}>
 <canvas ref={canvas} className="lw-canvas" tabIndex={0} aria-label={tr('Khu vườn tương tác. Dùng phím trái phải để di chuyển góc nhìn.','Interactive garden. Use left/right to pan.')} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={()=>gesture.current=null} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();pan(e.key==='ArrowLeft'?-1:1)}}}/>
 {!ready&&<div className="lw-load" role="status">{failed?tr('Không tải được cảnh. Bạn vẫn có thể mở hồ Koi.','Scene unavailable. You can still open Koi Garden.'):tr('Đang mở khu vườn…','Opening the garden…')}</div>}
 <header className="lw-top"><div className="lw-heading"><h2>Augustophile World</h2><p>{tr('Tiểu kinh thành · Huế','Little imperial city · Huế')}</p></div><div className="lw-top-tools lw-glass">{weather&&<span className="lw-weather"><CloudSun size={17}/>{weather.temp}°C · Huế</span>}<button aria-label={tr('Ban ngày','Day')} aria-pressed={!state.night} onClick={()=>dispatch('day')}><Sun/></button><button aria-label={tr('Ban đêm','Night')} aria-pressed={state.night} onClick={()=>dispatch('night')}><Moon/></button><button aria-label={expanded?tr('Thu nhỏ','Exit fullscreen'):tr('Toàn màn hình','Fullscreen')} onClick={full}>{expanded?<Minimize2/>:<Maximize2/>}</button></div></header>
 {!zen&&<>{focused&&<button className="lw-focus-exit lw-glass" onClick={()=>setFocused(null)}><X/>{tr('Về toàn cảnh','Back to panorama')}</button>}<div className="lw-pans"><button className="lw-glass" aria-label={tr('Xem bên trái','View left')} onClick={()=>pan(-1)}><ChevronLeft/></button><button className="lw-glass" aria-label={tr('Xem bên phải','View right')} onClick={()=>pan(1)}><ChevronRight/></button></div>
 <aside className="lw-status lw-glass"><Sprout size={18}/><span>{snapshot.plants} {tr('cây trong vườn','plants growing')}</span><button aria-label={tr('Bộ sưu tập','Collection')} aria-expanded={collection} onClick={()=>setCollection(x=>!x)}><Gift size={18}/></button></aside>
 {collection&&<aside className="lw-collection lw-glass"><button className="lw-close" aria-label={tr('Đóng','Close')} onClick={()=>setCollection(false)}><X/></button><h3>{tr('Bộ sưu tập','Collection')}</h3><p>{state.harvest.lotus+state.harvest.bamboo} {tr('cây đã thu hoạch','plants harvested')} · {snapshot.plants} {tr('cây trong vườn','growing')}</p><p>{state.relaxation} {tr('phiên thư giãn','relaxation sessions')} · {state.visits.length}/4 {tr('di tích','landmarks')}</p><p>{journey.done}/{journey.total} {tr('nhiệm vụ hôm nay','tasks today')} · {state.lantern?tr('Đã mở khóa đèn lồng','Lantern unlocked'):tr('Chưa mở khóa đèn lồng','Lantern locked')}</p>{state.lantern&&<button onClick={()=>dispatch('ornament')}>{state.ornament?tr('Cất đèn lồng','Remove lantern'):tr('Treo đèn lồng','Hang lantern')}</button>}</aside>}
 <div className="lw-controls"><div className="lw-hint" role="status"><MousePointer2 size={14}/>{notice||hint[mode]}</div><nav className="lw-dock lw-glass" aria-label={tr('Điều khiển thế giới','World controls')}>
 {tools.map(([id,Icon,label])=><button key={id} aria-pressed={mode===id} onClick={()=>choose(id)}><Icon/><span>{label}</span></button>)}

 </nav><div className="lw-bottom lw-glass"><button onClick={()=>open('observe')}><Fish/>{tr('Hồ Koi','Koi Garden')}</button><button onClick={()=>open('feed')}><Fish/>{tr('Cho cá ăn','Feed koi')}</button><button onClick={toggleZen}><Coffee/>{tr('Thư giãn','Zen')}</button></div></div></>}
 {zen&&<button className="lw-zen-exit lw-glass" onClick={toggleZen}>{tr('Thoát thư giãn','Exit Zen')}</button>}
 </div>}
 </section>
}
