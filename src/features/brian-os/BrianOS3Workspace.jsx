import React,{lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {Search,Bell,SlidersHorizontal,LayoutGrid,CalendarDays,ChartNoAxesColumnIncreasing,BookOpen,NotebookPen,Flower2,PanelTop,AudioLines,Crosshair,Layers,Palette,Workflow,AppWindow,Minus,Maximize2,Minimize2,X,Columns2,Plus,ExternalLink,ChevronLeft,ChevronRight,LogOut} from 'lucide-react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from '../koi-garden/access.mjs';
import {hasRouteAccess} from '../../utils/permissions.js';
import {isAppHiddenForUser} from '../../utils/appVisibility.js';
import {openUnifiedFloatingAction} from '../../utils/unifiedFloatingDock.js';
import {launchRoute} from '../../utils/navigation.js';
import {brianOSGreeting,calendarDays,localDate,vietnamTime} from './local.mjs';
import {useBrianOSTheme} from './useBrianOSTheme.js';
import {createCrystalEngine} from './crystalEngine.mjs';
import {openWindow,clampRect,updateWindow,permittedWindows,SPACES} from './windowModel.mjs';
import './brian-os3.css';
const Garden=lazy(()=>import('../koi-garden/Garden.jsx'));
const Planner=lazy(()=>import('../../pages/WorkDashboard.jsx'));
const Timetable=lazy(()=>import('../timetable/TimetablePage.jsx'));
const Knowledge=lazy(()=>import('../../pages/KnowledgeHub.jsx'));
const Notes=lazy(()=>import('../../components/BrianFocus/FocusNotes.jsx'));
const Soundscape=lazy(()=>import('./BrianOS3Soundscape.jsx'));
const APPS={
 planner:['Brian Planner','Kế hoạch công việc',ChartNoAxesColumnIncreasing,'dashboard'],
 timetable:['Thời khóa biểu','Lịch giảng dạy',CalendarDays,'dashboard'],
 canvas:['Brian Canvas','Brian Board gốc',PanelTop,'board'],
 knowledge:['Knowledge Hub','Kho tri thức',BookOpen,'knowledge-hub'],
 notes:['Brian Notes','Focus Notes gốc',NotebookPen,'notes'],
 world:['Augustophile World','Koi Garden gốc',Flower2,'koi'],
 soundscape:['Brian Soundscape','Bộ trộn Brian Focus',AudioLines,'soundscape'],
 focus:['Brian Focus','Không gian tập trung',Crosshair,'focus'],
 mission:['Mission Control','Tất cả cửa sổ',Layers,'local'],
 stage:['Stage Manager','Nhóm cửa sổ',AppWindow,'local'],
 studio:['Desktop Studio','Cá nhân hóa',Palette,'local'],
 automations:['Brian Automations','Quy trình mở ứng dụng',Workflow,'local'],
 gallery:['Widget Gallery','Tiện ích desktop',LayoutGrid,'local'],
 spotlight:['Spotlight','Tìm ứng dụng',Search,'local'],
 notifications:['Thông báo','Hoạt động phiên desktop',Bell,'local'],
 control:['Control Center','Điều khiển desktop',SlidersHorizontal,'local'],
};
const SPACES_LABEL={teaching:'Giảng dạy',management:'Quản lý',personal:'Cá nhân'};
const DEFAULT_PINS={teaching:['planner','timetable','canvas','automations','knowledge','world'],management:['planner','knowledge','canvas','automations','notes','world'],personal:['world','focus','soundscape','notes','knowledge','canvas']};
const DEFAULT_WIDGETS=['calendar','weather','shortcuts'];
// Restored visual mode is the real production surface. Experimental 3D remains opt-in.
const configKey=id=>'bes:brian-os3-layout-v1:'+encodeURIComponent(id);
function readConfig(id){try{const v=JSON.parse(localStorage.getItem(configKey(id))||'{}');return {renderer:v.renderer==='webgl'?'webgl':'original',pins:{...DEFAULT_PINS,...v.pins},widgets:Array.isArray(v.widgets)?v.widgets:DEFAULT_WIDGETS,groups:Array.isArray(v.groups)?v.groups:[],rules:Array.isArray(v.rules)?v.rules:[],wall:['blue','pearl','lavender'].includes(v.wall)?v.wall:'lavender'}}catch{return {renderer:'original',pins:DEFAULT_PINS,widgets:DEFAULT_WIDGETS,groups:[],rules:[],wall:'lavender'}}}
function Icon({id,size=20}){const I=APPS[id]?.[2]||LayoutGrid;return <I size={size} strokeWidth={1.7}/>;}
function CrystalTiles({ids,open,appearance,wall,language}){
 const ref=useRef(null),engine=useRef(null),state=useRef({});Object.assign(state.current,{motion:appearance.motion,theme:appearance.theme==='liquid-night'?'dark':'light',wall});
 useEffect(()=>{const stage=ref.current;if(!stage)return;const e=createCrystalEngine(stage,state.current);engine.current=e;e.attach([...stage.querySelectorAll('.bos3-sculpture')]);return()=>{e.dispose();engine.current=null}},[ids.join('|')]);
 useEffect(()=>{engine.current?.refresh()},[appearance.motion,appearance.theme,wall]);
 return <div ref={ref} className="bos3-crystals">{ids.map((id,i)=><button className={'bos3-sculpture '+(i<2?'bos3-crystal-main':'bos3-crystal-mini')} key={id} data-crystal-id={id} onClick={()=>open(id)} aria-label={APPS[id][0]}><span className="crystal-art"><span className="bos3-glass-fallback"/></span><span className="crystal-caption" data-i18n-ignore><Icon id={id} size={i<2?46:32}/><strong>{id==='timetable'&&language==='en'?'Timetable':APPS[id][0]}</strong></span></button>)}</div>
}
function CalendarWidget({now,open}){const today=localDate(now),[offset,setOffset]=useState(0);const date=new Date(Date.UTC(today.year,today.month+offset,1)),y=date.getUTCFullYear(),m=date.getUTCMonth();return <section className="bos3-widget"><div className="bos3-widget-head"><b>Hôm nay</b><span>{today.day}/{today.month+1}</span></div><div className="bos3-calendar-head"><button aria-label="Tháng trước" onClick={()=>setOffset(x=>x-1)}><ChevronLeft size={16}/></button><b>{date.toLocaleDateString('vi-VN',{month:'long',year:'numeric',timeZone:'UTC'})}</b><button aria-label="Tháng sau" onClick={()=>setOffset(x=>x+1)}><ChevronRight size={16}/></button></div><div className="bos3-calendar">{['T2','T3','T4','T5','T6','T7','CN'].map(d=><small key={d}>{d}</small>)}{calendarDays(y,m).map((d,i)=><button key={i} disabled={!d} className={offset===0&&d===today.day?'today':''} onClick={()=>open('planner')}>{d||''}</button>)}</div></section>}
function WindowFrame({win,active,bounds,onChange,onFocus,onClose,children}){
 const drag=useRef(null);const rect=clampRect(win,bounds);
 const style=win.mode==='max'?{left:0,top:0,width:'100%',height:'100%'}:win.mode==='split'?{left:0,top:0,width:'50%',height:'100%'}:{left:rect.x,top:rect.y,width:rect.width,height:rect.height};
 function begin(e,resize=false){if(e.button!==0||win.mode!=='normal'||e.target.closest('button'))return;onFocus(win.id);drag.current={x:e.clientX,y:e.clientY,rect,resize};e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e){const d=drag.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;onChange(win.id,clampRect(d.resize?{...d.rect,width:d.rect.width+dx,height:d.rect.height+dy}:{...d.rect,x:d.rect.x+dx,y:d.rect.y+dy},bounds))}
 return <article className={'bos3-window'+(active?' active':'')} hidden={win.min} style={{...style,zIndex:win.z}} data-window-id={win.id} aria-label={APPS[win.id][0]} onPointerDown={()=>onFocus(win.id)}>
 <header className="bos3-titlebar" onPointerDown={begin} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onDoubleClick={e=>{if(!e.target.closest('button'))onChange(win.id,{mode:win.mode==='max'?'normal':'max'})}}>
 <span><Icon id={win.id}/><b>{APPS[win.id][0]}</b></span><div><button title="Thu nhỏ" aria-label="Thu nhỏ" onClick={()=>onChange(win.id,{min:true})}><Minus size={17}/></button><button title="Chia đôi" aria-label="Chia đôi" onClick={()=>onChange(win.id,{mode:win.mode==='split'?'normal':'split'})}><Columns2 size={17}/></button><button title="Phóng to" aria-label="Phóng to" onClick={()=>onChange(win.id,{mode:win.mode==='max'?'normal':'max'})}>{win.mode==='max'?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button><button title="Đóng" aria-label="Đóng" onClick={()=>onClose(win.id)}><X size={18}/></button></div></header>
 <div className="bos3-window-body">{children}</div>{win.mode==='normal'&&<span className="bos3-resizer" onPointerDown={e=>{e.stopPropagation();begin(e,true)}} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}/>}</article>
}
function KoiWindow({currentUser,language,close}){const back=useCallback(()=>close('world'),[close]);return <Garden currentUser={currentUser} language={language} embedded initialAction="observe" onBack={back}/>;}
export default function BrianOS3Workspace({currentUser,language='vi',appVisibility,onLogout,now,weather,onClassic,renderOriginal,onOriginalActivate}){
 const [appearance,saveAppearance]=useBrianOSTheme(currentUser.id);
 const [config,setConfig]=useState(()=>readConfig(currentUser.id)),[space,setSpace]=useState('teaching'),[windows,setWindows]=useState([]),[active,setActive]=useState(''),[logs,setLogs]=useState([]),[search,setSearch]=useState(''),[groupName,setGroupName]=useState(''),[ruleName,setRuleName]=useState(''),[ruleApp,setRuleApp]=useState('planner'),[bounds,setBounds]=useState({width:1100,height:720});
 const desk=useRef(null),counter=useRef(10);
 const restored=config.renderer!=='webgl'&&typeof renderOriginal==='function';
 const permitted=useCallback(id=>{const app=APPS[id];if(!app)return false;const route=app[3];if(route==='koi')return currentUser.approved===true&&canUseKoiGarden(currentUser)&&!isAppHiddenForUser(appVisibility?.snapshot,currentUser,'route:koi-garden');if(['dashboard','knowledge-hub'].includes(route))return hasRouteAccess(currentUser,route)&&!isAppHiddenForUser(appVisibility?.snapshot,currentUser,'route:'+route);return currentUser.approved===true&&!!currentUser.id},[currentUser,appVisibility?.snapshot]);
 const permittedRef=useRef(permitted);permittedRef.current=permitted;
 useEffect(()=>setWindows(w=>permittedWindows(w,permitted)),[permitted]);
 useEffect(()=>{try{localStorage.setItem(configKey(currentUser.id),JSON.stringify(config))}catch{}},[config,currentUser.id]);
 useEffect(()=>{const el=desk.current;if(!el)return;const ro=new ResizeObserver(()=>setBounds({width:el.clientWidth,height:el.clientHeight}));ro.observe(el);setBounds({width:el.clientWidth,height:el.clientHeight});return()=>ro.disconnect()},[restored]);
 const notify=useCallback(text=>setLogs(l=>[{text,time:Date.now()},...l].slice(0,20)),[]);
 const focus=useCallback(id=>{setActive(id);const z=++counter.current;setWindows(w=>updateWindow(w,id,{z}))},[]);
 const close=useCallback(id=>{setWindows(w=>w.filter(x=>x.id!==id));setActive(a=>a===id?'':a)},[]);
 const change=useCallback((id,patch)=>setWindows(w=>updateWindow(w,id,patch)),[]);
 // The real Garden owns its unsaved Builder draft guard. Never bypass its Back action.
 const requestClose=useCallback(id=>{const back=id==='world'&&desk.current?.querySelector('[data-window-id=world] .bk-back');if(back){back.click();return}close(id)},[close]);
 const open=useCallback((id,dest=space)=>{if(!permittedRef.current(id))return;const app=APPS[id];if(app[3]==='board'||app[3]==='focus'){if(app[3]==='focus')setWindows(w=>w.filter(x=>!['soundscape','notes'].includes(x.id)));openUnifiedFloatingAction(app[3]);notify('Đã yêu cầu mở '+app[0]);return}const z=++counter.current;setWindows(w=>openWindow(w,id,dest,z));setActive(id);notify('Mở '+app[0])},[space,notify]);
 useEffect(()=>{function key(e){if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopImmediatePropagation();open('spotlight')}}window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true)},[open]);
 const originalActivate=(id,event)=>{
  const destination={timetable:'timetable',knowledge:'knowledge',koi:'world',focus:'focus',board:'canvas'}[id];
  if(destination){open(destination);return;}
  onOriginalActivate?.(id,event);
 };
 const selectSpace=s=>{setSpace(s);setActive('');for(const rule of config.rules)if(rule?.enabled&&rule.space===s&&permitted(rule.app))open(rule.app,s)};
 const visible=windows.filter(w=>w.space===space&&permitted(w.id));
 const pins=(config.pins[space]||DEFAULT_PINS[space]).filter(permitted).slice(0,6);
 const dock=['spotlight','planner','timetable','notes','canvas','knowledge','world','soundscape','focus','mission','stage','studio','gallery','control'].filter(permitted);
 const runGroup=group=>{for(const id of group.apps||[])if(permitted(id)){open(id,space);const p=group.layout?.[id];if(p)change(id,{...clampRect(p,bounds),mode:['normal','max','split'].includes(p.mode)?p.mode:'normal'})}};
 const setWidget=id=>setConfig(c=>({...c,widgets:c.widgets.includes(id)?c.widgets.filter(x=>x!==id):[...c.widgets,id]}));
 const appList=Object.keys(APPS).filter(permitted);
 const exitClassic=()=>{if(windows.some(w=>w.id==='world')){notify('Đóng hồ Koi trước khi đổi giao diện.');setSpace(windows.find(w=>w.id==='world').space);open('world',windows.find(w=>w.id==='world').space);return}if(windows.length&&!window.confirm('Đóng các cửa sổ đang mở và trở về Brian OS hiện tại?'))return;onClassic()};
 function render(id){switch(id){
 case 'world':return <KoiWindow currentUser={currentUser} language={language} close={close}/>;
 case 'planner':return <Planner currentUser={currentUser} language={language} plannerOnly/>;
 case 'timetable':return <Timetable currentUser={currentUser} language={language} embedded/>;
 case 'knowledge':return <Knowledge currentUser={currentUser}/>;
 case 'notes':return <Notes currentUser={currentUser} language={language}/>;
 case 'soundscape':return <Soundscape currentUser={currentUser} language={language}/>;
 case 'mission':return <div className="bos3-tools"><h2>Mission Control</h2>{windows.filter(w=>w.id!=='mission'&&permitted(w.id)).length===0&&<p>Chưa có cửa sổ khác.</p>}{windows.filter(w=>w.id!=='mission'&&permitted(w.id)).map(w=><div className="bos3-row" key={w.id}><Icon id={w.id}/><div><b>{APPS[w.id][0]}</b><small>{SPACES_LABEL[w.space]} · {w.min?'Đã thu nhỏ':'Đang mở'}</small></div><button onClick={()=>{setSpace(w.space);open(w.id,w.space)}}>Mở</button><button onClick={()=>requestClose(w.id)}>Đóng</button></div>)}</div>;
 case 'stage':return <div className="bos3-tools"><h2>Stage Manager</h2><form onSubmit={e=>{e.preventDefault();const apps=visible.filter(w=>!['stage','mission','spotlight','control','notifications'].includes(w.id)).map(w=>w.id);if(!groupName.trim()||!apps.length)return;setConfig(c=>({...c,groups:[...c.groups,{name:groupName.trim(),apps,id:Date.now(),layout:Object.fromEntries(visible.filter(w=>apps.includes(w.id)).map(w=>[w.id,{x:w.x,y:w.y,width:w.width,height:w.height,mode:w.mode}]))}]}));setGroupName('')}}><input value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Tên nhóm cửa sổ" required/><button>Lưu nhóm đang mở</button></form>{config.groups.map(g=><div className="bos3-row" key={g.id}><div><b>{g.name}</b><small>{g.apps.filter(permitted).map(a=>APPS[a][0]).join(' · ')}</small></div><button onClick={()=>runGroup(g)}>Khôi phục</button><button onClick={()=>setConfig(c=>({...c,groups:c.groups.filter(x=>x.id!==g.id)}))}>Xóa</button></div>)}</div>;
 case 'studio':return <div className="bos3-tools"><h2>Desktop Studio</h2><label>{language==='en'?'Desktop appearance':'Giao diện desktop'} <select value={config.renderer} disabled={windows.some(w=>w.id!=='studio')} onChange={e=>{if(windows.some(w=>w.id!=='studio'))return;setConfig(c=>({...c,renderer:e.target.value}))}}><option value="original">{language==='en'?'Original Liquid Glass':'Liquid Glass gốc'}</option><option value="webgl">{language==='en'?'Experimental WebGL 3D':'WebGL 3D (thử nghiệm)'}</option></select></label>{windows.some(w=>w.id!=='studio')&&<p>{language==='en'?'Close other windows before changing desktop.':'Đóng các cửa sổ khác trước khi đổi giao diện.'}</p>}<label>Giao diện <select value={appearance.theme} onChange={e=>saveAppearance({...appearance,theme:e.target.value})}><option value="liquid">Liquid Glass</option><option value="liquid-night">Liquid Night</option><option value="hue">Huế</option></select></label><label>Nền kính <select value={config.wall} onChange={e=>setConfig(c=>({...c,wall:e.target.value}))}><option value="lavender">Lavender</option><option value="pearl">Pearl</option><option value="blue">Blue</option></select></label><label><input type="checkbox" checked={appearance.motion} onChange={e=>saveAppearance({...appearance,motion:e.target.checked})}/> {language==='en'?'Motion':'Chuyển động'}</label><h3>Ghim trên {SPACES_LABEL[space]}</h3>{pins.map((a,i)=><label key={i}>{i+1}<select value={a} onChange={e=>{const newId=e.target.value;if(pins.includes(newId))return;setConfig(c=>({...c,pins:{...c.pins,[space]:pins.map((x,j)=>i===j?newId:x)}}))}}>{appList.filter(x=>x===a||!pins.includes(x)).map(x=><option key={x} value={x}>{APPS[x][0]}</option>)}</select></label>)}<button onClick={()=>setConfig(c=>({...c,pins:{...c.pins,[space]:DEFAULT_PINS[space]}}))}>Khôi phục ghim mặc định</button></div>;
 case 'gallery':return <div className="bos3-tools"><h2>Widget Gallery</h2>{restored&&<p>{language==='en'?'These widgets apply to the experimental desktop. The original desktop keeps its native widget controls (Brian OS 2.0).':'Các widget này áp dụng cho desktop thử nghiệm. Giao diện gốc giữ bộ điều khiển widget nguyên bản (Brian OS 2.0).'}</p>}{[['calendar','Lịch'],['weather','Thời tiết & đồng hồ'],['shortcuts','Ứng dụng nhanh']].map(([key,label])=><label className="bos3-row" key={key}><span>{label}</span><input type="checkbox" checked={config.widgets.includes(key)} onChange={()=>setWidget(key)}/></label>)}</div>;
 case 'automations':return <div className="bos3-tools"><h2>Brian Automations</h2><p>Quy trình giao diện chạy khi chuyển Space. Không tạo lịch chạy máy chủ hay thay đổi dữ liệu Brian.</p><form onSubmit={e=>{e.preventDefault();if(!ruleName.trim()||!permitted(ruleApp))return;setConfig(c=>({...c,rules:[...c.rules,{id:Date.now(),name:ruleName.trim(),space,app:ruleApp,enabled:true}]}));setRuleName('')}}><input required value={ruleName} onChange={e=>setRuleName(e.target.value)} placeholder="Tên quy trình"/><select value={ruleApp} onChange={e=>setRuleApp(e.target.value)}>{appList.filter(x=>!['automations','spotlight','notifications','control','mission','stage','canvas','focus'].includes(x)).map(x=><option value={x} key={x}>{APPS[x][0]}</option>)}</select><button>Thêm khi vào {SPACES_LABEL[space]}</button></form>{config.rules.map(r=><div className="bos3-row" key={r.id}><div><b>{r.name}</b><small>{SPACES_LABEL[r.space]} → {APPS[r.app]?.[0]}</small></div><input aria-label={'Bật '+r.name} type="checkbox" checked={r.enabled} onChange={()=>setConfig(c=>({...c,rules:c.rules.map(x=>x.id===r.id?{...x,enabled:!x.enabled}:x)}))}/><button disabled={!permitted(r.app)} onClick={()=>open(r.app)}>Chạy</button><button onClick={()=>setConfig(c=>({...c,rules:c.rules.filter(x=>x.id!==r.id)}))}>Xóa</button></div>)}</div>;
 case 'spotlight':return <div className="bos3-tools" data-bes-keep-search="true"><input type="search" autoFocus aria-label="Tìm ứng dụng" placeholder="Tìm ứng dụng…" value={search} onChange={e=>setSearch(e.target.value)}/>{appList.filter(x=>x!=='spotlight'&&(APPS[x][0]+' '+APPS[x][1]).toLowerCase().includes(search.toLowerCase())).map(x=><button className="bos3-row" key={x} onClick={()=>{close('spotlight');open(x)}}><Icon id={x}/><div><b>{APPS[x][0]}</b><small>{APPS[x][1]}</small></div></button>)}</div>;
 case 'notifications':return <div className="bos3-tools"><h2>Hoạt động desktop</h2><button onClick={()=>setLogs([])}>Xóa lịch sử phiên</button>{logs.map((l,i)=><div className="bos3-row" key={i}><span>{l.text}</span><time>{vietnamTime(l.time,language)}</time></div>)}</div>;
 case 'control':return <div className="bos3-tools"><h2>Control Center</h2><div className="bos3-row"><b>Brian Spaces</b>{SPACES.map(s=><button key={s} aria-pressed={space===s} onClick={()=>selectSpace(s)}>{SPACES_LABEL[s]}</button>)}</div><div className="bos3-control-apps">{['spotlight','mission','stage','studio','gallery','automations','notifications'].filter(permitted).map(id=><button key={id} onClick={()=>open(id)}><Icon id={id}/>{APPS[id][0]}</button>)}</div><button onClick={()=>saveAppearance({...appearance,motion:!appearance.motion})}>{appearance.motion?'Tắt':'Bật'} chuyển động</button><button onClick={()=>saveAppearance({...appearance,theme:appearance.theme==='liquid-night'?'liquid':'liquid-night'})}>Đổi sáng / tối</button><button onClick={()=>open('soundscape')}>Soundscape</button><button onClick={()=>open('gallery')}>Widget Gallery</button><button onClick={exitClassic}>Brian OS hiện tại</button>{hasRouteAccess(currentUser,'apps')&&!isAppHiddenForUser(appVisibility?.snapshot,currentUser,'section:apps')&&<button onClick={()=>launchRoute({target:'#/apps',label:'Danh mục ứng dụng'})}>Danh mục ứng dụng Brian</button>}</div>;
 default:return null;
 }}
 const windowLayer=<div className="bos3-windows">{windows.filter(w=>permitted(w.id)).map(w=><div className="bos3-window-slot" key={w.id} hidden={w.space!==space}><WindowFrame win={w} active={w.id===active} bounds={bounds} onChange={change} onFocus={focus} onClose={requestClose}><AppErrorBoundary compact scope={'bos3-'+w.id} label={APPS[w.id][0]}><Suspense fallback={<p className="bos3-loading" role="status">Đang mở {APPS[w.id][0]}…</p>}>{render(w.id)}</Suspense></AppErrorBoundary></WindowFrame></div>)}</div>;
 return <section className={'bos3'+(restored?' bos3-original-shell':'')} data-theme={appearance.theme==='liquid-night'?'dark':'light'} data-wall={config.wall} aria-label="Brian OS 3.0">
 {restored?<div className="bos3-original-desktop" ref={desk}>{renderOriginal({activate:originalActivate,onOpenWorkspace:()=>open('spotlight')})}{windowLayer}</div>:<>
 <header className="bos3-top"><button className="bos3-brand" title="Về Brian OS hiện tại" onClick={exitClassic}><span className="bos-lotus" aria-hidden="true"><i/><i/><i/><i/><i/></span><span data-i18n-ignore><strong>BRIAN OS</strong><small>@augustophile</small></span></button><nav aria-label="Brian Spaces">{SPACES.map(s=><button className={s===space?'selected':''} key={s} onClick={()=>selectSpace(s)}>{SPACES_LABEL[s]}</button>)}</nav><div className="bos3-top-right">{['spotlight','notifications','control'].map(x=><button aria-label={APPS[x][0]} key={x} onClick={()=>open(x)}><Icon id={x}/></button>)}<b>{vietnamTime(now,language)}</b><button aria-label="Đăng xuất" onClick={onLogout}><LogOut size={18}/></button></div></header>
 <div className="bos3-desktop" ref={desk}><main className="bos3-main"><div className="bos3-greeting"><h1>{brianOSGreeting(currentUser,language)}</h1><button className="bos3-classic" onClick={()=>launchRoute({target:'#/home',label:'Trang chủ'})}>Trang web Brian <ExternalLink size={15}/></button></div><CrystalTiles ids={pins} open={open} appearance={appearance} wall={config.wall} language={language}/><div className="bos3-renderer">Brian OS 3.0 · WebGL</div></main><aside className="bos3-widgets">{config.widgets.includes('calendar')&&<CalendarWidget now={now} open={open}/>}
 {config.widgets.includes('weather')&&<section className="bos3-widget"><div className="bos3-widget-head"><b>Dynamic Hub</b><span>{weather.city}</span></div><div className="bos3-weather"><strong>{weather.temp==null?'—':weather.temp+'°C'}</strong><strong>{vietnamTime(now,language)}</strong></div><button onClick={()=>open('focus')}>Mở Brian Focus</button></section>}
 {config.widgets.includes('shortcuts')&&<section className="bos3-widget bos3-shortcuts"><b>Ứng dụng nhanh</b>{['notes','world','knowledge','canvas'].filter(permitted).map(id=><button key={id} onClick={()=>open(id)}><Icon id={id}/>{APPS[id][0]}</button>)}</section>}<button className="bos3-gallery" onClick={()=>open('gallery')}><Plus size={17}/> Widget Gallery</button></aside>
 {windowLayer}</div>
 <nav className="bos3-dock" aria-label="Dock">{dock.map(id=><button key={id} aria-label={APPS[id][0]} title={APPS[id][0]} onClick={()=>open(id)}><Icon id={id} size={25}/>{windows.some(w=>w.id===id)&&<i/>}</button>)}</nav>
 </>}
 </section>
}
