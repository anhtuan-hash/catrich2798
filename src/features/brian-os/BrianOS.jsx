import React, {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,BookOpen,CalendarDays,ChartNoAxesColumnIncreasing,ChartSpline,ChevronDown,ChevronLeft,ChevronRight,CloudSun,Crosshair,Flower2,LayoutGrid,LogOut,PanelTop,Play,Settings,SquareTerminal,Terminal,UserRound} from 'lucide-react';
import {hasRouteAccess} from '../../utils/permissions.js';
import {isAppHiddenForUser} from '../../utils/appVisibility.js';
import {launchRoute} from '../../utils/navigation.js';
import {openUnifiedFloatingAction} from '../../utils/unifiedFloatingDock.js';
import {APPS,SPECIAL_TOOLS} from '../../data/apps.js';
import {isBrianOS4kCapture} from './access.mjs';
import {canUseKoiGarden} from '../koi-garden/access.mjs';
import {calendarDays,localDate,localWeather,vietnamTime} from './local.mjs';
import './brian-os.css';
import './brian-os-editorial.css';

function LotusMark(){return <span className="bos-lotus" aria-hidden="true"><i/><i/><i/><i/><i/></span>;}
const ITEMS = {
 dashboard:['Dashboard','Work dashboard','#/dashboard'], timetable:['TKB','Schedule'], homeroom:['Chủ nhiệm','Homeroom','#/homeroom'],
 gradebook:['Sổ điểm','Gradebook','#/tool/gradebook-studio'], assessment:['Kiểm tra','Assessment','#/tool/lesson-check-studio'],
 reports:['Báo cáo','Reports','#/tool/brian-team'], team:['Tổ trưởng','Department','#/work-hub'], admin:['Cài đặt','Settings','#/admin'],
 profile:['Hồ sơ','Profile','#/settings'], apps:['Ứng dụng','Apps','#/apps'], knowledge:['Knowledge Hub','Knowledge Hub','#/knowledge-hub'],
 koi:['Koi Garden','Koi Garden','#/koi-garden'], command:['Command','Command'], board:['Board','Board'], focus:['Focus','Focus'], home:['Về giao diện cũ','Classic interface','#/home']
};
const NAV=['dashboard','timetable','homeroom','gradebook','assessment','reports','team','admin'];
const DOCK=[['apps',LayoutGrid],['command',Terminal],['timetable',CalendarDays],['board',PanelTop],['focus',Crosshair],['admin',Settings]];
const CARDS=[['command',SquareTerminal,'Command Center','Điều phối công việc','Find tools and actions'],['knowledge',BookOpen,'Knowledge Hub','Kho tri thức của bạn','Your knowledge library'],['focus',Crosshair,'Brian Focus','Tập trung sâu','Deep focus'],['koi',Flower2,'Koi Garden','Khoảnh khắc bình yên','A moment of calm']];

export function BrianOSSurface({language='vi',now,weather,allowed,activate,onLogout,capture=false}) {
 const en=language==='en', today=localDate(now), [month,setMonth]=useState(null), [menu,setMenu]=useState(false);
 const shown=month||{year:today.year,month:today.month};
 const viewingCurrentMonth=shown.year===today.year&&shown.month===today.month;
 const accountRef=useRef(null), avatarRef=useRef(null);
 useEffect(()=>{
  if(!menu)return;
  const closeOutside=e=>{if(!accountRef.current?.contains(e.target))setMenu(false);};
  const closeOnEscape=e=>{if(e.key==='Escape'){setMenu(false);avatarRef.current?.focus();}};
  document.addEventListener('pointerdown',closeOutside);
  document.addEventListener('keydown',closeOnEscape);
  return ()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',closeOnEscape);};
 },[menu]);
 const label=id=>ITEMS[id][en?1:0];
 const run=(id,e)=>{setMenu(false);activate(id,e);};
 const shift=delta=>{const next=new Date(Date.UTC(shown.year,shown.month+delta,1));setMonth({year:next.getUTCFullYear(),month:next.getUTCMonth()});};
 const monthText=new Intl.DateTimeFormat(en?'en-US':'vi-VN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(shown.year,shown.month,1)));
 const dateText=new Intl.DateTimeFormat(en?'en-US':'vi-VN',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Ho_Chi_Minh'}).format(now);
 const time=vietnamTime(now,language);
 const temperature=weather.temp==null?'—':weather.temp+'°';
 return <div className="bos-stage" data-bos-capture={capture?'4k':undefined}><section className="bos bos-v4" data-i18n-ignore="" aria-label="Brian OS">
  <header className="bos-header">
   <button className="bos-brand" onClick={e=>run('home',e)} aria-label={label('home')}><LotusMark/><span><b>BRIAN OS</b><small>@augustophile</small></span></button>
   <nav className="bos-nav" aria-label={en?'Main navigation':'Điều hướng chính'}>{NAV.filter(allowed).map(id=><button key={id} className={id==='dashboard'?'bos-nav-primary':''} onClick={e=>run(id,e)}>{label(id)}</button>)}</nav>
   <div className="bos-header-side"><span className="bos-header-weather"><CloudSun/><span><small>{weather.city}</small> {temperature}{weather.temp!=null?'C':''}</span></span><div className="bos-account" ref={accountRef}><button ref={avatarRef} className="bos-avatar" aria-label={en?'Account':'Tài khoản'} aria-expanded={menu} onClick={()=>setMenu(v=>!v)}><UserRound/><ChevronDown size={13}/></button>{menu&&<div className="bos-account-menu">{['profile','apps','admin','home'].filter(allowed).map(id=><button key={id} onClick={e=>run(id,e)}>{label(id)}</button>)}<button onClick={onLogout}><LogOut size={15}/>{en?'Sign out':'Đăng xuất'}</button></div>}</div></div>
  </header>
  <div className="bos-content">
   <div className="bos-greeting"><div><h1>{en?'Hello, Brian.':'Chào Brian.'}</h1><p className="bos-subtitle" data-bes-subtitle-keep="true">{en?'Your personal workspace':'Không gian làm việc của bạn'}</p></div><button className="bos-legacy" onClick={e=>run('home',e)}><ArrowLeft size={16}/>{label('home')}</button></div>
   <div className="bos-grid">
    <section className="bos-workspace" aria-label={en?'Workspace':'Không gian làm việc'}>
     <div className="bos-section-title"><span>{en?'Workspace':'Không gian làm việc'}</span></div>
     <div className="bos-main-cards">
      {[['dashboard',ChartNoAxesColumnIncreasing,'Dashboard',en?'Manage teaching and work':'Quản lý giảng dạy & công việc',en?'Open Dashboard':'Mở Dashboard'],['timetable',CalendarDays,en?'Schedule':'Thời khóa biểu',en?'Your teaching schedule':'Thời khóa biểu giảng dạy',en?'Open schedule':'Mở TKB']].filter(([id])=>allowed(id)).map(([id,Icon,title,desc,cta])=><button type="button" className={'bos-main-card bos-main-'+id} key={id} onClick={e=>run(id,e)} aria-label={cta}><div className="bos-card-icon">{id==='dashboard'?<span className="bos-chart-glyph" aria-hidden="true"><i/><i/><i/><i/></span>:<Icon/>}</div><div className="bos-card-art" aria-hidden="true">{id==='dashboard'?<span className="bos-chart-art"><i/><i/><i/><i/><i/><i/><ChartSpline strokeWidth={.65}/></span>:<span className="bos-table-art"/>}</div><span className="bos-main-title">{title}</span><span className="bos-gold-button">{cta}<ArrowRight size={16}/></span></button>)}
     </div>

     <div className="bos-secondary">{CARDS.filter(([id])=>allowed(id)).map(([id,Icon,title,vi,eng])=><button className={'bos-small-card bos-small-'+id} key={id} onClick={e=>run(id,e)}>{id==='koi'?<LotusMark/>:<Icon className="bos-small-symbol"/>}<b>{id==='focus'?<>Brian<br/>Focus</>:id==='koi'?<>Koi<br/>Garden</>:title}</b><ArrowRight className="bos-small-arrow" size={16}/></button>)}</div>
    </section>
    <aside className="bos-widgets" aria-label={en?'Today and dynamic hub':'Hôm nay và Dynamic Hub'}>
     <section className="bos-widget bos-calendar"><div className="bos-widget-heading"><h2>{en?'Today':'Hôm nay'}</h2><span className="bos-date-label" data-bes-subtitle-keep="true">{dateText}</span></div><div className="bos-month"><button onClick={()=>shift(-1)} aria-label={en?'Previous month':'Tháng trước'}><ChevronLeft size={18}/></button><span aria-live="polite">{monthText}</span><button onClick={()=>shift(1)} aria-label={en?'Next month':'Tháng sau'}><ChevronRight size={18}/></button></div><div className="bos-calendar-grid">{(en?['M','T','W','T','F','S','S']:['T2','T3','T4','T5','T6','T7','CN']).map((v,i)=><span className="bos-weekday" key={'w'+i}>{v}</span>)}{calendarDays(shown.year,shown.month).map((day,i)=><span key={i} className={day&&shown.year===today.year&&shown.month===today.month&&day===today.day?'bos-today':''} aria-current={day&&shown.year===today.year&&shown.month===today.month&&day===today.day?'date':undefined}>{day||''}</span>)}</div><div className="bos-calendar-footer">{allowed('timetable')&&<button onClick={e=>run('timetable',e)}><CalendarDays size={15}/>{en?'View schedule':'Xem lịch làm việc'}<ArrowRight size={16}/></button>}{!viewingCurrentMonth&&<button className="bos-calendar-today-reset" onClick={()=>setMonth(null)}>{en?'This month':'Tháng này'}</button>}</div></section>
     <section className="bos-widget bos-dynamic"><div className="bos-widget-heading"><h2>Dynamic Hub</h2><span className="bos-live-dot"/></div><div className="bos-weather-clock"><div><CloudSun size={30}/><span><strong>{temperature}{weather.temp!=null?'C':''}</strong><small>{weather.city}</small></span></div><div><strong>{time}</strong><small>ICT · UTC+7</small></div></div>{allowed('focus')&&<button className="bos-focus-timer" aria-label={en?'Open Brian Focus':'Mở Brian Focus'} onClick={e=>run('focus',e)}><Crosshair size={24}/><small>Focus Timer</small><b>25:00</b><span className="bos-play"><Play size={17} fill="currentColor"/></span></button>}</section>
    </aside>
   </div>
   <nav className="bos-dock" aria-label={en?'Quick shortcuts':'Lối tắt'}>{DOCK.filter(([id])=>allowed(id)).map(([id,Icon])=><button key={id} onClick={e=>run(id,e)}><Icon/><span>{label(id)}</span></button>)}</nav>
  </div>
 </section></div>;
}
export default function BrianOS({currentUser,language,appVisibility,onLogout}) {
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const tick=()=>setNow(Date.now());const id=setInterval(tick,15000);window.addEventListener('focus',tick);return()=>{clearInterval(id);window.removeEventListener('focus',tick);};},[]);
 const allowed=id=>{
  if(id==='koi')return canUseKoiGarden(currentUser);
  if(id==='timetable')return hasRouteAccess(currentUser,'dashboard')&&!isAppHiddenForUser(appVisibility?.snapshot,currentUser,'route:dashboard');
  if(['command','board','focus','home'].includes(id))return true;
  const path=ITEMS[id]?.[2]?.slice(2);if(!path)return false;
  const tool=path.startsWith('tool/')? [...APPS,...SPECIAL_TOOLS].find(x=>x.slug===path.slice(5)):null;
  return (!path.startsWith('tool/')||Boolean(tool))&&hasRouteAccess(currentUser,tool?'tool':path,tool)&&!isAppHiddenForUser(appVisibility?.snapshot,currentUser,tool?'tool:'+tool.slug:path==='apps'?'section:apps':'route:'+path);
 };
 const activate=(id,event)=>{
  if(!allowed(id))return;
  if(id==='timetable')window.dispatchEvent(new CustomEvent('bes:brian-os-open-timetable'));
  else if(id==='command')window.dispatchEvent(new CustomEvent('bes-command-palette-open'));
  else if(id==='board'||id==='focus')openUnifiedFloatingAction(id);
  else launchRoute({target:ITEMS[id][2],label:ITEMS[id][0],sourceEl:event?.currentTarget});
 };
 let weather={city:'Huế',temp:null};
 try {weather=localWeather(currentUser.id,window.localStorage,now);}catch{/* storage can be restricted */}
 const capture=typeof window!=='undefined'&&isBrianOS4kCapture(window.location.hostname,window.location.search);
 return <BrianOSSurface capture={capture} language={language} now={now} weather={weather} allowed={allowed} activate={activate} onLogout={onLogout}/>;
}
