import React, {useEffect,useState,lazy,Suspense} from 'react';
import {ArrowLeft,ArrowRight,BookOpen,CalendarDays,ChartNoAxesColumnIncreasing,ChartSpline,ChevronDown,ChevronLeft,ChevronRight,CloudSun,Crosshair,Flower2,LayoutGrid,LogOut,PanelTop,Play,Settings,SquareTerminal,Terminal,UserRound} from 'lucide-react';
import {hasRouteAccess} from '../../utils/permissions.js';
import {isAppHiddenForUser} from '../../utils/appVisibility.js';
import {launchRoute} from '../../utils/navigation.js';
import {openUnifiedFloatingAction} from '../../utils/unifiedFloatingDock.js';
import {APPS,SPECIAL_TOOLS} from '../../data/apps.js';
import {isBrianOS4kCapture} from './access.mjs';
import {canUseKoiGarden} from '../koi-garden/access.mjs';
import {brianOSGreeting,calendarDays,localDate,localWeather,vietnamTime} from './local.mjs';
import './brian-os.css';
import './brian-os-liquid.css';
import LiquidWorkspace from './LiquidWorkspace.jsx';
import {useBrianOSTheme} from './useBrianOSTheme.js';
import {normalizeBrianOSTheme} from './theme.mjs';
import {loadIntelligence,saveIntelligence,normalizeIntelligence,typeStyle,dateString,agendaSummary} from './intelligence.mjs';
import {personalAgenda} from '../timetable/sharedInstance.mjs';
import './intelligence-surface.css';
const TeachingStudio=lazy(()=>import('./TeachingStudio.jsx'));
const IntelligencePanel=lazy(()=>import('./IntelligencePanel.jsx'));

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
const DOCK_ICONS={...Object.fromEntries(DOCK),dashboard:ChartNoAxesColumnIncreasing,homeroom:UserRound,gradebook:BookOpen,assessment:BookOpen,reports:PanelTop,team:LayoutGrid,knowledge:BookOpen,koi:Flower2,profile:UserRound};
const CARDS=[['command',SquareTerminal,'Command Center','Điều phối công việc','Find tools and actions'],['knowledge',BookOpen,'Knowledge Hub','Kho tri thức của bạn','Your knowledge library'],['focus',Crosshair,'Brian Focus','Tập trung sâu','Deep focus'],['koi',Flower2,'Koi Garden','Khoảnh khắc bình yên','A moment of calm']];

export function BrianOSSurface({language='vi',now,weather,allowed,activate,onLogout,capture=false,preference,currentUser}) {
 const theme=normalizeBrianOSTheme(preference), liquid=theme.theme!=='hue';
 const en=language==='en', today=localDate(now), [month,setMonth]=useState(null), [menu,setMenu]=useState(false);
 const [panel,setPanel]=useState(null);
 const [prefs,setPrefs]=useState(()=>{try{return loadIntelligence(currentUser?.id,window.localStorage);}catch{return normalizeIntelligence(null);}});
 const save=next=>{const value=normalizeIntelligence(next);setPrefs(value);try{return saveIntelligence(currentUser?.id,value,window.localStorage);}catch{return false;}};
 const typeAttrs=Object.fromEntries(Object.entries(prefs.typography).flatMap(([group,v])=>[['font',v.family!=='default'],['weight',!!v.weight],['spacing',v.spacing!==null]].filter(([,on])=>on).map(([prop])=>['data-bos-type-'+group+'-'+prop,''])));
 if(prefs.scale!==1)typeAttrs['data-bos-type-scale']='';
 const todaysDate=dateString(today.year,today.month,today.day);
 const activeDate=panel?.date||todaysDate;
 const agenda=panel&&!prefs.privacy&&allowed('timetable')?personalAgenda(currentUser,activeDate):null;
 const todayAgenda=!prefs.privacy&&allowed('timetable')&&prefs.live?(panel&&activeDate===todaysDate?agenda:personalAgenda(currentUser,todaysDate)):null;
 const todayInfo=agendaSummary(todayAgenda,todaysDate,prefs.times,now);
 const quickLabel=todayInfo.next?(en?'Next class in '+todayInfo.next.minutes+' min':'Tiết tiếp theo · '+todayInfo.next.minutes+' phút'):todayInfo.known?(en?todayInfo.slots.length+' periods today':todayInfo.slots.length+' tiết hôm nay'):'';
 const openPanel=(kind,date=todaysDate)=>{setMenu(false);setPanel({kind,date});};
 const shown=month||{year:today.year,month:today.month};
 const label=id=>ITEMS[id][en?1:0];
 const run=(id,e)=>{setMenu(false);activate(id,e);};
 const shift=delta=>{const next=new Date(Date.UTC(shown.year,shown.month+delta,1));setMonth({year:next.getUTCFullYear(),month:next.getUTCMonth()});};
 const monthText=new Intl.DateTimeFormat(en?'en-US':'vi-VN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(shown.year,shown.month,1)));
 const dateText=new Intl.DateTimeFormat(en?'en-US':'vi-VN',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Ho_Chi_Minh'}).format(now);
 const time=vietnamTime(now,language);
 const temperature=weather.temp==null?'—':weather.temp+'°';
 return <div className="bos-stage" data-bos-capture={capture?'4k':undefined}><section className={liquid?"bos bos-liquid":"bos"} data-bos-theme={theme.theme} data-liquid-motion={theme.motion?"on":"off"} data-i18n-ignore="" aria-label="Brian OS" {...typeAttrs} style={typeStyle(prefs)}>
  <header className="bos-header">
   <button className="bos-brand" onClick={e=>run('home',e)} aria-label={label('home')}><LotusMark/><span><b>BRIAN OS</b><small>@augustophile</small></span></button>
   <nav className="bos-nav" aria-label={en?'Main navigation':'Điều hướng chính'}>{NAV.filter(allowed).map(id=><button key={id} className={id==='dashboard'?'bos-nav-primary':''} onClick={e=>run(id,e)}>{label(id)}</button>)}</nav>
   <div className="bos-header-side"><span className="bos-header-weather"><CloudSun/><span><small>{weather.city}</small> {temperature}{weather.temp!=null?'C':''}</span></span><div className="bos-account"><button className="bos-avatar" aria-label={en?'Account':'Tài khoản'} aria-expanded={menu} onClick={()=>setMenu(v=>!v)} onKeyDown={e=>{if(e.key==='Escape')setMenu(false);}}><UserRound/><ChevronDown size={13}/></button>{menu&&<div className="bos-account-menu">{['profile','apps','admin','home'].filter(allowed).map(id=><button key={id} onClick={e=>run(id,e)}>{label(id)}</button>)}<button type="button" onClick={()=>openPanel('workspace')}>Liquid Intelligence</button><button type="button" onClick={()=>openPanel('teaching')}>Teaching Studio</button><button onClick={onLogout}><LogOut size={15}/>{en?'Sign out':'Đăng xuất'}</button></div>}</div></div>
  </header>
  <div className="bos-content">
   <div className="bos-greeting"><div><h1>{brianOSGreeting(prefs.privacy?null:currentUser,language)}</h1><p className="bos-subtitle" data-bes-subtitle-keep="true">{en?'Your personal workspace':'Không gian làm việc của bạn'}</p></div><span className="bos-greeting-actions"><button className="bos-legacy" onClick={e=>run('home',e)}><ArrowLeft size={16}/>{label('home')}</button><button type="button" className="bos-legacy bos-studio-launch" onClick={()=>openPanel('teaching')}><BookOpen size={16}/>Teaching Studio</button></span></div>
   <div className="bos-grid">
    {liquid?<LiquidWorkspace en={en} allowed={allowed} run={run} motion={theme.motion} quickLabel={quickLabel}/>:<section className="bos-workspace" aria-label={en?'Workspace':'Không gian làm việc'}>
     <div className="bos-section-title"><span>{en?'Workspace':'Không gian làm việc'}</span></div>
     <div className="bos-main-cards">
      {[['dashboard',ChartNoAxesColumnIncreasing,'Dashboard',en?'Manage teaching and work':'Quản lý giảng dạy & công việc',en?'Open Dashboard':'Mở Dashboard'],['timetable',CalendarDays,en?'Schedule':'Thời khóa biểu',en?'Your teaching schedule':'Thời khóa biểu giảng dạy',en?'Open schedule':'Mở TKB']].filter(([id])=>allowed(id)).map(([id,Icon,title,desc,cta])=><article className={'bos-main-card bos-main-'+id} key={id}><div className="bos-card-icon">{id==='dashboard'?<span className="bos-chart-glyph" aria-hidden="true"><i/><i/><i/><i/></span>:<Icon/>}</div><div className="bos-card-art" aria-hidden="true">{id==='dashboard'?<span className="bos-chart-art"><i/><i/><i/><i/><i/><i/><ChartSpline strokeWidth={.65}/></span>:<span className="bos-table-art"/>}</div><h2>{title}</h2><button className="bos-gold-button" onClick={e=>run(id,e)}>{cta}<ArrowRight size={16}/></button></article>)}
     </div>

     <div className="bos-secondary">{CARDS.filter(([id])=>allowed(id)).map(([id,Icon,title,vi,eng])=><button className={'bos-small-card bos-small-'+id} key={id} onClick={e=>run(id,e)}>{id==='koi'?<LotusMark/>:<Icon className="bos-small-symbol"/>}<b>{id==='focus'?<>Brian<br/>Focus</>:id==='koi'?<>Koi<br/>Garden</>:title}</b><ArrowRight className="bos-small-arrow" size={16}/></button>)}</div>
    </section>}
    <aside className="bos-widgets" aria-label={en?'Today and dynamic hub':'Hôm nay và Dynamic Hub'}>
     <section className="bos-widget bos-calendar"><div className="bos-widget-heading"><h2>{en?'Today':'Hôm nay'}</h2><span className="bos-date-label" data-bes-subtitle-keep="true">{dateText}</span></div><div className="bos-month"><button onClick={()=>shift(-1)} aria-label={en?'Previous month':'Tháng trước'}><ChevronLeft size={18}/></button><span>{monthText}</span><button onClick={()=>shift(1)} aria-label={en?'Next month':'Tháng sau'}><ChevronRight size={18}/></button></div><div className="bos-calendar-grid">{(en?['M','T','W','T','F','S','S']:['T2','T3','T4','T5','T6','T7','CN']).map((v,i)=><span className="bos-weekday" key={'w'+i}>{v}</span>)}{calendarDays(shown.year,shown.month).map((day,i)=><span key={i} role={day&&allowed('timetable')?'button':undefined} tabIndex={day&&allowed('timetable')?0:undefined} aria-label={day&&allowed('timetable')?dateString(shown.year,shown.month,day):undefined} onClick={day&&allowed('timetable')?()=>openPanel('agenda',dateString(shown.year,shown.month,day)):undefined} onKeyDown={day&&allowed('timetable')?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPanel('agenda',dateString(shown.year,shown.month,day));}}:undefined} className={day&&shown.year===today.year&&shown.month===today.month&&day===today.day?'bos-today':''} aria-current={day&&shown.year===today.year&&shown.month===today.month&&day===today.day?'date':undefined}>{day||''}</span>)}</div><div className="bos-calendar-footer">{allowed('timetable')&&<button onClick={e=>run('timetable',e)}><CalendarDays size={15}/>{en?'View schedule':'Xem lịch làm việc'}<ArrowRight size={16}/></button>}</div></section>
     <section className="bos-widget bos-dynamic"><div className="bos-widget-heading"><h2><button type="button" className="bos-intel-hub-trigger" onClick={()=>openPanel('agenda')} aria-label={en?'Open Live Agenda':'Mở Live Agenda'}>Dynamic Hub</button></h2><span className="bos-live-dot"/></div><div className="bos-weather-clock"><div><CloudSun size={30}/><span><strong>{temperature}{weather.temp!=null?'C':''}</strong><small>{weather.city}</small></span></div><div><strong>{time}</strong><small>ICT · UTC+7</small></div></div>{allowed('focus')&&<button className="bos-focus-timer" onClick={e=>run('focus',e)}><Crosshair size={24}/><small>Focus Timer</small><b>25:00</b><span className="bos-play"><Play size={17} fill="currentColor"/></span></button>}</section>
    </aside>
   </div>
   <nav className="bos-dock" aria-label={en?'Quick shortcuts':'Lối tắt'}>{prefs.dock.filter(id=>allowed(id)&&DOCK_ICONS[id]).map(id=>{const Icon=DOCK_ICONS[id];return <button key={id} onClick={e=>run(id,e)}><Icon/><span>{label(id)}</span></button>})}</nav>
  </div>
 {panel?.kind==='teaching'?<Suspense fallback={null}><TeachingStudio en={en} owner={currentUser?.id} close={()=>setPanel(null)}/></Suspense>:panel&&<Suspense fallback={null}><IntelligencePanel en={en} kind={panel.kind} date={activeDate} now={now} agenda={agenda} prefs={prefs} save={save} allowed={allowed} label={label} run={run} close={()=>setPanel(null)}/></Suspense>}
 </section></div>;
}
export default function BrianOS({currentUser,language,appVisibility,onLogout}) {
 const [now,setNow]=useState(()=>Date.now());
 const [preference]=useBrianOSTheme(currentUser?.id);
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
 return <BrianOSSurface key={currentUser?.id||'signed-out'} currentUser={currentUser} preference={preference} capture={capture} language={language} now={now} weather={weather} allowed={allowed} activate={activate} onLogout={onLogout}/>;
}
